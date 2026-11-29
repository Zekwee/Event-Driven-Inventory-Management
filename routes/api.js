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

import express from "express";
import { forwardAsyncErrors } from '../middleware/asyncRouter.js';
import { requireApiKey, requireApiRole } from "../middleware/apiAuth.js";
import {
  listProducts,
  getProduct,
  lowStock,
  createProduct,
  updateProduct,
  deleteProduct,
  listArchivedProducts,
  restoreProduct,
  adjustStock
} from "../controllers/api/productApi.js";
import {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory
} from "../controllers/api/categoryApi.js";
import {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier
} from "../controllers/api/supplierApi.js";
import {
  listOrders,
  getOrder,
  createPo,
  updatePo,
  updatePoStatus,
  deletePo
} from "../controllers/api/purchaseOrderApi.js";
import {
  listMovements,
  movementsByProduct,
  stockSummary
} from "../controllers/api/stockMovementApi.js";
import inventoryRouter from "./inventoryApi.js";

const router = express.Router();

// Every /api/v1 call needs a valid module API key.
router.use(requireApiKey);

const canWrite = requireApiRole("admin", "manager");
const isAdmin = requireApiRole("admin");

router.get("/v1/health", (req, res) =>
  res.json({ data: { status: "ok", module: req.apiKey.moduleName, role: req.apiRole } }));

// Products
router.get("/v1/products", listProducts);
router.get("/v1/products/archived", canWrite, listArchivedProducts);
router.get("/v1/products/low-stock", lowStock);
router.get("/v1/products/:id", getProduct);
router.post("/v1/products", canWrite, createProduct);
router.put("/v1/products/:id", canWrite, updateProduct);
router.patch("/v1/products/:id", canWrite, updateProduct);
router.delete("/v1/products/:id", canWrite, deleteProduct);
router.post("/v1/products/:id/restore", canWrite, restoreProduct);
router.post("/v1/products/:id/adjust-stock", canWrite, adjustStock);

// Categories
router.get("/v1/categories", listCategories);
router.get("/v1/categories/:id", getCategory);
router.post("/v1/categories", canWrite, createCategory);
router.put("/v1/categories/:id", canWrite, updateCategory);
router.patch("/v1/categories/:id", canWrite, updateCategory);
router.delete("/v1/categories/:id", canWrite, deleteCategory);

// Suppliers
router.get("/v1/suppliers", listSuppliers);
router.get("/v1/suppliers/:id", getSupplier);
router.post("/v1/suppliers", canWrite, createSupplier);
router.put("/v1/suppliers/:id", canWrite, updateSupplier);
router.patch("/v1/suppliers/:id", canWrite, updateSupplier);
router.delete("/v1/suppliers/:id", canWrite, deleteSupplier);

// Purchase Orders — reads for all keys, create for all keys
// (staff can raise orders like the web UI), updates for admin/manager,
// deletes for admin only.
router.get("/v1/purchase-orders", listOrders);
router.get("/v1/purchase-orders/:id", getOrder);
router.post("/v1/purchase-orders", createPo);
router.put("/v1/purchase-orders/:id", canWrite, updatePo);
router.patch("/v1/purchase-orders/:id", canWrite, updatePo);
router.post("/v1/purchase-orders/:id/status", canWrite, updatePoStatus);
router.delete("/v1/purchase-orders/:id", isAdmin, deletePo);

// Stock Movements + summary
router.get("/v1/stock-movements", listMovements);
router.get("/v1/stock-movements/product/:productId", movementsByProduct);
router.get("/v1/stock-summary", stockSummary);

// Inventory integration contract for the other ERP modules.
router.use("/inventory", inventoryRouter);

router.use((req, res) => res.status(404).json({ error: "API route not found." }));

export default forwardAsyncErrors(router);
