import 'dotenv/config';
import { sequelize, Sale, SaleItem } from '../models/index.js';

try {
  if (!process.argv.includes('--apply')) throw new Error('Pass --apply after taking a database backup.');
  const tables = (await sequelize.getQueryInterface().showAllTables()).map(String).map(s => s.toLowerCase());
  const saleExists = tables.includes('sales');
  const itemExists = tables.includes('sale_items');
  if (saleExists || itemExists) {
    if (saleExists && itemExists) console.log('Sales tables already exist; no changes made.');
    else throw new Error('Partial sales schema found. Inspect it manually before retrying.');
  } else {
    await Sale.sync();
    await SaleItem.sync();
    console.log('Sales tables created; existing tables and rows untouched.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
