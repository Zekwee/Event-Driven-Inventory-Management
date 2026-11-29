import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { sequelize, Category, Product, StockMovement } from '../models/index.js';

// Demo catalog only. No users or suppliers are created, and existing SKUs are never changed.
export const demoProducts = [
  { category: 'Concrete & Masonry', name: 'Portland Cement 40kg', sku: 'DEMO-CEM-40', unit: 'bags', price: 8.50, cost: 6.25, stock: 75, min: 20 },
  { category: 'Concrete & Masonry', name: 'Hollow Block 4 inch', sku: 'DEMO-CHB-04', unit: 'pcs', price: 0.85, cost: 0.55, stock: 500, min: 100 },
  { category: 'Concrete & Masonry', name: 'Washed Sand', sku: 'DEMO-SAND-01', unit: 'm3', price: 32.00, cost: 24.00, stock: 12, min: 4 },
  { category: 'Steel & Metals', name: 'Rebar 10mm x 6m', sku: 'DEMO-RBR-10', unit: 'pcs', price: 5.50, cost: 4.10, stock: 120, min: 30 },
  { category: 'Steel & Metals', name: 'Rebar 12mm x 6m', sku: 'DEMO-RBR-12', unit: 'pcs', price: 7.90, cost: 5.95, stock: 80, min: 25 },
  { category: 'Steel & Metals', name: 'Tie Wire 1kg', sku: 'DEMO-TIE-01', unit: 'rolls', price: 3.25, cost: 2.20, stock: 45, min: 10 },
  { category: 'Lumber & Boards', name: 'Plywood 1/2 inch 4x8', sku: 'DEMO-PLY-12', unit: 'sheets', price: 24.00, cost: 18.50, stock: 32, min: 10 },
  { category: 'Lumber & Boards', name: '2x4 Lumber 8ft', sku: 'DEMO-LUM-24', unit: 'pcs', price: 7.50, cost: 5.50, stock: 60, min: 15 },
  { category: 'Electrical', name: 'THHN Wire 2.0mm 100m', sku: 'DEMO-WIR-20', unit: 'rolls', price: 46.00, cost: 36.00, stock: 18, min: 5 },
  { category: 'Electrical', name: 'PVC Conduit 20mm 3m', sku: 'DEMO-CON-20', unit: 'pcs', price: 2.40, cost: 1.70, stock: 90, min: 20 },
  { category: 'Plumbing', name: 'PVC Pipe 1/2 inch 3m', sku: 'DEMO-PIP-12', unit: 'pcs', price: 3.80, cost: 2.75, stock: 55, min: 15 },
  { category: 'Safety & Tools', name: 'Safety Helmet', sku: 'DEMO-HELM-01', unit: 'pcs', price: 11.00, cost: 7.50, stock: 25, min: 8 }
];

export async function seedDemoProducts({ apply = false } = {}) {
  await sequelize.authenticate();
  const existing = await Product.findAll({
    where: { sku: demoProducts.map(product => product.sku) },
    paranoid: false,
    attributes: ['sku']
  });
  const existingSkus = new Set(existing.map(product => product.sku));
  const pending = demoProducts.filter(product => !existingSkus.has(product.sku));
  if (!apply) {
    console.log(`Preview: ${pending.length} products to add; ${existing.length} existing or archived SKUs to skip.`);
    console.log('Run npm run seed:demo-products -- --apply after a database backup.');
    return { added: 0, skipped: existing.length };
  }

  await sequelize.transaction(async transaction => {
    const categories = new Map();
    for (const item of pending) {
      if (!categories.has(item.category)) {
        const slug = `demo-${item.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        const [category] = await Category.findOrCreate({
          where: { slug },
          defaults: { name: item.category, slug, isActive: true },
          transaction
        });
        categories.set(item.category, category.id);
      }
      const product = await Product.create({
        name: item.name,
        sku: item.sku,
        categoryId: categories.get(item.category),
        supplierId: null,
        unitPrice: item.price,
        costPrice: item.cost,
        quantity: item.stock,
        minStockLevel: item.min,
        maxStockLevel: Math.max(1000, item.stock),
        unit: item.unit,
        location: 'Demo inventory',
        isActive: true
      }, { transaction });
      await StockMovement.create({
        productId: product.id,
        userId: null,
        type: 'in',
        quantity: item.stock,
        referenceType: 'manual',
        reason: 'Demo opening stock'
      }, { transaction });
    }
  });
  console.log(`Added ${pending.length} demo products with opening stock history; skipped ${existing.length} existing or archived SKUs.`);
  return { added: pending.length, skipped: existing.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await seedDemoProducts({ apply: process.argv.includes('--apply') });
  } catch (error) {
    console.error('Demo product seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}
