import express from "express";
import { forwardAsyncErrors } from '../middleware/asyncRouter.js';
import { requireApiRole } from "../middleware/apiAuth.js";
import { stockLevels, lowStock, movements, warehouses, createWarehouse, receiveMovement, products } from "../controllers/api/inventoryApi.js";

const router = express.Router();
router.get("/stock-levels", stockLevels);
router.get("/low-stock", lowStock);
router.get("/movements", movements);
router.get("/warehouses", warehouses);
router.get("/products", products);
router.post("/warehouses", requireApiRole('admin', 'manager'), createWarehouse);
router.post("/movements", requireApiRole('admin', 'manager'), receiveMovement);
export default forwardAsyncErrors(router);
