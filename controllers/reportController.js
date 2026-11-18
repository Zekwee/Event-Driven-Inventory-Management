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
import { sequelize } from "../models/index.js";
import { money } from "./helpers.js";

export const reportsPage = async (req, res) => {
  const period = [7, 30, 90].includes(parseInt(req.query.period))
    ? parseInt(req.query.period)
    : 30;
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - period);
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);

  // Inventory summary
  const [{ total_products, total_value, low_stock, out_of_stock }] =
    await sequelize.query(
      `SELECT COUNT(*) AS total_products,
              COALESCE(SUM(quantity * cost_price), 0) AS total_value,
              SUM(CASE WHEN quantity <= min_stock_level AND quantity > 0 THEN 1 ELSE 0 END) AS low_stock,
              SUM(CASE WHEN quantity <= 0 THEN 1 ELSE 0 END) AS out_of_stock
       FROM products WHERE deleted_at IS NULL`,
      { type: QueryTypes.SELECT }
    );

  const byCategory = await sequelize.query(
    `SELECT c.name AS category,
            COUNT(p.id) AS products_count,
            COALESCE(SUM(p.quantity), 0) AS total_quantity,
            COALESCE(SUM(p.quantity * p.cost_price), 0) AS total_value
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id AND p.deleted_at IS NULL
     GROUP BY c.id, c.name
     ORDER BY c.name`,
    { type: QueryTypes.SELECT }
  );

  // Stock movement stats for the period
  const movementRows = await sequelize.query(
    `SELECT type, COALESCE(SUM(ABS(quantity)), 0) AS total
     FROM stock_movements
     WHERE created_at BETWEEN :from AND :to
     GROUP BY type`,
    {
      type: QueryTypes.SELECT,
      replacements: { from: `${fromStr} 00:00:00`, to: `${toStr} 23:59:59` }
    }
  );
  const movementStats = { in: 0, out: 0, adjustment: 0, return: 0 };
  for (const row of movementRows) movementStats[row.type] = Number(row.total);

  const dailyRows = await sequelize.query(
    `SELECT DATE(created_at) AS date, type, COALESCE(SUM(ABS(quantity)), 0) AS total
     FROM stock_movements
     WHERE created_at BETWEEN :from AND :to
     GROUP BY date, type
     ORDER BY date`,
    {
      type: QueryTypes.SELECT,
      replacements: { from: `${fromStr} 00:00:00`, to: `${toStr} 23:59:59` }
    }
  );
  const dailyMap = {};
  for (const row of dailyRows) {
    const day = row.date instanceof Date
      ? row.date.toISOString().slice(0, 10)
      : String(row.date).slice(0, 10);
    dailyMap[day] = dailyMap[day] || {};
    dailyMap[day][row.type] = Number(row.total);
  }
  const chartLabels = [];
  const chartIn = [];
  const chartOut = [];
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    chartLabels.push(key);
    chartIn.push(dailyMap[key] ? dailyMap[key].in || 0 : 0);
    chartOut.push(dailyMap[key] ? dailyMap[key].out || 0 : 0);
  }

  // Top products
  const topByValue = await sequelize.query(
    `SELECT name, sku, (quantity * cost_price) AS value
     FROM products WHERE deleted_at IS NULL
     ORDER BY value DESC LIMIT 10`,
    { type: QueryTypes.SELECT }
  );
  const topByMovement = await sequelize.query(
    `SELECT p.name, p.sku, COUNT(sm.id) AS movements
     FROM products p
     LEFT JOIN stock_movements sm ON sm.product_id = p.id
     WHERE p.deleted_at IS NULL
     GROUP BY p.id, p.name, p.sku
     ORDER BY movements DESC LIMIT 10`,
    { type: QueryTypes.SELECT }
  );

  // Purchase order stats
  const poRows = await sequelize.query(
    `SELECT status, COUNT(*) AS count FROM purchase_orders GROUP BY status`,
    { type: QueryTypes.SELECT }
  );
  const orderStats = { draft: 0, pending: 0, approved: 0, received: 0, cancelled: 0 };
  for (const row of poRows) orderStats[row.status] = Number(row.count);
  const [{ spend }] = await sequelize.query(
    `SELECT COALESCE(SUM(total), 0) AS spend
     FROM purchase_orders WHERE status = 'received'`,
    { type: QueryTypes.SELECT }
  );

  res.render("reports/index", {
    title: "Reports",
    period,
    periods: [7, 30, 90].map((p) => ({ value: p, selected: p === period })),
    summary: {
      totalProducts: Number(total_products),
      totalValueText: money(total_value),
      lowStock: Number(low_stock || 0),
      outOfStock: Number(out_of_stock || 0)
    },
    byCategory: byCategory.map((r) => ({
      category: r.category,
      productsCount: Number(r.products_count),
      totalQuantity: Number(r.total_quantity),
      totalValueText: money(r.total_value)
    })),
    movementStats,
    chartLabels: JSON.stringify(chartLabels),
    chartIn: JSON.stringify(chartIn),
    chartOut: JSON.stringify(chartOut),
    topByValue: topByValue.map((r) => ({
      name: r.name, sku: r.sku, valueText: money(r.value)
    })),
    topByMovement: topByMovement.map((r) => ({
      name: r.name, sku: r.sku, movements: Number(r.movements)
    })),
    orderStats,
    totalSpendText: money(spend)
  });
};
