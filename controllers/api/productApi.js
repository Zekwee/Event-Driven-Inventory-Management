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

import { Op } from "sequelize";
import {
  sequelize,
  Category,
  Supplier,
  Product,
  StockMovement,
  User
} from "../../models/index.js";
import { adjustStock as applyStockAdjustment } from "../../services/stockService.js";
import { ok, fail, notFound, toPlain, toPlainList, parseIntOrNull } from "./apiHelpers.js";

const buildProductWhere = (query) => {
  const { search, category_id, supplier_id, stock_status, low_stock } = query;
  const where = {};
  const qtyConditions = [];

  if (low_stock === "true" || low_stock === "1") {
    qtyConditions.push({ quantity: { [Op.lte]: sequelize.col("min_stock_level") } });
  }
  if (stock_status === "low") {
    qtyConditions.push({ quantity: { [Op.gt]: 0 } });
    qtyConditions.push({ quantity: { [Op.lte]: sequelize.col("min_stock_level") } });
  } else if (stock_status === "out") {
    qtyConditions.push({ quantity: { [Op.lte]: 0 } });
  } else if (stock_status === "in") {
    qtyConditions.push({ quantity: { [Op.gt]: 0 } });
  }
  if (qtyConditions.length) where[Op.and] = qtyConditions;

  if (category_id) where.categoryId = parseIntOrNull(category_id);
  if (supplier_id) where.supplierId = parseIntOrNull(supplier_id);
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { sku: { [Op.like]: `%${search}%` } },
      { barcode: { [Op.like]: `%${search}%` } }
    ];
  }
  return where;
};

const listProducts = async (req, res) => {
  const where = buildProductWhere(req.query);
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.per_page) || 20));
  const { count, rows } = await Product.findAndCountAll({
    where,
    include: [Category, Supplier],
    order: [["name", "ASC"]],
    limit: perPage,
    offset: (page - 1) * perPage
  });
  res.setHeader("X-Total-Count", count);
  res.setHeader("X-Page", page);
  res.setHeader("X-Per-Page", perPage);
  ok(res, toPlainList(rows));
};

const getProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id, {
    include: [Category, Supplier]
  });
  if (!product) return notFound(res, "Product");
  const movements = await StockMovement.findAll({
    where: { productId: product.id },
    include: [User],
    order: [["createdAt", "DESC"]],
    limit: 20
  });
  const plain = toPlain(product);
  plain.stock_movements = toPlainList(movements).map((m) => ({
    id: m.id,
    transactionId: m.transactionId,
    parentTransactionId: m.parentTransactionId,
    type: m.type,
    quantity: m.quantity,
    reason: m.reason,
    notes: m.notes,
    reference_type: m.referenceType,
    reference_id: m.referenceId,
    user: m.User ? { id: m.User.id, name: m.User.name } : null,
    created_at: m.createdAt
  }));
  ok(res, plain);
};

const lowStock = async (req, res) => {
  const products = await Product.findAll({
    where: { quantity: { [Op.lte]: sequelize.col("min_stock_level") } },
    include: [Category, Supplier],
    order: [["quantity", "ASC"]]
  });
  ok(res, toPlainList(products));
};

const validateProductInput = async (body, excludeId = null) => {
  const fields = {
    name: (body.name || "").toString().trim(),
    sku: (body.sku || "").toString().trim(),
    description: body.description || null,
    categoryId: parseIntOrNull(body.category_id),
    supplierId: parseIntOrNull(body.supplier_id),
    unitPrice: parseFloat(body.unit_price),
    costPrice: parseFloat(body.cost_price),
    quantity: parseInt(body.quantity) || 0,
    minStockLevel: parseInt(body.min_stock_level) || 0,
    maxStockLevel: parseInt(body.max_stock_level) || 0,
    unit: (body.unit || "pcs").toString().trim(),
    location: body.location || null,
    barcode: body.barcode || null,
    isActive: body.is_active === undefined ? true : Boolean(body.is_active)
  };
  if (!fields.name) return { error: "name is required." };
  if (!fields.sku) return { error: "sku is required." };
  if (!fields.categoryId) return { error: "category_id is required." };
  if (Number.isNaN(fields.unitPrice) || fields.unitPrice < 0)
    return { error: "unit_price must be a number >= 0." };
  if (Number.isNaN(fields.costPrice) || fields.costPrice < 0)
    return { error: "cost_price must be a number >= 0." };
  if (!await Category.findByPk(fields.categoryId))
    return { error: "category_id does not exist." };
  if (fields.supplierId && !await Supplier.findByPk(fields.supplierId))
    return { error: "supplier_id does not exist." };
  const dup = await Product.findOne({ where: { sku: fields.sku }, paranoid: false });
  if (dup && dup.id !== excludeId) return { error: `sku "${fields.sku}" is already taken.` };
  return { fields };
};

const createProduct = async (req, res) => {
  const { fields, error } = await validateProductInput(req.body);
  if (error) return fail(res, error, 422);
  const product = await Product.create(fields);
  ok(res, toPlain(await Product.findByPk(product.id, { include: [Category, Supplier] })), 201);
};

const updateProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return notFound(res, "Product");
  const { fields, error } = await validateProductInput(req.body, product.id);
  if (error) return fail(res, error, 422);
  await product.update(fields);
  ok(res, toPlain(await Product.findByPk(product.id, { include: [Category, Supplier] })));
};

const deleteProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return notFound(res, "Product");
  await product.destroy();
  ok(res, { message: "Product archived." });
};

const listArchivedProducts = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.per_page) || 20));
  const { count, rows } = await Product.findAndCountAll({
    where: { deletedAt: { [Op.ne]: null } },
    paranoid: false,
    order: [["deletedAt", "DESC"]],
    limit: perPage,
    offset: (page - 1) * perPage
  });
  res.setHeader("X-Total-Count", count);
  res.setHeader("X-Page", page);
  res.setHeader("X-Per-Page", perPage);
  ok(res, toPlainList(rows));
};

const restoreProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id, { paranoid: false });
  if (!product || !product.deletedAt) return notFound(res, "Archived product");
  await product.restore();
  ok(res, toPlain(product));
};

const adjustStock = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return notFound(res, "Product");
  const { type, quantity, reason, notes, user_id } = req.body;
  const qty = parseInt(quantity);
  if (!["in", "out", "adjustment", "return"].includes(type))
    return fail(res, "type must be one of: in, out, adjustment, return.", 422);
  if (!Number.isInteger(qty) || qty < 1)
    return fail(res, "quantity must be a whole number >= 1.", 422);
  if (type === "out" && qty > product.quantity)
    return fail(res, `Cannot remove ${qty}; only ${product.quantity} in stock.`, 422);

  try {
    const updated = await applyStockAdjustment({
      productId: product.id,
      type,
      quantity: qty,
      reason: reason || null,
      notes: notes || null,
      userId: parseIntOrNull(user_id)
    });
    ok(res, toPlain(updated));
  } catch (err) {
    fail(res, err.message || "Stock adjustment failed.", 500);
  }
};

export {
  listProducts,
  getProduct,
  lowStock,
  createProduct,
  updateProduct,
  deleteProduct,
  listArchivedProducts,
  restoreProduct,
  adjustStock
};
