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
import { sequelize, Product, User, StockMovement } from "../../models/index.js";
import { ok, toPlainList, parseIntOrNull } from "./apiHelpers.js";

const TYPES = ["in", "out", "adjustment", "return"];

const listMovements = async (req, res) => {
  const { product_id, type, from, to } = req.query;
  const where = {};
  if (product_id) where.productId = parseIntOrNull(product_id);
  if (type && TYPES.includes(type)) where.type = type;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt[Op.gte] = new Date(`${from}T00:00:00`);
    if (to) where.createdAt[Op.lte] = new Date(`${to}T23:59:59`);
  }

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.per_page) || 20));
  const { count, rows } = await StockMovement.findAndCountAll({
    where,
    include: [{ model: Product, paranoid: false }, User],
    order: [["createdAt", "DESC"]],
    limit: perPage,
    offset: (page - 1) * perPage
  });
  res.setHeader("X-Total-Count", count);
  ok(res, toPlainList(rows).map((m) => ({
    ...m,
    product: m.Product ? { id: m.Product.id, name: m.Product.name, sku: m.Product.sku } : null,
    user: m.User ? { id: m.User.id, name: m.User.name } : null,
    Product: undefined,
    User: undefined
  })));
};

const movementsByProduct = async (req, res) => {
  const productId = parseIntOrNull(req.params.productId);
  const product = await Product.findByPk(productId, { paranoid: false });
  if (!product) return ok(res, { error: "Product not found." }, 404);
  const movements = await StockMovement.findAll({
    where: { productId },
    include: [User],
    order: [["createdAt", "DESC"]],
    limit: 50
  });
  ok(res, toPlainList(movements).map((m) => ({
    ...m,
    user: m.User ? { id: m.User.id, name: m.User.name } : null,
    User: undefined
  })));
};

// Lightweight summary other modules can poll for stock health.
const stockSummary = async (req, res) => {
  const [{ total_products, total_value, low_stock, out_of_stock }] =
    await sequelize.query(
      `SELECT COUNT(*) AS total_products,
              COALESCE(SUM(quantity * cost_price), 0) AS total_value,
              SUM(CASE WHEN quantity <= min_stock_level AND quantity > 0 THEN 1 ELSE 0 END) AS low_stock,
              SUM(CASE WHEN quantity <= 0 THEN 1 ELSE 0 END) AS out_of_stock
       FROM products WHERE deleted_at IS NULL`,
      { type: QueryTypes.SELECT }
    );
  ok(res, {
    total_products: Number(total_products),
    total_value: Number(total_value),
    low_stock: Number(low_stock || 0),
    out_of_stock: Number(out_of_stock || 0)
  });
};

export { listMovements, movementsByProduct, stockSummary };
