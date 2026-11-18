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

import { QueryTypes } from "sequelize";
import { sequelize, Category, Product } from "../models/index.js";
import { slugify } from "./helpers.js";

// Build a parent-then-children ordered list so the table shows the hierarchy.
const orderedWithDepth = async () => {
  const categories = await Category.findAll({
    include: [{ model: Category, as: "parent" }],
    order: [["name", "ASC"]]
  });
  const counts = await sequelize.query(
    `SELECT category_id AS id, COUNT(*) AS count
     FROM products WHERE deleted_at IS NULL GROUP BY category_id`,
    { type: QueryTypes.SELECT }
  );
  const countMap = {};
  for (const row of counts) countMap[row.id] = Number(row.count);

  const parents = categories.filter((c) => !c.parentId);
  const children = categories.filter((c) => c.parentId);
  const rows = [];
  for (const p of parents) {
    rows.push({
      id: p.id, name: p.name, slug: p.slug, description: p.description || "",
      depth: 0, productsCount: countMap[p.id] || 0,
      isActive: p.isActive, statusText: p.isActive ? "Active" : "Inactive"
    });
    for (const c of children.filter((c) => c.parentId === p.id)) {
      rows.push({
        id: c.id, name: c.name, slug: c.slug, description: c.description || "",
        depth: 1, productsCount: countMap[c.id] || 0,
        isActive: c.isActive, statusText: c.isActive ? "Active" : "Inactive"
      });
    }
  }
  // Orphans (parent missing) still get listed at top level.
  for (const c of children.filter((c) => !parents.some((p) => p.id === c.parentId))) {
    rows.push({
      id: c.id, name: c.name, slug: c.slug, description: c.description || "",
      depth: 0, productsCount: countMap[c.id] || 0,
      isActive: c.isActive, statusText: c.isActive ? "Active" : "Inactive"
    });
  }
  return rows;
};

export const categoryList = async (req, res) => {
  const rows = await orderedWithDepth();
  res.render("categories/index", { title: "Categories", categories: rows });
};

export const newCategoryPage = async (req, res) => {
  const parents = await Category.findAll({
    where: { parentId: null },
    order: [["name", "ASC"]]
  });
  res.render("categories/form", {
    title: "New Category",
    action: "/categories",
    parents: parents.map((p) => ({ id: p.id, name: p.name, selected: false })),
    category: { isActive: true }
  });
};

export const editCategoryPage = async (req, res) => {
  const category = await Category.findByPk(req.params.id);
  if (!category) return res.redirect("/categories");
  const parents = await Category.findAll({
    where: { parentId: null },
    order: [["name", "ASC"]]
  });
  res.render("categories/form", {
    title: "Edit Category",
    action: `/categories/${category.id}`,
    parents: parents
      .filter((p) => p.id !== category.id)
      .map((p) => ({ id: p.id, name: p.name, selected: p.id === category.parentId })),
    category: category.get({ plain: true })
  });
};

export const createCategory = async (req, res) => {
  const { name, slug, description, parent_id, is_active } = req.body;
  if (!name || !name.trim()) {
    req.flash("error_msg", "Category name is required.");
    return res.redirect("/categories/new");
  }
  const finalSlug = slugify(slug || name);
  const existing = await Category.findOne({ where: { slug: finalSlug } });
  if (existing) {
    req.flash("error_msg", `Slug "${finalSlug}" is already taken.`);
    return res.redirect("/categories/new");
  }
  await Category.create({
    name: name.trim(),
    slug: finalSlug,
    description: description || null,
    parentId: parent_id || null,
    isActive: is_active === "on" || is_active === "1" || is_active === true
  });
  req.flash("success_msg", "Category created.");
  res.redirect("/categories");
};

export const updateCategory = async (req, res) => {
  const category = await Category.findByPk(req.params.id);
  if (!category) return res.redirect("/categories");
  const { name, slug, description, parent_id, is_active } = req.body;
  if (!name || !name.trim()) {
    req.flash("error_msg", "Category name is required.");
    return res.redirect(`/categories/${category.id}/edit`);
  }
  const finalSlug = slugify(slug || name);
  const duplicate = await Category.findOne({ where: { slug: finalSlug } });
  if (duplicate && duplicate.id !== category.id) {
    req.flash("error_msg", `Slug "${finalSlug}" is already taken.`);
    return res.redirect(`/categories/${category.id}/edit`);
  }
  const parentId = parent_id ? parseInt(parent_id) : null;
  await category.update({
    name: name.trim(),
    slug: finalSlug,
    description: description || null,
    parentId: parentId === category.id ? null : parentId,
    isActive: is_active === "on" || is_active === "1" || is_active === true
  });
  req.flash("success_msg", "Category updated.");
  res.redirect("/categories");
};

export const deleteCategory = async (req, res) => {
  const category = await Category.findByPk(req.params.id, {
    include: [{ model: Category, as: "children" }]
  });
  if (!category) return res.redirect("/categories");
  const productCount = await Product.count({ where: { categoryId: category.id } });
  if (productCount > 0) {
    req.flash("error_msg", "Cannot delete a category that still has products.");
    return res.redirect("/categories");
  }
  if (category.children && category.children.length > 0) {
    req.flash("error_msg", "Cannot delete a category that still has subcategories.");
    return res.redirect("/categories");
  }
  await category.destroy();
  req.flash("success_msg", "Category deleted.");
  res.redirect("/categories");
};
