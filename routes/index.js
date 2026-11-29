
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
import { requireAuth, requireRole } from "../middleware/auth.js";
import { loginPage, registerPage, forgotPasswordPage, loginUser, registerUser, logoutUser } from "../controllers/authController.js";
import { dashboardPage } from "../controllers/dashboardController.js";
import { categoryList, newCategoryPage, editCategoryPage, createCategory, updateCategory, deleteCategory } from "../controllers/categoryController.js";
import { supplierList, supplierShow, newSupplierPage, editSupplierPage, createSupplier, updateSupplier, deleteSupplier } from "../controllers/supplierController.js";
import { productList, lowStockPage, productShow, newProductPage, editProductPage, createProduct, updateProduct, deleteProduct, restoreProduct, adjustStock } from "../controllers/productController.js";
import { poList, poShow, newPoPage, editPoPage, createPo, updatePo, deletePo, updatePoStatus } from "../controllers/purchaseOrderController.js";
import { movementList } from "../controllers/stockMovementController.js";
import { reportsPage } from "../controllers/reportController.js";
import { salesPage, newSalePage, createSale, saleShow } from '../controllers/salesController.js';
import { apiKeyList, createApiKey, revokeApiKey } from "../controllers/apiKeyController.js";
import { warehousePage, createWarehouse, stockLevelsPage } from "../controllers/inventoryController.js";

const router = express.Router();

// Async route handlers reject on error in Express 4; this forwards them to the
// error handler at the bottom instead of hanging the request.
const w = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const canWrite = [requireAuth, requireRole("admin", "manager")];

router.get("/", (req, res) => res.redirect("/dashboard"));

// Auth
router.get("/login", loginPage);
router.post("/login", w(loginUser));
router.get("/register", registerPage);
router.post("/register", w(registerUser));
router.get("/forgot-password", forgotPasswordPage);
router.get("/logout", logoutUser);

// Dashboard — every signed-in role can view
router.get("/dashboard", requireAuth, w(dashboardPage));
router.get('/sales', requireAuth, w(salesPage));
router.get('/sales/new', ...canWrite, w(newSalePage));
router.post('/sales', ...canWrite, w(createSale));
router.get('/sales/:id', requireAuth, w(saleShow));

// Categories — all can read, admin/manager can write
router.get("/categories", requireAuth, w(categoryList));
router.get("/categories/new", ...canWrite, w(newCategoryPage));
router.post("/categories", ...canWrite, w(createCategory));
router.get("/categories/:id/edit", ...canWrite, w(editCategoryPage));
router.post("/categories/:id", ...canWrite, w(updateCategory));
router.post("/categories/:id/delete", ...canWrite, w(deleteCategory));

// Suppliers — all can read, admin/manager can write
router.get("/suppliers", requireAuth, w(supplierList));
router.get("/suppliers/new", ...canWrite, w(newSupplierPage));
router.post("/suppliers", ...canWrite, w(createSupplier));
router.get("/suppliers/:id", requireAuth, w(supplierShow));
router.get("/suppliers/:id/edit", ...canWrite, w(editSupplierPage));
router.post("/suppliers/:id", ...canWrite, w(updateSupplier));
router.post("/suppliers/:id/delete", ...canWrite, w(deleteSupplier));

// Products — all can read, admin/manager can write and adjust stock
router.get("/products", requireAuth, w(productList));
router.get("/products/low-stock", requireAuth, w(lowStockPage));
router.get("/products/new", ...canWrite, w(newProductPage));
router.post("/products", ...canWrite, w(createProduct));
router.get("/products/:id", requireAuth, w(productShow));
router.get("/products/:id/edit", ...canWrite, w(editProductPage));
router.post("/products/:id", ...canWrite, w(updateProduct));
router.post("/products/:id/delete", ...canWrite, w(deleteProduct));
router.post("/products/:id/restore", ...canWrite, w(restoreProduct));
router.post("/products/:id/adjust-stock", ...canWrite, w(adjustStock));

// Purchase Orders — all can read/create, admin/manager edit + change status, admin deletes drafts
router.get("/purchase-orders", requireAuth, w(poList));
router.get("/purchase-orders/new", requireAuth, w(newPoPage));
router.post("/purchase-orders", requireAuth, w(createPo));
router.get("/purchase-orders/:id", requireAuth, w(poShow));
router.get("/purchase-orders/:id/edit", ...canWrite, w(editPoPage));
router.post("/purchase-orders/:id", ...canWrite, w(updatePo));
router.post("/purchase-orders/:id/status", ...canWrite, w(updatePoStatus));
router.post("/purchase-orders/:id/delete", requireAuth, requireRole("admin"), w(deletePo));

// Stock Movements — all can view
router.get("/stock-movements", requireAuth, w(movementList));
router.get("/warehouses", requireAuth, w(warehousePage));
router.post("/warehouses", ...canWrite, w(createWarehouse));
router.get("/stock-levels", requireAuth, w(stockLevelsPage));

// Reports — admin/manager only
router.get("/reports", ...canWrite, w(reportsPage));

// API Keys — admin only (issues tokens other ERP modules use on /api/v1)
router.get("/api-keys", requireAuth, requireRole("admin"), w(apiKeyList));
router.post("/api-keys", requireAuth, requireRole("admin"), w(createApiKey));
router.post("/api-keys/:id/revoke", requireAuth, requireRole("admin"), w(revokeApiKey));

router.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send("Something went wrong. Check the server console for details.");
});

export default router;
