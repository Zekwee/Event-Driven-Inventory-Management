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

// Shared display helpers: Handlebars cannot compare or format values,
// so controllers precompute badges, labels and pagination here.

export const statusBadge = (status) => {
  const colors = {
    draft: "bg-gray-200 text-gray-700",
    pending: "bg-yellow-100 text-yellow-800",
    approved: "bg-blue-100 text-blue-800",
    received: "bg-green-100 text-green-800",
    cancelled: "bg-red-100 text-red-800"
  };
  return colors[status] || "bg-gray-200 text-gray-700";
};

export const typeBadge = (type) => {
  const colors = {
    in: "bg-green-100 text-green-800",
    out: "bg-red-100 text-red-800",
    adjustment: "bg-blue-100 text-blue-800",
    return: "bg-purple-100 text-purple-800"
  };
  return colors[type] || "bg-gray-200 text-gray-700";
};

export const stockBadge = (product) => {
  if (product.quantity <= 0) return { text: "Out of Stock", class: "bg-red-100 text-red-800" };
  if (product.quantity <= product.minStockLevel)
    return { text: "Low Stock", class: "bg-yellow-100 text-yellow-800" };
  return { text: "In Stock", class: "bg-green-100 text-green-800" };
};

export const slugify = (text) =>
  String(text).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export const money = (value) => "$" + Number(value || 0).toLocaleString("en-US", {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-US", { dateStyle: "medium" }) : "-";

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "-";

export const paginate = (reqQuery, count, perPage = 15) => {
  const page = Math.max(1, parseInt(reqQuery.page) || 1);
  const totalPages = Math.max(1, Math.ceil(count / perPage));
  const current = Math.min(page, totalPages);
  return {
    limit: perPage,
    offset: (current - 1) * perPage,
    view: {
      current,
      totalPages,
      total: count,
      hasPrev: current > 1,
      hasNext: current < totalPages,
      prevPage: current - 1,
      nextPage: current + 1,
      pages: Array.from({ length: totalPages }, (_, i) => ({
        num: i + 1,
        isCurrent: i + 1 === current
      }))
    }
  };
};
