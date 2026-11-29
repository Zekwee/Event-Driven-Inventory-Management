import assert from 'node:assert/strict';
import { sequelize, User, Category, Product, Sale, SaleItem, StockMovement } from '../models/index.js';
import { recordSale } from '../services/salesService.js';

if (process.env.NODE_ENV === 'production' || !process.env.DB_NAME?.startsWith('rekta_sales_verify_')) throw new Error('Use an isolated rekta_sales_verify_ database only.');
sequelize.options.logging = false;
try {
  await sequelize.sync();
  const user = await User.create({ name: 'Test', email: 'test@example.invalid', password: 'not-used', role: 'admin' });
  const category = await Category.create({ name: 'Test', slug: 'test' });
  const product = await Product.create({ name: 'Cement', sku: 'CEM-TEST', categoryId: category.id,
    unitPrice: 12.5, costPrice: 8, quantity: 10, isActive: true });
  const sale = await recordSale({ userId: user.id, paymentMethod: 'cash', discount: 1, amountTendered: 30,
    items: [{ productId: product.id, quantity: 2 }] });
  assert.equal(sale.transactionId, 'INV-SAL-0000000001');
  assert.equal((await Product.findByPk(product.id)).quantity, 8);
  assert.equal((await SaleItem.findOne({ where: { saleId: sale.id } })).unitPrice, '12.50');
  assert.equal((await StockMovement.findOne({ where: { referenceType: 'sale', referenceId: sale.id } })).quantity, -2);
  assert.equal(Number((await Sale.findByPk(sale.id)).total), 24);
  assert.equal(Number((await Sale.findByPk(sale.id)).changeAmount), 6);
  await assert.rejects(recordSale({ userId: user.id, paymentMethod: 'cash', amountTendered: 200,
    items: [{ productId: product.id, quantity: 9 }] }), /Not enough stock/);
  await assert.rejects(recordSale({ userId: user.id, paymentMethod: 'cash', amountTendered: 1,
    items: [{ productId: product.id, quantity: 1 }] }), /Cash received/);
  assert.equal((await Product.findByPk(product.id)).quantity, 8);
  assert.equal(await Sale.count(), 1);
  console.log('Sales integration passed: one sale, stock out, snapshot, and oversell rollback.');
} finally { await sequelize.close(); }
