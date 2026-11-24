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
  Category,
  Supplier,
  Product,
  PurchaseOrder,
  StockMovement
} from "../models/index.js";
import { statusBadge, typeBadge } from "./helpers.js";
import { syncSupplySuppliers } from '../services/supplySupplierMirror.js';

export const dashboardPage = async (req, res) => {
  let supplyError = null;
  let supplyCount = null;
  if (process.env.SUPPLY_API_BASE_URL) {
    try { supplyCount = (await syncSupplySuppliers()).length; }
    catch { supplyError = 'Supply data is temporarily unavailable; showing last synced suppliers.'; }
  }
  const totalProducts = await Product.count();
  const totalCategories = await Category.count();
  const totalSuppliers = supplyCount === null
    ? await Supplier.count()
    : supplyCount + await Supplier.count({ where: { id: { [Op.gt]: 0 } } });

  const [{ value: stockValue }] = await sequelize.query(
    `SELECT COALESCE(SUM(quantity * cost_price), 0) AS value
     FROM products WHERE deleted_at IS NULL`,
    { type: QueryTypes.SELECT }
  );

  const [{ count: lowStockCount }] = await sequelize.query(
    `SELECT COUNT(*) AS count FROM products
     WHERE deleted_at IS NULL AND quantity <= min_stock_level AND quantity > 0`,
    { type: QueryTypes.SELECT }
  );

  const outOfStockCount = await Product.count({ where: { quantity: 0 } });

  const recentMovements = await StockMovement.findAll({
    include: [Product, User],
    order: [["createdAt", "DESC"]],
    limit: 10
  });

  const recentOrders = await PurchaseOrder.findAll({
    include: [Supplier, User],
    order: [["createdAt", "DESC"]],
    limit: 10
  });

  const stockByCategory = await sequelize.query(
    `SELECT c.id, c.name AS category,
            COALESCE(SUM(p.quantity * p.cost_price), 0) AS value
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id AND p.deleted_at IS NULL
     GROUP BY c.id, c.name
     ORDER BY c.name`,
    { type: QueryTypes.SELECT }
  );

  res.render("dashboard", {
    title: "Dashboard",
    totalProducts,
    totalCategories,
    totalSuppliers,
    supplyError,
    totalStockValue: Number(stockValue).toFixed(2),
    lowStockCount: Number(lowStockCount),
    outOfStockCount,
    movements: recentMovements.map((m) => ({
      id: m.id,
      productName: m.Product ? m.Product.name : "(deleted)",
      userName: m.User ? m.User.name : "(unknown)",
      type: m.type,
      typeBadge: typeBadge(m.type),
      quantityText: (m.quantity > 0 ? "+" : "") + m.quantity,
      reason: m.reason || "-",
      dateText: m.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    })),
    orders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      supplierName: o.Supplier ? o.Supplier.name : "(deleted)",
      userName: o.User ? o.User.name : "(unknown)",
      status: o.status,
      statusBadge: statusBadge(o.status),
      dateText: o.createdAt.toLocaleDateString("en-US", { dateStyle: "medium" })
    })),
    chartLabels: JSON.stringify(stockByCategory.map((r) => r.category)),
    chartValues: JSON.stringify(stockByCategory.map((r) => Number(r.value)))
  });
};
