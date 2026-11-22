import { Warehouse } from "../models/inventoryModel.js";
import { balanceRows, lowStockRows } from "../services/inventoryService.js";

export const warehousePage = async (req, res) => {
  const warehouses = await Warehouse.findAll({ order: [["name", "ASC"]] });
  res.render("inventory/warehouses", { title: "Warehouses", warehouses: warehouses.map(w => w.get({ plain: true })) });
};

export const createWarehouse = async (req, res) => {
  const { code, name, type, address } = req.body;
  if (!code || !name || !["main", "site", "transit"].includes(type)) {
    req.flash("error_msg", "Code, name, and a valid warehouse type are required.");
    return res.redirect("/warehouses");
  }
  try {
    await Warehouse.create({ code, name, type, address: address || null });
    req.flash("success_msg", "Warehouse created.");
  } catch (error) { req.flash("error_msg", error.name === "SequelizeUniqueConstraintError" ? "Warehouse code already exists." : error.message); }
  res.redirect("/warehouses");
};

export const stockLevelsPage = async (req, res) => {
  const [balances, lowStock] = await Promise.all([balanceRows(), lowStockRows()]);
  res.render("inventory/stock-levels", { title: "Stock Levels", balances, lowStock });
};
