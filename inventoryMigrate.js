import "dotenv/config";
import { ensureInventoryTables } from "./services/inventoryService.js";

try {
  await ensureInventoryTables();
  console.log("Inventory tables are ready (non-destructive sync).");
} catch (error) {
  console.error("Inventory table setup failed:", error.message);
  process.exitCode = 1;
}
