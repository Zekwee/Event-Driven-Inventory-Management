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

import { sequelize } from "./db.js";
import { User } from "./userModel.js";
import { Category } from "./categoryModel.js";
import { Supplier } from "./supplierModel.js";
import { Product } from "./productModel.js";
import { PurchaseOrder } from "./purchaseOrderModel.js";
import { PurchaseOrderItem } from "./purchaseOrderItemModel.js";
import { StockMovement } from "./stockMovementModel.js";
import { ApiKey } from "./apiKeyModel.js";
import { Sale, SaleItem } from './saleModel.js';
import { Warehouse, StockBalance, InventoryMovement, ReorderRule } from "./inventoryModel.js";

Category.belongsTo(Category, { as: "parent", foreignKey: "parentId", onDelete: "SET NULL" });
Category.hasMany(Category, { as: "children", foreignKey: "parentId" });
Category.hasMany(Product, { foreignKey: "categoryId" });

Supplier.hasMany(Product, { foreignKey: "supplierId" });
Supplier.hasMany(PurchaseOrder, { foreignKey: "supplierId" });

Product.belongsTo(Category, { foreignKey: { name: "categoryId", allowNull: false }, onDelete: "RESTRICT" });
Product.belongsTo(Supplier, { foreignKey: "supplierId", onDelete: "SET NULL" });
Product.hasMany(StockMovement, { foreignKey: "productId" });
Product.hasMany(PurchaseOrderItem, { foreignKey: "productId" });
Product.hasMany(SaleItem, { foreignKey: 'productId' });
Sale.belongsTo(User, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'RESTRICT' });
Sale.hasMany(SaleItem, { as: 'items', foreignKey: 'saleId', onDelete: 'RESTRICT' });
SaleItem.belongsTo(Sale, { foreignKey: { name: 'saleId', allowNull: false }, onDelete: 'RESTRICT' });
SaleItem.belongsTo(Product, { foreignKey: { name: 'productId', allowNull: false }, onDelete: 'RESTRICT' });

PurchaseOrder.belongsTo(Supplier, { foreignKey: { name: "supplierId", allowNull: false }, onDelete: "RESTRICT" });
PurchaseOrder.belongsTo(User, { foreignKey: { name: "userId", allowNull: false }, onDelete: "RESTRICT" });
PurchaseOrder.hasMany(PurchaseOrderItem, { as: "items", foreignKey: "purchaseOrderId", onDelete: "CASCADE" });

PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: { name: "purchaseOrderId", allowNull: false }, onDelete: "CASCADE" });
PurchaseOrderItem.belongsTo(Product, { foreignKey: { name: "productId", allowNull: false }, onDelete: "RESTRICT" });

StockMovement.belongsTo(Product, { foreignKey: { name: "productId", allowNull: false }, onDelete: "RESTRICT" });
StockMovement.belongsTo(User, { foreignKey: { name: "userId", allowNull: true }, onDelete: "SET NULL" });

StockBalance.belongsTo(Product, { foreignKey: "productId" });
StockBalance.belongsTo(Warehouse, { foreignKey: "warehouseId" });
Warehouse.hasMany(StockBalance, { foreignKey: "warehouseId" });
Product.hasMany(StockBalance, { foreignKey: "productId" });
InventoryMovement.belongsTo(Product, { foreignKey: "productId" });
InventoryMovement.belongsTo(Warehouse, { foreignKey: "warehouseId" });
Product.hasMany(InventoryMovement, { foreignKey: "productId" });
Warehouse.hasMany(InventoryMovement, { foreignKey: "warehouseId" });
ReorderRule.belongsTo(Product, { foreignKey: "productId" });

export {
  sequelize,
  User,
  Category,
  Supplier,
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  StockMovement,
  ApiKey, Sale, SaleItem
  ,Warehouse, StockBalance, InventoryMovement, ReorderRule
};
