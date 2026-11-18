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
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  StockMovement
} from "../models/index.js";

export const TAX_RATE = 0.10;
export const ORDER_STATUSES = ["draft", "pending", "approved", "received", "cancelled"];

// PO-YYYYMMDD-NNNN, sequential per day.
export const generateOrderNumber = async (transaction) => {
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const prefix = `PO-${ymd}-`;
  const last = await PurchaseOrder.findOne({
    where: { orderNumber: { [Op.like]: `${prefix}%` } },
    order: [["orderNumber", "DESC"]],
    transaction
  });
  const next = last ? parseInt(last.orderNumber.slice(-4)) + 1 : 1;
  return prefix + String(next).padStart(4, "0");
};

// items: [{ productId, quantity, unitPrice }] — totals always recomputed
// server-side, never trusted from the client.
export const computeTotals = (items) => {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
};

export const createOrder = async ({ supplierId, userId, items, notes, expectedDate }) => {
  const totals = computeTotals(items);
  return sequelize.transaction(async (t) => {
    const order = await PurchaseOrder.create({
      orderNumber: await generateOrderNumber(t),
      supplierId,
      userId,
      status: "draft",
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      notes: notes || null,
      expectedDate: expectedDate || null
    }, { transaction: t });

    await PurchaseOrderItem.bulkCreate(items.map((i) => ({
      purchaseOrderId: order.id,
      productId: i.productId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      total: i.quantity * i.unitPrice
    })), { transaction: t });

    return order;
  });
};

// Replaces supplier + all line items. Caller must check the order is
// draft/pending first.
export const replaceOrderItems = async (order, { supplierId, items, notes, expectedDate }) => {
  const totals = computeTotals(items);
  return sequelize.transaction(async (t) => {
    await order.update({
      supplierId,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      notes: notes || null,
      expectedDate: expectedDate || null
    }, { transaction: t });

    await PurchaseOrderItem.destroy({
      where: { purchaseOrderId: order.id },
      transaction: t
    });
    await PurchaseOrderItem.bulkCreate(items.map((i) => ({
      purchaseOrderId: order.id,
      productId: i.productId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      total: i.quantity * i.unitPrice
    })), { transaction: t });

    return order.reload({ include: [{ model: PurchaseOrderItem, as: "items" }], transaction: t });
  });
};

// Moves an order to a new status. Marking "received" is the special case:
// every line item adds stock and writes a StockMovement in one transaction.
export const setOrderStatus = async (order, status, userId) => {
  if (status === "received") {
    return sequelize.transaction(async (t) => {
      const items = await PurchaseOrderItem.findAll({
        where: { purchaseOrderId: order.id },
        transaction: t
      });
      for (const item of items) {
        await StockMovement.create({
          productId: item.productId,
          userId,
          type: "in",
          quantity: item.quantity,
          referenceType: "purchase_order",
          referenceId: order.id,
          reason: `Purchase Order received: ${order.orderNumber}`
        }, { transaction: t });
        await Product.increment("quantity", {
          by: item.quantity,
          where: { id: item.productId },
          transaction: t
        });
        await item.update({ receivedQuantity: item.quantity }, { transaction: t });
      }
      await order.update({
        status: "received",
        receivedDate: new Date().toISOString().slice(0, 10)
      }, { transaction: t });
      return order.reload({ transaction: t });
    });
  }
  await order.update({ status });
  return order;
};
