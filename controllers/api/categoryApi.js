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

import { Category, Product } from "../../models/index.js";
import { slugify } from "../helpers.js";
import { ok, fail, notFound, toPlain, toPlainList, parseIntOrNull } from "./apiHelpers.js";

const listCategories = async (req, res) => {
  const categories = await Category.findAll({
    include: [
      { model: Category, as: "parent" },
      { model: Category, as: "children" }
    ],
    order: [["name", "ASC"]]
  });
  ok(res, toPlainList(categories));
};

const getCategory = async (req, res) => {
  const category = await Category.findByPk(req.params.id, {
    include: [
      { model: Category, as: "parent" },
      { model: Category, as: "children" }
    ]
  });
  if (!category) return notFound(res, "Category");
  const productCount = await Product.count({ where: { categoryId: category.id } });
  ok(res, { ...toPlain(category), products_count: productCount });
};

const validateCategoryInput = async (body, excludeId = null) => {
  const name = (body.name || "").toString().trim();
  if (!name) return { error: "name is required." };
  const slug = slugify(body.slug || name);
  const dup = await Category.findOne({ where: { slug } });
  if (dup && dup.id !== excludeId) return { error: `slug "${slug}" is already taken.` };
  const parentId = parseIntOrNull(body.parent_id);
  if (parentId) {
    const parent = await Category.findByPk(parentId);
    if (!parent) return { error: "parent_id does not exist." };
    if (parentId === excludeId) return { error: "A category cannot be its own parent." };
  }
  return {
    fields: {
      name,
      slug,
      description: body.description || null,
      parentId,
      isActive: body.is_active === undefined ? true : Boolean(body.is_active)
    }
  };
};

const createCategory = async (req, res) => {
  const { fields, error } = await validateCategoryInput(req.body);
  if (error) return fail(res, error, 422);
  ok(res, toPlain(await Category.create(fields)), 201);
};

const updateCategory = async (req, res) => {
  const category = await Category.findByPk(req.params.id);
  if (!category) return notFound(res, "Category");
  const { fields, error } = await validateCategoryInput(req.body, category.id);
  if (error) return fail(res, error, 422);
  await category.update(fields);
  ok(res, toPlain(category));
};

const deleteCategory = async (req, res) => {
  const category = await Category.findByPk(req.params.id, {
    include: [{ model: Category, as: "children" }]
  });
  if (!category) return notFound(res, "Category");
  const productCount = await Product.count({ where: { categoryId: category.id } });
  if (productCount > 0)
    return fail(res, "Cannot delete a category that still has products.", 422);
  if (category.children && category.children.length > 0)
    return fail(res, "Cannot delete a category that still has subcategories.", 422);
  await category.destroy();
  ok(res, { message: "Category deleted." });
};

export {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory
};
