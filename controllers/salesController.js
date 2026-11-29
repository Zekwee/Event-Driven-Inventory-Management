import { Product, Sale, SaleItem } from '../models/index.js';
import { recordSale } from '../services/salesService.js';
import { money, paginate, formatDateTime } from './helpers.js';

export async function salesPage(req, res) {
  const count = await Sale.count();
  const pager = paginate(req.query, count);
  const sales = await Sale.findAll({ order: [['createdAt', 'DESC']], limit: pager.limit, offset: pager.offset });
  res.render('sales/index', { title: 'Sales', sales: sales.map(s => ({ id: s.id, transactionId: s.transactionId,
    customerName: s.customerName || 'Walk-in', paymentMethod: s.paymentMethod, total: money(s.total),
    date: formatDateTime(s.createdAt) })), pagination: pager.view });
}

export async function newSalePage(req, res) {
  const products = await Product.findAll({ where: { isActive: true }, order: [['name', 'ASC']] });
  res.render('sales/new', { title: 'Point of Sale', products: products.map(p => ({ id: p.id, name: p.name,
    sku: p.sku, quantity: p.quantity, price: Number(p.unitPrice).toFixed(2), priceText: money(p.unitPrice) })) });
}

export async function createSale(req, res) {
  try {
    const raw = [].concat(req.body.product_id || []);
    const quantities = [].concat(req.body.quantity || []);
    const items = raw.map((productId, index) => ({ productId, quantity: quantities[index] }));
    const sale = await recordSale({ userId: req.user.id, customerName: req.body.customer_name,
      paymentMethod: req.body.payment_method, discount: req.body.discount || 0,
      amountTendered: req.body.amount_tendered, items });
    req.flash('success_msg', `Sale ${sale.transactionId} recorded.`);
    res.redirect(`/sales/${sale.id}`);
  } catch (error) {
    req.flash('error_msg', error.message);
    res.redirect('/sales/new');
  }
}

export async function saleShow(req, res) {
  const sale = await Sale.findByPk(req.params.id, { include: [{ model: SaleItem, as: 'items' }] });
  if (!sale) return res.status(404).send('Sale not found.');
  res.render('sales/show', { title: sale.transactionId,
    sale: { transactionId: sale.transactionId, customerName: sale.customerName || 'Walk-in',
      paymentMethod: sale.paymentMethod, date: formatDateTime(sale.createdAt), gross: money(sale.gross),
      discount: money(sale.discount), total: money(sale.total), cost: money(sale.cost),
      profit: money(Number(sale.total) - Number(sale.cost)),
      amountTendered: sale.amountTendered == null ? null : money(sale.amountTendered),
      changeAmount: sale.changeAmount == null ? null : money(sale.changeAmount) },
    items: sale.items.map(i => ({ name: i.name, sku: i.sku, quantity: i.quantity,
      unitPrice: money(i.unitPrice), lineTotal: money(i.lineTotal) })) });
}
