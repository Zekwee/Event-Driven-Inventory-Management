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

import { sequelize, Product, StockMovement } from "../models/index.js";

// Applies a manual stock change: records a StockMovement and updates the
// product quantity inside one transaction. "out" decrements, everything
// else increments — same rule the original app uses.
export const adjustStock = async ({ productId, type, quantity, reason, notes, userId }) => {
  const product = await Product.findByPk(productId);
  if (!product) throw new Error("Product not found.");

  const change = type === "out" ? -quantity : quantity;
  return sequelize.transaction(async (t) => {
    const movement = await StockMovement.create({
      productId,
      userId,
      type,
      quantity: change,
      referenceType: "manual",
      reason: reason || null,
      notes: notes || null
    }, { transaction: t });
    await product.increment("quantity", { by: change, transaction: t });
    await product.reload({ transaction: t });
    // Preserve the product response while returning the committed movement reference.
    product.setDataValue('transactionId', movement.transactionId);
    return product;
  });
};
