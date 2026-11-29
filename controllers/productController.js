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
  Category,
  Supplier,
  Product,
  StockMovement,
  User
} from "../models/index.js";
import { adjustStock as applyStockAdjustment } from "../services/stockService.js";
import { syncSupplySuppliers } from '../services/supplySupplierMirror.js';
import { transactionReference } from '../models/transactionReference.js';
import { paginate, money, formatDateTime, stockBadge, typeBadge } from "./helpers.js";

const lowStockWhere = () => ({
  quantity: { [Op.gt]: 0, [Op.lte]: sequelize.col("min_stock_level") }
});

const productRow = (p) => {
  const badge = stockBadge(p);
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    categoryName: p.Category ? p.Category.name : "-",
    supplierName: p.Supplier ? p.Supplier.name : "-",
    quantity: p.quantity,
    unit: p.unit,
    minStockLevel: p.minStockLevel,
    unitPriceText: money(p.unitPrice),
    costPriceText: money(p.costPrice),
    stockValueText: money(Number(p.quantity) * Number(p.costPrice)),
    stockText: badge.text,
    stockClass: badge.class,
    isActive: p.isActive,
    isArchived: Boolean(p.deletedAt)
  };
};

const filterQueryString = (query) => {
  const params = new URLSearchParams();
  for (const key of ["search", "category_id", "supplier_id", "stock_status", "view"]) {
    if (query[key]) params.set(key, query[key]);
  }
  const str = params.toString();
  return str ? "&" + str : "";
};

export const productList = async (req, res) => {
  if (process.env.SUPPLY_API_BASE_URL) {
    try { await syncSupplySuppliers(); } catch { /* Existing local rows remain usable. */ }
  }
  const { search, category_id, supplier_id, stock_status } = req.query;
  const isArchived = req.query.view === "archived";
  const where = isArchived ? { deletedAt: { [Op.ne]: null } } : {};
  if (category_id) where.categoryId = category_id;
  if (supplier_id) where.supplierId = supplier_id;
  if (stock_status === "low") {
    where[Op.and] = [
      { quantity: { [Op.gt]: 0 } },
      { quantity: { [Op.lte]: sequelize.col("min_stock_level") } }
    ];
  } else if (stock_status === "out") {
    where.quantity = { [Op.lte]: 0 };
  } else if (stock_status === "in") {
    where.quantity = { [Op.gt]: 0 };
  }
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { sku: { [Op.like]: `%${search}%` } },
      { barcode: { [Op.like]: `%${search}%` } }
    ];
  }

  const count = await Product.count({ where, paranoid: !isArchived });
  const pager = paginate(req.query, count);
  const products = await Product.findAll({
    where,
    paranoid: !isArchived,
    include: [Category, Supplier],
    order: [["name", "ASC"]],
    limit: pager.limit,
    offset: pager.offset
  });

  const [categories, suppliers] = await Promise.all([
    Category.findAll({ order: [["name", "ASC"]] }),
    Supplier.findAll({ order: [["name", "ASC"]] })
  ]);

  res.render("products/index", {
    title: "Products",
    isArchived,
    search: search || "",
    categories: categories.map((c) => ({
      id: c.id, name: c.name, selected: String(c.id) === String(category_id)
    })),
    suppliers: suppliers.map((s) => ({
      id: s.id, name: s.name, selected: String(s.id) === String(supplier_id)
    })),
    stockStatuses: [
      { value: "", label: "All stock", selected: !stock_status },
      { value: "in", label: "In Stock", selected: stock_status === "in" },
      { value: "low", label: "Low Stock", selected: stock_status === "low" },
      { value: "out", label: "Out of Stock", selected: stock_status === "out" }
    ],
    products: products.map(productRow),
    pagination: pager.view,
    filterQs: filterQueryString(req.query)
  });
};

export const lowStockPage = async (req, res) => {
  const products = await Product.findAll({
    where: { quantity: { [Op.lte]: sequelize.col("min_stock_level") } },
    include: [Category, Supplier],
    order: [["quantity", "ASC"]]
  });
  res.render("products/lowstock", {
    title: "Low Stock",
    products: products.map(productRow)
  });
};

export const productShow = async (req, res) => {
  const product = await Product.findByPk(req.params.id, {
    paranoid: false,
    include: [Category, Supplier]
  });
  if (!product) return res.redirect("/products");

  const movements = await StockMovement.findAll({
    where: { productId: product.id },
    include: [User],
    order: [["createdAt", "DESC"]],
    limit: 20
  });

  const badge = stockBadge(product);
  res.render("products/show", {
    title: product.name,
    product: {
      id: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode || "-",
      description: product.description || "-",
      categoryName: product.Category ? product.Category.name : "-",
      supplierName: product.Supplier ? product.Supplier.name : "-",
      location: product.location || "-",
      unit: product.unit,
      quantity: product.quantity,
      minStockLevel: product.minStockLevel,
      maxStockLevel: product.maxStockLevel,
      unitPriceText: money(product.unitPrice),
      costPriceText: money(product.costPrice),
      stockValueText: money(Number(product.quantity) * Number(product.costPrice)),
      stockText: badge.text,
      stockClass: badge.class,
      isActive: product.isActive,
      isArchived: Boolean(product.deletedAt),
      statusText: product.isActive ? "Active" : "Inactive"
    },
    movements: movements.map((m) => ({
      type: m.type,
      typeBadge: typeBadge(m.type),
      quantityText: (m.quantity > 0 ? "+" : "") + m.quantity,
      reason: m.reason || "-",
      notes: m.notes || "",
      userName: m.User ? m.User.name : "(unknown)",
      referenceText: m.referenceType === "purchase_order"
        ? `PO #${m.referenceId}`
        : m.referenceType === 'sale' ? transactionReference('SAL', m.referenceId) : 'Manual',
      dateText: formatDateTime(m.createdAt)
    }))
  });
};

const productFields = (body) => ({
  name: (body.name || "").trim(),
  sku: (body.sku || "").trim(),
  description: body.description || null,
  categoryId: body.category_id ? parseInt(body.category_id) : null,
  supplierId: body.supplier_id ? parseInt(body.supplier_id) : null,
  unitPrice: parseFloat(body.unit_price) || 0,
  costPrice: parseFloat(body.cost_price) || 0,
  quantity: parseInt(body.quantity) || 0,
  minStockLevel: parseInt(body.min_stock_level) || 0,
  maxStockLevel: parseInt(body.max_stock_level) || 0,
  unit: (body.unit || "pcs").trim(),
  location: body.location || null,
  barcode: body.barcode || null,
  isActive: body.is_active === "on" || body.is_active === "1" || body.is_active === true
});

const validateProduct = async (fields, excludeId) => {
  if (!fields.name) return "Product name is required.";
  if (!fields.sku) return "SKU is required.";
  if (!fields.categoryId) return "Category is required.";
  if (fields.unitPrice < 0 || fields.costPrice < 0) return "Prices cannot be negative.";
  const duplicate = await Product.findOne({
    where: { sku: fields.sku },
    paranoid: false
  });
  if (duplicate && duplicate.id !== excludeId) return `SKU "${fields.sku}" is already taken.`;
  const category = await Category.findByPk(fields.categoryId);
  if (!category) return "Selected category does not exist.";
  if (fields.supplierId) {
    const supplier = await Supplier.findByPk(fields.supplierId);
    if (!supplier) return "Selected supplier does not exist.";
  }
  return null;
};

const formOptions = async (categoryId, supplierId) => {
  let supplyError = null;
  if (process.env.SUPPLY_API_BASE_URL) {
    try { await syncSupplySuppliers(); }
    catch { supplyError = 'Supply is unavailable; showing last synced suppliers.'; }
  }
  const [categories, suppliers] = await Promise.all([
    Category.findAll({ order: [["name", "ASC"]] }),
    Supplier.findAll({ where: { isActive: true }, order: [["name", "ASC"]] })
  ]);
  return {
    supplyError,
    categories: categories.map((c) => ({
      id: c.id, name: c.name, selected: c.id === categoryId
    })),
    suppliers: suppliers.map((s) => ({
      id: s.id, name: s.name, selected: s.id === supplierId
    }))
  };
};

export const newProductPage = async (req, res) => {
  const options = await formOptions(null, null);
  res.render("products/form", {
    title: "New Product",
    action: "/products",
    product: { isActive: true, unit: "pcs", minStockLevel: 10, maxStockLevel: 1000 },
    ...options
  });
};

export const editProductPage = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.redirect("/products");
  const options = await formOptions(product.categoryId, product.supplierId);
  res.render("products/form", {
    title: "Edit Product",
    action: `/products/${product.id}`,
    product: product.get({ plain: true }),
    ...options
  });
};

export const createProduct = async (req, res) => {
  const fields = productFields(req.body);
  const error = await validateProduct(fields, null);
  if (error) {
    req.flash("error_msg", error);
    return res.redirect("/products/new");
  }
  await Product.create(fields);
  req.flash("success_msg", "Product created.");
  res.redirect("/products");
};

export const updateProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.redirect("/products");
  const fields = productFields(req.body);
  const error = await validateProduct(fields, product.id);
  if (error) {
    req.flash("error_msg", error);
    return res.redirect(`/products/${product.id}/edit`);
  }
  await product.update(fields);
  req.flash("success_msg", "Product updated.");
  res.redirect(`/products/${product.id}`);
};

export const deleteProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.redirect("/products");
  await product.destroy();
  req.flash("success_msg", "Product archived. Its history is preserved.");
  res.redirect("/products");
};

export const restoreProduct = async (req, res) => {
  const product = await Product.findByPk(req.params.id, { paranoid: false });
  if (!product || !product.deletedAt) return res.redirect("/products?view=archived");
  await product.restore();
  req.flash("success_msg", "Product restored.");
  res.redirect("/products?view=archived");
};

export const adjustStock = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.redirect("/products");

  const { type, quantity, reason, notes } = req.body;
  const qty = parseInt(quantity);
  if (!["in", "out", "adjustment", "return"].includes(type)) {
    req.flash("error_msg", "Invalid adjustment type.");
    return res.redirect(`/products/${product.id}`);
  }
  if (!Number.isInteger(qty) || qty < 1) {
    req.flash("error_msg", "Quantity must be a whole number of at least 1.");
    return res.redirect(`/products/${product.id}`);
  }
  if (type === "out" && qty > product.quantity) {
    req.flash("error_msg", `Cannot remove ${qty}; only ${product.quantity} in stock.`);
    return res.redirect(`/products/${product.id}`);
  }

  try {
    await applyStockAdjustment({
      productId: product.id,
      type,
      quantity: qty,
      reason: reason || null,
      notes: notes || null,
      userId: req.session.userId
    });
    req.flash("success_msg", "Stock adjusted.");
  } catch (err) {
    req.flash("error_msg", "Stock adjustment failed. Please try again.");
  }
  res.redirect(`/products/${product.id}`);
};
