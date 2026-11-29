import 'dotenv/config';
import { DataTypes } from 'sequelize';
import { sequelize } from '../models/index.js';

try {
  if (!process.argv.includes('--apply')) throw new Error('Pass --apply after taking a database backup.');
  const qi = sequelize.getQueryInterface();
  const tables = (await qi.showAllTables()).map(String).map(name => name.toLowerCase());
  if (!tables.includes('sales') || !tables.includes('sale_items')) throw new Error('Run the sales schema setup first; sales tables are missing.');
  const columns = await qi.describeTable('sales');
  for (const column of ['amount_tendered', 'change_amount']) {
    if (columns[column]) continue;
    await qi.addColumn('sales', column, { type: DataTypes.DECIMAL(12, 2), allowNull: true });
    console.log(`Added sales.${column}`);
  }
  console.log('POS payment columns ready; existing sales preserved.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await sequelize.close(); }
