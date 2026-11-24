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

import { DataTypes } from "sequelize";
import { sequelize } from "./db.js";
import { transactionIdAttribute, transactionReference } from './transactionReference.js';

export const StockMovement = sequelize.define("StockMovement", {
  transactionId: transactionIdAttribute('STK'),
  parentTransactionId: {
    type: DataTypes.VIRTUAL(DataTypes.STRING, ['referenceType', 'referenceId']),
    get() { return this.referenceType === 'purchase_order' && this.referenceId ? transactionReference('PO', this.referenceId) : null; }
  },
  productId: { type: DataTypes.INTEGER, allowNull: false },
  userId: { type: DataTypes.INTEGER, allowNull: true },
  type: {
    type: DataTypes.ENUM("in", "out", "adjustment", "return"),
    allowNull: false
  },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  referenceType: { type: DataTypes.STRING, allowNull: true },
  referenceId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
  reason: { type: DataTypes.STRING, allowNull: true },
  notes: { type: DataTypes.TEXT, allowNull: true }
});
