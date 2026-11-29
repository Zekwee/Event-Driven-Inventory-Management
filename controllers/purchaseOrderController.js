    /*
    MIT License
    
    Copyright (c) 2025 Christian I. Cabrera || XianFire Framework
    Mindoro State University - Philippines

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
    */

import { QueryTypes } from "sequelize";
import {
  sequelize,
  Supplier,
  Product,
  User,
  PurchaseOrder,
  PurchaseOrderItem
} from "../models/index.js";
import {
  createOrder,
  replaceOrderItems,
  setOrderStatus,
  ORDER_STATUSES
} from "../services/purchaseOrderService.js";
import { paginate, money, formatDate, statusBadge } from "./helpers.js";
import { syncSupplySuppliers } from '../services/supplySupplierMirror.js';
import { fetchSupplyOrders } from '../services/supplyClient.js';

const nextActions = (status) => {
  const actions = {
    draft: [
      { to: "pending", label: "Submit for Approval", class: "bg-blue-600" },
      { to: "cancelled", label: "Cancel Order", class: "bg-red-600" }
    ],
    pending: [
      { to: "approved", label: "Approve", class: "bg-green-600" },
      { to: "cancelled", label: "Cancel Order", class: "bg-red-600" }
    ],
    approved: [
      { to: "received", label: "Mark as Received", class: "bg-green-600" },
      { to: "cancelled", label: "Cancel Order", class: "bg-red-600" }
    ]
  };
  return actions[status] || [];
};

const orderRow = (o) => ({
  id: o.id,
  transactionId: o.transactionId,
  orderNumber: o.orderNumber,
  supplierName: o.Supplier ? o.Supplier.name : "(deleted)",
  userName: o.User ? o.User.name : "(unknown)",
  status: o.status,
  statusBadge: statusBadge(o.status),
  totalText: money(o.total),
  expectedText: formatDate(o.expectedDate),
  dateText: formatDate(o.createdAt)
});

const parseItems = (body) => {
  const ids = [].concat(body["product_id[]"] || body.product_id || []);
  const qtys = [].concat(body["quantity[]"] || body.quantity || []);
  const prices = [].concat(body["unit_price[]"] || body.unit_price || []);
  const items = [];
  for (let i = 0; i < ids.length; i++) {
    const productId = parseInt(ids[i]);
    const quantity = parseInt(qtys[i]);
    const unitPrice = parseFloat(prices[i]);
    if (!productId) continue;
    items.push({ productId, quantity, unitPrice });
  }
  return items;
};

const validateOrder = async (body) => {
  const supplierId = parseInt(body.supplier_id);
  if (!supplierId) return { error: "Supplier is required." };
  const supplier = await Supplier.findByPk(supplierId);
  if (!supplier) return { error: "Selected supplier does not exist." };

  const items = parseItems(body);
  if (items.length === 0) return { error: "Add at least one item to the order." };
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1)
      return { error: "Every item needs a quantity of at least 1." };
    if (!(item.unitPrice >= 0)) return { error: "Item prices cannot be negative." };
    const product = await Product.findByPk(item.productId);
    if (!product) return { error: "One of the selected products does not exist." };
  }
  return { supplierId, items };
};

export const poList = async (req, res) => {
  if (req.query.source === 'supply') {
    res.set('Cache-Control', 'no-store');
    try {
      const payload = await fetchSupplyOrders();
      const orders = payload.data.map(order => ({
        orderNumber: order.orderNumber,
        name: order.name || '-',
        supplierName: order.supplier?.name || '-',
        status: order.status || '-',
        projectSite: order.projectSite || '-',
        expectedDeliveryDate: order.expectedDeliveryDate || '-',
        items: order.items.map(item => ({
          name: item.product?.name || '-',
          sku: item.product?.productCode || '-',
          quantity: item.quantity,
          quantityReceived: item.quantityReceived ?? 0
        }))
      }));
      return res.render('purchase-orders/supply', { title: 'Supplier Purchase Orders', orders, exportedAt: payload.exportedAt });
    } catch (error) {
      return res.status(503).render('purchase-orders/supply', { title: 'Supplier Purchase Orders', integrationError: error.message });
    }
  }
  if (process.env.SUPPLY_API_BASE_URL) {
    try { await syncSupplySuppliers(); } catch { /* Existing local orders remain readable. */ }
  }
  const { status, supplier_id } = req.query;
  const where = {};
  if (status && ORDER_STATUSES.includes(status)) where.status = status;
  if (supplier_id) where.supplierId = supplier_id;

  const count = await PurchaseOrder.count({ where });
  const pager = paginate(req.query, count);
  const orders = await PurchaseOrder.findAll({
    where,
    include: [Supplier, User],
    order: [["createdAt", "DESC"]],
    limit: pager.limit,
    offset: pager.offset
  });

  const itemCounts = await sequelize.query(
    `SELECT purchase_order_id AS id, COUNT(*) AS count
     FROM purchase_order_items GROUP BY purchase_order_id`,
    { type: QueryTypes.SELECT }
  );
  const countMap = {};
  for (const row of itemCounts) countMap[row.id] = Number(row.count);

  const suppliers = await Supplier.findAll({ order: [["name", "ASC"]] });

  res.render("purchase-orders/index", {
    title: "Purchase Orders",
    statuses: ORDER_STATUSES.map((s) => ({
      value: s, label: s[0].toUpperCase() + s.slice(1), selected: s === status
    })),
    allSelected: !status,
    suppliers: suppliers.map((s) => ({
      id: s.id, name: s.name, selected: String(s.id) === String(supplier_id)
    })),
    orders: orders.map((o) => ({
      ...orderRow(o),
      itemsCount: countMap[o.id] || 0
    })),
    pagination: pager.view
  });
};

export const poShow = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, {
    include: [
      Supplier,
      User,
      { model: PurchaseOrderItem, as: "items", include: [{ model: Product, paranoid: false }] }
    ]
  });
  if (!order) return res.redirect("/purchase-orders");

  res.render("purchase-orders/show", {
    title: order.orderNumber,
    order: {
      id: order.id,
      transactionId: order.transactionId,
      orderNumber: order.orderNumber,
      supplierName: order.Supplier ? order.Supplier.name : "(deleted)",
      userName: order.User ? order.User.name : "(unknown)",
      status: order.status,
      statusBadge: statusBadge(order.status),
      notes: order.notes || "",
      subtotalText: money(order.subtotal),
      taxText: money(order.tax),
      totalText: money(order.total),
      expectedText: formatDate(order.expectedDate),
      receivedText: formatDate(order.receivedDate),
      dateText: formatDate(order.createdAt),
      canEdit: order.status === "draft" || order.status === "pending",
      canDelete: order.status === "draft",
      actions: nextActions(order.status)
    },
    items: order.items.map((item) => ({
      productName: item.Product ? item.Product.name : "(deleted)",
      sku: item.Product ? item.Product.sku : "-",
      quantity: item.quantity,
      receivedQuantity: item.receivedQuantity,
      unitPriceText: money(item.unitPrice),
      totalText: money(item.total)
    }))
  });
};

const formData = async (order) => {
  let supplyError = null;
  if (process.env.SUPPLY_API_BASE_URL) {
    try { await syncSupplySuppliers(); }
    catch { supplyError = 'Supply is unavailable; showing last synced suppliers.'; }
  }
  const [suppliers, products] = await Promise.all([
    Supplier.findAll({ where: { isActive: true }, order: [["name", "ASC"]] }),
    Product.findAll({ where: { isActive: true }, order: [["name", "ASC"]] })
  ]);
  return {
    supplyError,
    suppliers: suppliers.map((s) => ({
      id: s.id, name: s.name, selected: order && s.id === order.supplierId
    })),
    productsJson: JSON.stringify(products.map((p) => ({
      id: p.id, name: p.name, sku: p.sku, costPrice: Number(p.costPrice)
    })))
  };
};

export const newPoPage = async (req, res) => {
  const data = await formData(null);
  res.render("purchase-orders/form", {
    title: "New Purchase Order",
    action: "/purchase-orders",
    order: {},
    itemsJson: "[]",
    ...data
  });
};

export const editPoPage = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: PurchaseOrderItem, as: "items" }]
  });
  if (!order) return res.redirect("/purchase-orders");
  if (!["draft", "pending"].includes(order.status)) {
    req.flash("error_msg", "Only draft or pending orders can be edited.");
    return res.redirect(`/purchase-orders/${order.id}`);
  }
  const data = await formData(order);
  res.render("purchase-orders/form", {
    title: `Edit ${order.orderNumber}`,
    action: `/purchase-orders/${order.id}`,
    order: order.get({ plain: true }),
    itemsJson: JSON.stringify(order.items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice)
    }))),
    ...data
  });
};

export const createPo = async (req, res) => {
  const result = await validateOrder(req.body);
  if (result.error) {
    req.flash("error_msg", result.error);
    return res.redirect("/purchase-orders/new");
  }
  const { supplierId, items } = result;

  try {
    const order = await createOrder({
      supplierId,
      userId: req.session.userId,
      items,
      notes: req.body.notes,
      expectedDate: req.body.expected_date
    });
    req.flash("success_msg", `Purchase order ${order.orderNumber} created.`);
    res.redirect(`/purchase-orders/${order.id}`);
  } catch (err) {
    req.flash("error_msg", "Could not create the purchase order. Please try again.");
    res.redirect("/purchase-orders/new");
  }
};

export const updatePo = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id);
  if (!order) return res.redirect("/purchase-orders");
  if (!["draft", "pending"].includes(order.status)) {
    req.flash("error_msg", "Only draft or pending orders can be updated.");
    return res.redirect(`/purchase-orders/${order.id}`);
  }
  const result = await validateOrder(req.body);
  if (result.error) {
    req.flash("error_msg", result.error);
    return res.redirect(`/purchase-orders/${order.id}/edit`);
  }
  const { supplierId, items } = result;

  try {
    await replaceOrderItems(order, {
      supplierId,
      items,
      notes: req.body.notes,
      expectedDate: req.body.expected_date
    });
    req.flash("success_msg", "Purchase order updated.");
  } catch (err) {
    req.flash("error_msg", "Could not update the purchase order. Please try again.");
  }
  res.redirect(`/purchase-orders/${order.id}`);
};

export const deletePo = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id);
  if (!order) return res.redirect("/purchase-orders");
  if (order.status !== "draft") {
    req.flash("error_msg", "Only draft orders can be deleted.");
    return res.redirect(`/purchase-orders/${order.id}`);
  }
  await order.destroy();
  req.flash("success_msg", "Purchase order deleted.");
  res.redirect("/purchase-orders");
};

export const updatePoStatus = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: PurchaseOrderItem, as: "items" }]
  });
  if (!order) return res.redirect("/purchase-orders");

  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status)) {
    req.flash("error_msg", "Invalid status.");
    return res.redirect(`/purchase-orders/${order.id}`);
  }

  try {
    await setOrderStatus(order, status, req.session.userId);
    if (status === "received") {
      req.flash("success_msg", "Order received. Stock quantities updated.");
    } else {
      req.flash("success_msg", `Order marked as ${status}.`);
    }
  } catch (err) {
    req.flash("error_msg", "Could not update the order status. Please try again.");
  }
  res.redirect(`/purchase-orders/${order.id}`);
};
