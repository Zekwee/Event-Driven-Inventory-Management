import { sequelize, Product, Sale, SaleItem, StockMovement } from '../models/index.js';

const cents = value => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || Number(n.toFixed(2)) !== n || !Number.isSafeInteger(Math.round(n * 100))) throw new Error('Use a valid amount with at most two decimals.');
  return Math.round(n * 100);
};

export function saleTotals(lines, discount) {
  const gross = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const cost = lines.reduce((sum, line) => sum + line.unitCost * line.quantity, 0);
  if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(cost) || gross > 999999999999 || cost > 999999999999) throw new Error('Sale amount is too large.');
  if (discount > gross) throw new Error('Discount cannot exceed gross sales.');
  return { gross, cost, total: gross - discount };
}

export async function recordSale({ userId, customerName, paymentMethod, discount = 0, amountTendered, items }) {
  if (!['cash', 'bank', 'other'].includes(paymentMethod)) throw new Error('Choose a payment method.');
  if (!Array.isArray(items) || !items.length) throw new Error('Add at least one product.');
  const requested = items.map(item => ({ productId: Number(item.productId), quantity: Number(item.quantity) }));
  if (requested.some(item => !Number.isSafeInteger(item.productId) || item.productId < 1 || !Number.isSafeInteger(item.quantity) || item.quantity < 1)) throw new Error('Product and quantity must be positive whole numbers.');
  if (new Set(requested.map(item => item.productId)).size !== requested.length) throw new Error('Add each product only once.');
  const discountCents = cents(discount);
  return sequelize.transaction(async transaction => {
    const lines = [];
    for (const item of [...requested].sort((a, b) => a.productId - b.productId)) {
      const product = await Product.findByPk(item.productId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!product || !product.isActive) throw new Error('A selected product is unavailable.');
      if (product.quantity < item.quantity) throw new Error(`Not enough stock for ${product.name}.`);
      lines.push({ product, quantity: item.quantity, unitPrice: cents(product.unitPrice), unitCost: cents(product.costPrice) });
    }
    const { gross, cost, total } = saleTotals(lines, discountCents);
    const tenderedCents = paymentMethod === 'cash' ? cents(amountTendered) : null;
    if (paymentMethod === 'cash' && tenderedCents < total) throw new Error('Cash received is less than the total.');
    const sale = await Sale.create({ userId, customerName: String(customerName || '').trim() || null,
      paymentMethod, gross: gross / 100, discount: discountCents / 100, total: total / 100, cost: cost / 100,
      amountTendered: tenderedCents === null ? null : tenderedCents / 100,
      changeAmount: tenderedCents === null ? null : (tenderedCents - total) / 100 }, { transaction });
    for (const line of lines) {
      await SaleItem.create({ saleId: sale.id, productId: line.product.id, sku: line.product.sku,
        name: line.product.name, quantity: line.quantity, unitPrice: line.unitPrice / 100,
        unitCost: line.unitCost / 100, lineTotal: line.unitPrice * line.quantity / 100 }, { transaction });
      await StockMovement.create({ productId: line.product.id, userId, type: 'out', quantity: -line.quantity,
        referenceType: 'sale', referenceId: sale.id, reason: 'Sale' }, { transaction });
      await line.product.decrement('quantity', { by: line.quantity, transaction });
    }
    return sale;
  });
}
