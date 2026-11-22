import { Product } from "../../models/index.js";
import { Warehouse, ReorderRule, InventoryMovement } from "../../models/inventoryModel.js";
import { balanceRows, lowStockRows, postMovement } from "../../services/inventoryService.js";
import { Op } from "sequelize";

const exported = (data) => ({ source: "rekta-inventory", exportedAt: new Date().toISOString(), count: data.length, data });
const fail = (res, error) => res.status(422).json({ error: error.message || "Invalid inventory request." });

export const stockLevels = async (req, res) => res.json(exported(await balanceRows({ productId: req.query.productId, warehouseId: req.query.warehouseId })));
export const lowStock = async (req, res) => res.json(exported(await lowStockRows()));
export const movements = async (req, res) => {
  const where = {};
  if (req.query.productId) where.productId = req.query.productId;
  if (req.query.from || req.query.to) where.createdAt = {};
  if (req.query.from) where.createdAt[Op.gte] = new Date(req.query.from);
  if (req.query.to) where.createdAt[Op.lte] = new Date(req.query.to);
  const rows = await InventoryMovement.findAll({ where, order: [["createdAt", "DESC"]], limit: 200 });
  res.json(exported(rows.map(row => row.get({ plain: true }))));
};
export const warehouses = async (req, res) => res.json(exported(await Warehouse.findAll({ where: { active: true }, order: [["name", "ASC"]] })));
export const createWarehouse = async (req, res) => {
  try { res.status(201).json({ data: await Warehouse.create({ code: req.body.code, name: req.body.name, type: req.body.type, address: req.body.address }) }); }
  catch (error) { fail(res, error); }
};
export const receiveMovement = async (req, res) => {
  try {
    const result = await postMovement({ ...req.body, performedById: req.body.userId ?? null });
    res.status(result.duplicate ? 200 : 201).json({ data: result.movement, duplicate: result.duplicate });
  } catch (error) { fail(res, error); }
};
export const products = async (req, res) => {
  const rows = await Product.findAll({ where: { isActive: true }, order: [["name", "ASC"]] });
  res.json(exported(rows));
};
