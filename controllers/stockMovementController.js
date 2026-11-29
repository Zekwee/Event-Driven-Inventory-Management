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
import { Product, User, StockMovement } from "../models/index.js";
import { paginate, formatDateTime, typeBadge } from "./helpers.js";
import { transactionReference } from '../models/transactionReference.js';

const TYPES = ["in", "out", "adjustment", "return"];

export const movementList = async (req, res) => {
  const { product_id, type, from, to } = req.query;
  const where = {};
  if (product_id) where.productId = product_id;
  if (type && TYPES.includes(type)) where.type = type;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt[Op.gte] = new Date(`${from}T00:00:00`);
    if (to) where.createdAt[Op.lte] = new Date(`${to}T23:59:59`);
  }

  const count = await StockMovement.count({ where });
  const pager = paginate(req.query, count);
  const movements = await StockMovement.findAll({
    where,
    include: [{ model: Product, paranoid: false }, User],
    order: [["createdAt", "DESC"]],
    limit: pager.limit,
    offset: pager.offset
  });

  const products = await Product.findAll({
    paranoid: false,
    order: [["name", "ASC"]],
    attributes: ["id", "name"]
  });

  const params = new URLSearchParams();
  for (const key of ["product_id", "type", "from", "to"]) {
    if (req.query[key]) params.set(key, req.query[key]);
  }
  const filterQs = params.toString() ? "&" + params.toString() : "";

  res.render("movements/index", {
    title: "Stock Movements",
    products: products.map((p) => ({
      id: p.id, name: p.name, selected: String(p.id) === String(product_id)
    })),
    types: TYPES.map((t) => ({
      value: t, label: t[0].toUpperCase() + t.slice(1), selected: t === type
    })),
    allTypesSelected: !type,
    from: from || "",
    to: to || "",
    movements: movements.map((m) => ({
      id: m.id,
      transactionId: m.transactionId,
      parentTransactionId: m.parentTransactionId,
      productName: m.Product ? m.Product.name : "(unknown)",
      productId: m.productId,
      userName: m.User ? m.User.name : "(unknown)",
      type: m.type,
      typeBadge: typeBadge(m.type),
      quantityText: (m.quantity > 0 ? "+" : "") + m.quantity,
      reason: m.reason || "-",
      referenceText: m.referenceType === "purchase_order"
        ? `PO #${m.referenceId}`
        : m.referenceType === 'sale' ? transactionReference('SAL', m.referenceId) : 'Manual',
      dateText: formatDateTime(m.createdAt)
    })),
    pagination: pager.view,
    filterQs
  });
};
