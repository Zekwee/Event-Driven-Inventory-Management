
import 'dotenv/config';
if (process.env.NODE_ENV === 'production') throw new Error('Destructive migrate is forbidden in production. Use schema:setup.');
const { Sequelize } = await import('sequelize');
import { sequelize } from "./models/index.js";
import inquirer from "inquirer";

const rootSequelize = new Sequelize("mysql://root:@localhost:3306/");

const { createDb } = await inquirer.prompt([
  {
    type: "confirm",
    name: "createDb",
    message: "Database 'Rekta' may not exist. Create it?",
    default: true,
  },
]);

if (createDb) {
  await rootSequelize.query("CREATE DATABASE IF NOT EXISTS Rekta;");
  console.log("✅ Database created (if it did not exist)");
}

try {
  await sequelize.authenticate();
  console.log("✅ Connected to MySQL database!");
  await sequelize.sync({ force: true });
  console.log("✅ Tables created for all models!");

  const { seed } = await inquirer.prompt([
    {
      type: "confirm",
      name: "seed",
      message: "Seed demo data (users, categories, suppliers, products, orders, movements)?",
      default: true,
    },
  ]);
  if (seed) {
    const { runSeed } = await import("./seed.js");
    await runSeed();
  }
} catch (err) {
  console.error("❌ Migration failed:", err);
} finally {
  process.exit();
}
