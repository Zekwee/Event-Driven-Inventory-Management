import { DataTypes } from "sequelize";
import { sequelize } from "./db.js";
import { transactionIdAttribute } from './transactionReference.js';

export const Warehouse = sequelize.define("InventoryWarehouse", {
  code: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(120), allowNull: false },
  type: { type: DataTypes.ENUM("main", "site", "transit"), allowNull: false, defaultValue: "main" },
  address: { type: DataTypes.STRING, allowNull: true },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, { tableName: "inventory_warehouses" });

export const StockBalance = sequelize.define("InventoryStockBalance", {
  productId: { type: DataTypes.INTEGER, allowNull: false },
  warehouseId: { type: DataTypes.INTEGER, allowNull: false },
  onHand: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
  reserved: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 }
}, { tableName: "inventory_stock_balances", indexes: [{ unique: true, fields: ["product_id", "warehouse_id"] }] });

export const InventoryMovement = sequelize.define("InventoryMovement", {
  transactionId: transactionIdAttribute('WHM'),
  productId: { type: DataTypes.INTEGER, allowNull: false },
  warehouseId: { type: DataTypes.INTEGER, allowNull: false },
  type: { type: DataTypes.ENUM("IN", "OUT", "TRANSFER", "ADJUSTMENT", "RETURN"), allowNull: false },
  quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
  direction: { type: DataTypes.ENUM("in", "out"), allowNull: false },
  referenceType: { type: DataTypes.STRING(50), allowNull: false },
  referenceId: { type: DataTypes.STRING(80), allowNull: true },
  referenceNumber: { type: DataTypes.STRING(100), allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: true },
  performedById: { type: DataTypes.INTEGER, allowNull: true }
}, { tableName: "inventory_movements", updatedAt: false, indexes: [{ name: "inventory_movement_reference_unique", unique: true, fields: ["reference_type", "reference_id", "product_id", "warehouse_id", "type"] }] });

export const ReorderRule = sequelize.define("InventoryReorderRule", {
  productId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  minimumStock: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
  reorderPoint: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
  reorderQuantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 }
}, { tableName: "inventory_reorder_rules" });

export const Inventory = { Warehouse, StockBalance, InventoryMovement, ReorderRule };
