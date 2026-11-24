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
import { sequelize, Supplier, Product, PurchaseOrder } from "../../models/index.js";
import { ok, fail, notFound, toPlain, toPlainList } from "./apiHelpers.js";
import { syncSupplySuppliers } from '../../services/supplySupplierMirror.js';

const listSuppliers = async (req, res) => {
  if (process.env.SUPPLY_API_BASE_URL) {
    try { await syncSupplySuppliers(); }
    catch { return fail(res, 'Supply suppliers are temporarily unavailable.', 503); }
  }
  const { search } = req.query;
  const where = {};
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { email: { [Op.like]: `%${search}%` } },
      { contactPerson: { [Op.like]: `%${search}%` } },
      { city: { [Op.like]: `%${search}%` } }
    ];
  }
  const suppliers = await Supplier.findAll({ where, order: [["name", "ASC"]] });

  const counts = await sequelize.query(
    `SELECT supplier_id AS id, COUNT(*) AS count
     FROM products WHERE deleted_at IS NULL AND supplier_id IS NOT NULL
     GROUP BY supplier_id`,
    { type: QueryTypes.SELECT }
  );
  const countMap = {};
  for (const row of counts) countMap[row.id] = Number(row.count);

  ok(res, toPlainList(suppliers).map((s) => ({
    ...s,
    products_count: countMap[s.id] || 0
  })));
};

const getSupplier = async (req, res) => {
  if (process.env.SUPPLY_API_BASE_URL && Number(req.params.id) < 0) {
    try { await syncSupplySuppliers(); }
    catch { return fail(res, 'Supply suppliers are temporarily unavailable.', 503); }
  }
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return notFound(res, "Supplier");
  const products = await Product.findAll({
    where: { supplierId: supplier.id },
    order: [["name", "ASC"]]
  });
  const orders = await PurchaseOrder.findAll({
    where: { supplierId: supplier.id },
    order: [["createdAt", "DESC"]],
    limit: 10
  });
  ok(res, {
    ...toPlain(supplier),
    products: toPlainList(products),
    recent_purchase_orders: toPlainList(orders)
  });
};

const validateSupplierInput = (body) => {
  const fields = {
    name: (body.name || "").toString().trim(),
    email: body.email || null,
    phone: body.phone || null,
    address: body.address || null,
    city: body.city || null,
    country: body.country || null,
    contactPerson: body.contact_person || null,
    isActive: body.is_active === undefined ? true : Boolean(body.is_active)
  };
  if (!fields.name) return { error: "name is required." };
  if (fields.email && !/^\S+@\S+\.\S+$/.test(fields.email))
    return { error: "email format is invalid." };
  return { fields };
};

const createSupplier = async (req, res) => {
  const { fields, error } = validateSupplierInput(req.body);
  if (error) return fail(res, error, 422);
  ok(res, toPlain(await Supplier.create(fields)), 201);
};

const updateSupplier = async (req, res) => {
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return notFound(res, "Supplier");
  if (supplier.id < 0) return fail(res, 'Supply manages this supplier.', 403);
  const { fields, error } = validateSupplierInput(req.body);
  if (error) return fail(res, error, 422);
  await supplier.update(fields);
  ok(res, toPlain(supplier));
};

const deleteSupplier = async (req, res) => {
  const supplier = await Supplier.findByPk(req.params.id);
  if (!supplier) return notFound(res, "Supplier");
  if (supplier.id < 0) return fail(res, 'Supply manages this supplier.', 403);
  const productCount = await Product.count({ where: { supplierId: supplier.id } });
  if (productCount > 0)
    return fail(res, "Cannot delete a supplier that still has products.", 422);
  await supplier.destroy();
  ok(res, { message: "Supplier deleted." });
};

export {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier
};
