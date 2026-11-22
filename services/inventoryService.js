import { Op } from "sequelize";
import { sequelize, Product } from "../models/index.js";
import { Warehouse, StockBalance, InventoryMovement, ReorderRule } from "../models/inventoryModel.js";

export const ensureInventoryTables = async () => {
  // Foreign-key tables must be created after their warehouse parent.
  await Warehouse.sync();
  await StockBalance.sync();
  await InventoryMovement.sync();
  await ReorderRule.sync();
};

export const balanceRows = async ({ productId, warehouseId } = {}) => {
  const where = {};
  if (productId) where.productId = productId;
  if (warehouseId) where.warehouseId = warehouseId;
  const rows = await StockBalance.findAll({ where, include: [{ model: Product, attributes: ["id", "name", "sku", "unit"] }, { model: Warehouse, attributes: ["id", "code", "name", "type"] }] });
  return rows.map(row => ({ ...row.get({ plain: true }), available: Number(row.onHand) - Number(row.reserved) }));
};

export const postMovement = async ({ productId, warehouseId, type, quantity, referenceType, referenceId, referenceNumber, remarks, performedById }) => {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) throw new Error("Quantity must be greater than zero.");
  const direction = ["OUT", "RETURN"].includes(type) ? "out" : "in";
  return sequelize.transaction(async transaction => {
    const existing = referenceId == null ? null : await InventoryMovement.findOne({ where: { referenceType, referenceId: String(referenceId), productId, warehouseId, type }, transaction });
    if (existing) return { movement: existing, duplicate: true };
    const [balance] = await StockBalance.findOrCreate({ where: { productId, warehouseId }, defaults: { onHand: 0, reserved: 0 }, transaction });
    const next = Number(balance.onHand) + (direction === "out" ? -qty : qty);
    if (next < 0) throw new Error("Insufficient available stock.");
    await balance.update({ onHand: next }, { transaction });
    const movement = await InventoryMovement.create({ productId, warehouseId, type, quantity: qty, direction, referenceType, referenceId: referenceId == null ? null : String(referenceId), referenceNumber, remarks, performedById }, { transaction });
    return { movement, duplicate: false };
  });
};

export const lowStockRows = async () => {
  const rows = await balanceRows();
  const rules = await ReorderRule.findAll({ where: { productId: { [Op.in]: rows.map(r => r.productId) } } });
  const byProduct = new Map(rules.map(r => [r.productId, r.get({ plain: true })]));
  return rows.filter(row => Number(row.available) <= Number(byProduct.get(row.productId)?.reorderPoint ?? 0))
    .map(row => ({ ...row, reorderQuantity: Number(byProduct.get(row.productId)?.reorderQuantity ?? 0) }));
};
