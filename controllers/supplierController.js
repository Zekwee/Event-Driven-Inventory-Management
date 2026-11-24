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

import { Op, QueryTypes } from "sequelize";
import { sequelize, Supplier, Product, PurchaseOrder, Category } from "../models/index.js";
import { paginate, money, formatDate, statusBadge } from "./helpers.js";
import { fetchSupplySuppliers } from '../services/supplyClient.js';

async function supplySupplierPage(req, res, detail = false) {
  res.set('Cache-Control', 'no-store');
  const search = String(req.query.search || '').trim();
  try {
    const payload = await fetchSupplySuppliers();
    const suppliers = payload.data.map(row => ({
      id: row.id, name: row.name, code: row.code, contactPerson: row.contactPerson,
      email: row.contactEmail, phone: row.contactPhone, paymentTerms: row.paymentTerms,
      accreditationStatus: row.accreditationStatus, status: row.active ? 'Active' : 'Inactive',
      locations: Array.isArray(row.locations) ? row.locations : []
    })).filter(row => detail ? String(row.id) === req.params.id
      : [row.name, row.code, row.email, row.contactPerson, ...row.locations.map(l => l.city)]
        .some(value => String(value || '').toLowerCase().includes(search.toLowerCase())));
    const pager = paginate(req.query, suppliers.length);
    res.status(detail && !suppliers.length ? 404 : 200).render('suppliers/supply', {
      title: 'Supply Suppliers', search, suppliers: suppliers.slice(pager.offset, pager.offset + pager.limit),
      pagination: detail ? null : pager.view,
      filterQs: `&source=supply&search=${encodeURIComponent(search)}`,
      exportedAt: payload.exportedAt, missing: detail && !suppliers.length
    });
  } catch (error) {
    res.status(503).render('suppliers/supply', { title: 'Supply Suppliers', search, integrationError: error.message });
  }
}

export const supplierList = async (req, res) => {
  if (req.query.source !== 'local' && (process.env.SUPPLY_API_BASE_URL || req.query.source === 'supply')) return supplySupplierPage(req, res);
  const search = (req.query.search || "").trim();
  const where = {};
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { email: { [Op.like]: `%${search}%` } },
      { contactPerson: { [Op.like]: `%${search}%` } },
      { city: { [Op.like]: `%${search}%` } }
    ];
  }

  const count = await Supplier.count({ where });
  const pager = paginate(req.query, count);
  const suppliers = await Supplier.findAll({
    where,
    order: [["name", "ASC"]],
    limit: pager.limit,
    offset: pager.offset
  });

  const counts = await sequelize.query(
    `SELECT supplier_id AS id, COUNT(*) AS count
     FROM products WHERE deleted_at IS NULL AND supplier_id IS NOT NULL
     GROUP BY supplier_id`,
    { type: QueryTypes.SELECT }
  );
  const countMap = {};
  for (const row of counts) countMap[row.id] = Number(row.count);

  res.render("suppliers/index", {
    title: "Suppliers",
    search,
    suppliers: suppliers.map((s) => ({
      id: s.id,
      isSupply: s.id < 0,
      name: s.name,
      email: s.email || "-",
      phone: s.phone || "-",
      contactPerson: s.contactPerson || "-",
      city: s.city || "-",
      country: s.country || "-",
      productsCount: countMap[s.id] || 0,
      isActive: s.isActive,
      statusText: s.isActive ? "Active" : "Inactive"
    })),
    pagination: pager.view,
    filterQs: search ? `&search=${encodeURIComponent(search)}` : ""
  });
};

export const supplierShow = async (req, res) => {
  if (req.query.source === 'supply') return supplySupplierPage(req, res, true);
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return res.redirect("/suppliers");
  if (supplier.id < 0) return res.redirect(`/suppliers/${-supplier.id}?source=supply`);

  const products = await Product.findAll({
    where: { supplierId: supplier.id },
    include: [Category],
    order: [["name", "ASC"]],
    limit: 10
  });
  const productsCount = await Product.count({ where: { supplierId: supplier.id } });

  const recentOrders = await PurchaseOrder.findAll({
    where: { supplierId: supplier.id },
    order: [["createdAt", "DESC"]],
    limit: 5
  });

  res.render("suppliers/show", {
    title: supplier.name,
    supplier: supplier.get({ plain: true }),
    productsCount,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      categoryName: p.Category ? p.Category.name : "-",
      quantity: p.quantity,
      unit: p.unit,
      unitPriceText: money(p.unitPrice)
    })),
    orders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      statusBadge: statusBadge(o.status),
      totalText: money(o.total),
      dateText: formatDate(o.createdAt)
    }))
  });
};

export const newSupplierPage = (req, res) => {
  res.render("suppliers/form", {
    title: "New Supplier",
    action: "/suppliers",
    supplier: { isActive: true }
  });
};

export const editSupplierPage = async (req, res) => {
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return res.redirect("/suppliers");
  if (supplier.id < 0) return res.redirect(`/suppliers/${-supplier.id}?source=supply`);
  res.render("suppliers/form", {
    title: "Edit Supplier",
    action: `/suppliers/${supplier.id}`,
    supplier: supplier.get({ plain: true })
  });
};

const supplierFields = (body) => ({
  name: (body.name || "").trim(),
  email: body.email || null,
  phone: body.phone || null,
  address: body.address || null,
  city: body.city || null,
  country: body.country || null,
  contactPerson: body.contact_person || null,
  isActive: body.is_active === "on" || body.is_active === "1" || body.is_active === true
});

export const createSupplier = async (req, res) => {
  const fields = supplierFields(req.body);
  if (!fields.name) {
    req.flash("error_msg", "Supplier name is required.");
    return res.redirect("/suppliers/new");
  }
  await Supplier.create(fields);
  req.flash("success_msg", "Supplier created.");
  res.redirect("/suppliers");
};

export const updateSupplier = async (req, res) => {
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return res.redirect("/suppliers");
  if (supplier.id < 0) return res.status(403).send('Supply manages this supplier.');
  const fields = supplierFields(req.body);
  if (!fields.name) {
    req.flash("error_msg", "Supplier name is required.");
    return res.redirect(`/suppliers/${supplier.id}/edit`);
  }
  await supplier.update(fields);
  req.flash("success_msg", "Supplier updated.");
  res.redirect("/suppliers");
};

export const deleteSupplier = async (req, res) => {
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return res.redirect("/suppliers");
  if (supplier.id < 0) return res.status(403).send('Supply manages this supplier.');
  const productCount = await Product.count({ where: { supplierId: supplier.id } });
  if (productCount > 0) {
    req.flash("error_msg", "Cannot delete a supplier that still has products.");
    return res.redirect("/suppliers");
  }
  await supplier.destroy();
  req.flash("success_msg", "Supplier deleted.");
  res.redirect("/suppliers");
};
