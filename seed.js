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

import bcrypt from "bcrypt";
import { pathToFileURL } from "url";
import {
  sequelize,
  User,
  Category,
  Supplier,
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  StockMovement
} from "./models/index.js";
import { slugify } from "./controllers/helpers.js";

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
const daysAhead = (d) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");

export const runSeed = async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seeding is forbidden in production.');
  const userCount = await User.count();
  if (userCount > 0) {
    console.log("⚠️  Tables are not empty — skipping seed.");
    return;
  }

  const hashed = await bcrypt.hash("password", 10);
  const admin = await User.create({ name: "Admin User", email: "admin@inventory.local", password: hashed, role: "admin", isActive: true });
  const manager = await User.create({ name: "Manager User", email: "manager@inventory.local", password: hashed, role: "manager", isActive: true });
  const staff = await User.create({ name: "Staff User", email: "staff@inventory.local", password: hashed, role: "staff", isActive: true });
  const users = [admin, manager, staff];

  const categoryNames = {
    "Electronics": "Computers, phones, and electronic components",
    "Furniture": "Office and warehouse furniture",
    "Office Supplies": "Paper, pens, and general office items",
    "Clothing": "Workwear and uniforms",
    "Food & Beverages": "Snacks, drinks, and pantry supplies",
    "Tools": "Hand tools, power tools, and equipment",
    "Packaging": "Boxes, tape, and packaging materials",
    "Cleaning Supplies": "Cleaning products and janitorial items"
  };
  const categories = {};
  for (const [name, description] of Object.entries(categoryNames)) {
    categories[name] = await Category.create({
      name, description, slug: slugify(name), isActive: true
    });
  }

  const suppliersData = [
    { name: "TechWorld Distributors", email: "orders@techworld.com", phone: "+1-555-0101", address: "123 Tech Park Drive", city: "San Jose", country: "USA", contactPerson: "John Mitchell" },
    { name: "Global Office Solutions", email: "sales@globaloffice.com", phone: "+1-555-0202", address: "456 Commerce Blvd", city: "Chicago", country: "USA", contactPerson: "Sarah Williams" },
    { name: "ProPack Industries", email: "info@propack.com", phone: "+1-555-0303", address: "789 Industrial Ave", city: "Dallas", country: "USA", contactPerson: "Mike Johnson" },
    { name: "CleanPro Supplies", email: "support@cleanpro.com", phone: "+1-555-0404", address: "321 Sanitary Lane", city: "Miami", country: "USA", contactPerson: "Lisa Brown" },
    { name: "FurnishRight Co.", email: "orders@furnishright.com", phone: "+1-555-0505", address: "654 Furniture Row", city: "Atlanta", country: "USA", contactPerson: "David Chen" },
    { name: "MegaTool Enterprises", email: "wholesale@megatool.com", phone: "+1-555-0606", address: "987 Hardware Blvd", city: "Detroit", country: "USA", contactPerson: "Rachel Torres" }
  ];
  const suppliers = [];
  for (const data of suppliersData) {
    suppliers.push(await Supplier.create({ ...data, isActive: true }));
  }

  const productsData = [
    ['Laptop Pro 15"', 'ELEC-LP15-001', 'Electronics', 0, 1299.99, 899.99, 25, 5, 'pcs', 'A1-01'],
    ['Wireless Mouse', 'ELEC-WM-002', 'Electronics', 0, 29.99, 12.50, 150, 20, 'pcs', 'A1-02'],
    ['USB-C Hub', 'ELEC-UCH-003', 'Electronics', 0, 49.99, 22.00, 80, 15, 'pcs', 'A1-03'],
    ['27" Monitor', 'ELEC-MON27-004', 'Electronics', 0, 399.99, 250.00, 3, 5, 'pcs', 'A1-04'],
    ['Standing Desk', 'FURN-SD-001', 'Furniture', 4, 599.99, 350.00, 12, 3, 'pcs', 'B1-01'],
    ['Ergonomic Chair', 'FURN-EC-002', 'Furniture', 4, 449.99, 280.00, 8, 3, 'pcs', 'B1-02'],
    ['Filing Cabinet', 'FURN-FC-003', 'Furniture', 4, 179.99, 95.00, 15, 5, 'pcs', 'B1-03'],
    ['A4 Copy Paper (Ream)', 'OFFC-CP-001', 'Office Supplies', 1, 8.99, 4.50, 500, 100, 'pcs', 'C1-01'],
    ['Ballpoint Pens (Box)', 'OFFC-BP-002', 'Office Supplies', 1, 12.99, 5.99, 200, 30, 'boxes', 'C1-02'],
    ['Sticky Notes Pack', 'OFFC-SN-003', 'Office Supplies', 1, 6.99, 2.80, 300, 50, 'pcs', 'C1-03'],
    ['Stapler Heavy Duty', 'OFFC-SH-004', 'Office Supplies', 1, 24.99, 11.00, 40, 10, 'pcs', 'C1-04'],
    ['Safety Vest', 'CLTH-SV-001', 'Clothing', 2, 15.99, 7.50, 100, 20, 'pcs', 'D1-01'],
    ['Work Gloves (Pair)', 'CLTH-WG-002', 'Clothing', 2, 9.99, 4.20, 2, 30, 'pcs', 'D1-02'],
    ['Steel Toe Boots', 'CLTH-STB-003', 'Clothing', 2, 89.99, 52.00, 25, 10, 'pcs', 'D1-03'],
    ['Bottled Water (Case)', 'FOOD-BW-001', 'Food & Beverages', 1, 12.99, 6.00, 50, 15, 'boxes', 'E1-01'],
    ['Coffee Beans 1kg', 'FOOD-CB-002', 'Food & Beverages', 1, 18.99, 10.50, 30, 8, 'kg', 'E1-02'],
    ['Snack Box Assorted', 'FOOD-SB-003', 'Food & Beverages', 1, 24.99, 14.00, 20, 5, 'boxes', 'E1-03'],
    ['Power Drill', 'TOOL-PD-001', 'Tools', 5, 129.99, 72.00, 10, 3, 'pcs', 'F1-01'],
    ['Screwdriver Set', 'TOOL-SS-002', 'Tools', 5, 34.99, 16.50, 35, 10, 'pcs', 'F1-02'],
    ['Measuring Tape', 'TOOL-MT-003', 'Tools', 5, 14.99, 5.80, 50, 15, 'pcs', 'F1-03'],
    ['Socket Wrench Set', 'TOOL-SW-004', 'Tools', 5, 79.99, 42.00, 0, 5, 'pcs', 'F1-04'],
    ['Cardboard Boxes (Large)', 'PACK-CBL-001', 'Packaging', 2, 2.99, 1.20, 500, 100, 'pcs', 'G1-01'],
    ['Packing Tape Roll', 'PACK-PT-002', 'Packaging', 2, 4.99, 1.80, 200, 40, 'pcs', 'G1-02'],
    ['Bubble Wrap (30m)', 'PACK-BW-003', 'Packaging', 2, 19.99, 8.50, 40, 10, 'pcs', 'G1-03'],
    ['Shipping Labels (Roll)', 'PACK-SL-004', 'Packaging', 2, 14.99, 6.00, 60, 15, 'pcs', 'G1-04'],
    ['All-Purpose Cleaner', 'CLEN-APC-001', 'Cleaning Supplies', 3, 7.99, 3.20, 80, 20, 'liters', 'H1-01'],
    ['Disinfectant Spray', 'CLEN-DS-002', 'Cleaning Supplies', 3, 9.99, 4.50, 60, 15, 'pcs', 'H1-02'],
    ['Paper Towels (Pack)', 'CLEN-PTW-003', 'Cleaning Supplies', 3, 16.99, 8.00, 0, 20, 'pcs', 'H1-03'],
    ['Trash Bags (50pk)', 'CLEN-TB-004', 'Cleaning Supplies', 3, 12.99, 5.50, 45, 10, 'boxes', 'H1-04'],
    ['Keyboard Wireless', 'ELEC-KW-005', 'Electronics', 0, 59.99, 28.00, 45, 10, 'pcs', 'A1-05']
  ];
  const products = [];
  for (const [name, sku, cat, supIdx, unitPrice, costPrice, qty, minStock, unit, location] of productsData) {
    products.push(await Product.create({
      name,
      sku,
      categoryId: categories[cat].id,
      supplierId: suppliers[supIdx].id,
      unitPrice,
      costPrice,
      quantity: qty,
      minStockLevel: minStock,
      maxStockLevel: 1000,
      unit,
      location,
      barcode: sku.replace(/-/g, "").toUpperCase(),
      isActive: true
    }));
  }

  const poData = [
    { supplier: 0, user: admin, status: "received", products: [0, 1, 2] },
    { supplier: 1, user: manager, status: "approved", products: [7, 8, 9] },
    { supplier: 4, user: admin, status: "pending", products: [4, 5] },
    { supplier: 3, user: manager, status: "draft", products: [25, 26, 27] },
    { supplier: 5, user: staff, status: "cancelled", products: [17, 18] }
  ];
  for (const [index, po] of poData.entries()) {
    let subtotal = 0;
    const items = [];
    for (const pIdx of po.products) {
      const product = products[pIdx];
      const qty = rand(5, 50);
      const price = Number(product.costPrice);
      const total = qty * price;
      subtotal += total;
      items.push({
        productId: product.id,
        quantity: qty,
        unitPrice: price,
        total,
        receivedQuantity: po.status === "received" ? qty : 0
      });
    }
    const tax = Math.round(subtotal * 0.10 * 100) / 100;
    const order = await PurchaseOrder.create({
      orderNumber: `PO-${ymd(daysAgo(index * 3))}-${String(index + 1).padStart(4, "0")}`,
      supplierId: suppliers[po.supplier].id,
      userId: po.user.id,
      status: po.status,
      subtotal,
      tax,
      total: Math.round((subtotal + tax) * 100) / 100,
      notes: `Seed purchase order #${index + 1}`,
      expectedDate: daysAhead(rand(7, 30)).toISOString().slice(0, 10),
      receivedDate: po.status === "received" ? daysAgo(1).toISOString().slice(0, 10) : null
    });
    await PurchaseOrderItem.bulkCreate(
      items.map((i) => ({ ...i, purchaseOrderId: order.id }))
    );
  }

  const movementTypes = ["in", "out", "adjustment", "return"];
  const reasons = {
    in: ["Purchase order received", "Return from customer", "Inventory correction", "New stock delivery"],
    out: ["Sold to customer", "Damaged goods", "Shipped to branch", "Sample given"],
    adjustment: ["Inventory audit", "Count correction", "System reconciliation", "Cycle count"],
    return: ["Defective item returned", "Customer return", "Supplier return", "Wrong item received"]
  };
  const movements = [];
  for (let i = 0; i < 55; i++) {
    const type = pick(movementTypes);
    const product = pick(products);
    const user = pick(users);
    const qty = type === "out" ? -rand(1, 30) : rand(1, 30);
    movements.push({
      productId: product.id,
      userId: user.id,
      type,
      quantity: qty,
      referenceType: type === "in" ? "purchase_order" : "manual",
      referenceId: type === "in" ? rand(1, 5) : null,
      reason: pick(reasons[type]),
      notes: `Seeded movement #${i + 1}`,
      createdAt: new Date(daysAgo(rand(0, 60)).getTime() - rand(0, 23) * 3600 * 1000),
      updatedAt: new Date()
    });
  }
  await StockMovement.bulkCreate(movements);

  console.log("✅ Seed complete:");
  console.log("   Users:    admin@inventory.local / manager@inventory.local / staff@inventory.local (password: 'password')");
  console.log(`   ${Object.keys(categories).length} categories, ${suppliers.length} suppliers, ${products.length} products, ${poData.length} purchase orders, 55 stock movements`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await sequelize.authenticate();
    await runSeed();
  } catch (err) {
    console.error("❌ Seed failed:", err);
  } finally {
    process.exit();
  }
}
