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

import { Op, QueryTypes } from "sequelize";
import {
  sequelize,
  User,
  Supplier,
  Product,
  PurchaseOrder,
  PurchaseOrderItem
} from "../../models/index.js";
import {
  createOrder,
  replaceOrderItems,
  setOrderStatus,
  ORDER_STATUSES
} from "../../services/purchaseOrderService.js";
import { ok, fail, notFound, toPlain, toPlainList, parseIntOrNull } from "./apiHelpers.js";

const includeOrder = [
  Supplier,
  User,
  { model: PurchaseOrderItem, as: "items", include: [Product] }
];

const listOrders = async (req, res) => {
  const { status, supplier_id } = req.query;
  const where = {};
  if (status && ORDER_STATUSES.includes(status)) where.status = status;
  if (supplier_id) where.supplierId = parseIntOrNull(supplier_id);

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.per_page) || 20));
  const { count, rows } = await PurchaseOrder.findAndCountAll({
    where,
    include: [Supplier, User],
    order: [["createdAt", "DESC"]],
    limit: perPage,
    offset: (page - 1) * perPage
  });

  const itemCounts = await sequelize.query(
    `SELECT purchase_order_id AS id, COUNT(*) AS count
     FROM purchase_order_items GROUP BY purchase_order_id`,
    { type: QueryTypes.SELECT }
  );
  const countMap = {};
  for (const row of itemCounts) countMap[row.id] = Number(row.count);

  res.setHeader("X-Total-Count", count);
  ok(res, toPlainList(rows).map((o) => ({
    ...o,
    supplier: o.Supplier,
    user: o.User,
    items_count: countMap[o.id] || 0,
    Supplier: undefined,
    User: undefined
  })));
};

const getOrder = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id, { include: includeOrder });
  if (!order) return notFound(res, "Purchase order");
  const plain = toPlain(order);
  plain.items = (plain.items || []).map((item) => ({
    ...item,
    product: item.Product ? {
      id: item.Product.id,
      name: item.Product.name,
      sku: item.Product.sku
    } : null,
    Product: undefined
  }));
  ok(res, plain);
};

const parseItems = (body) => {
  const raw = body.items;
  if (!Array.isArray(raw) || raw.length === 0)
    return { error: "items must be a non-empty array." };
  const items = [];
  for (const item of raw) {
    const productId = parseIntOrNull(item.product_id);
    const quantity = parseInt(item.quantity);
    const unitPrice = parseFloat(item.unit_price);
    if (!productId) return { error: "Every item needs a product_id." };
    items.push({ productId, quantity, unitPrice });
  }
  return { items };
};

// API calls have no session user — the calling module must say which
// user the order belongs to via user_id.
const resolveActor = async (body) => {
  const userId = parseIntOrNull(body.user_id);
  if (!userId) return { error: "user_id is required (the user this action belongs to)." };
  const user = await User.findByPk(userId);
  if (!user) return { error: "user_id does not exist." };
  return { userId };
};

const validateOrderInput = async (body) => {
  const actor = await resolveActor(body);
  if (actor.error) return actor;
  const supplierId = parseIntOrNull(body.supplier_id);
  if (!supplierId) return { error: "supplier_id is required." };
  if (!await Supplier.findByPk(supplierId)) return { error: "supplier_id does not exist." };
  const parsed = parseItems(body);
  if (parsed.error) return parsed;
  for (const item of parsed.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1)
      return { error: "Every item needs a quantity >= 1." };
    if (Number.isNaN(item.unitPrice) || item.unitPrice < 0)
      return { error: "Item unit_price must be a number >= 0." };
    if (!await Product.findByPk(item.productId))
      return { error: `product_id ${item.productId} does not exist.` };
  }
  return { userId: actor.userId, supplierId, items: parsed.items };
};

const createPo = async (req, res) => {
  const result = await validateOrderInput(req.body);
  if (result.error) return fail(res, result.error, 422);
  try {
    const order = await createOrder({
      supplierId: result.supplierId,
      userId: result.userId,
      items: result.items,
      notes: req.body.notes,
      expectedDate: req.body.expected_date
    });
    const full = await PurchaseOrder.findByPk(order.id, { include: includeOrder });
    ok(res, toPlain(full), 201);
  } catch (err) {
    fail(res, "Could not create the purchase order.", 500);
  }
};

const updatePo = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id);
  if (!order) return notFound(res, "Purchase order");
  if (!["draft", "pending"].includes(order.status))
    return fail(res, "Only draft or pending orders can be updated.", 422);
  const result = await validateOrderInput(req.body);
  if (result.error) return fail(res, result.error, 422);
  try {
    await replaceOrderItems(order, {
      supplierId: result.supplierId,
      items: result.items,
      notes: req.body.notes,
      expectedDate: req.body.expected_date
    });
    const full = await PurchaseOrder.findByPk(order.id, { include: includeOrder });
    ok(res, toPlain(full));
  } catch (err) {
    fail(res, "Could not update the purchase order.", 500);
  }
};

const updatePoStatus = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id);
  if (!order) return notFound(res, "Purchase order");
  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status))
    return fail(res, `status must be one of: ${ORDER_STATUSES.join(", ")}.`, 422);
  const actor = await resolveActor(req.body);
  if (actor.error) return fail(res, actor.error, 422);
  try {
    await setOrderStatus(order, status, actor.userId);
    const full = await PurchaseOrder.findByPk(order.id, { include: includeOrder });
    ok(res, toPlain(full));
  } catch (err) {
    fail(res, "Could not update the order status.", 500);
  }
};

const deletePo = async (req, res) => {
  const order = await PurchaseOrder.findByPk(req.params.id);
  if (!order) return notFound(res, "Purchase order");
  if (order.status !== "draft")
    return fail(res, "Only draft orders can be deleted.", 422);
  await order.destroy();
  ok(res, { message: "Purchase order deleted." });
};

export {
  listOrders,
  getOrder,
  createPo,
  updatePo,
  updatePoStatus,
  deletePo
};
