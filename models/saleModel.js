import { DataTypes } from 'sequelize';
import { sequelize } from './db.js';
import { transactionIdAttribute } from './transactionReference.js';

export const Sale = sequelize.define('Sale', {
  transactionId: transactionIdAttribute('SAL'),
  userId: { type: DataTypes.INTEGER, allowNull: false },
  customerName: { type: DataTypes.STRING, allowNull: true },
  paymentMethod: { type: DataTypes.ENUM('cash', 'bank', 'other'), allowNull: false },
  gross: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  discount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  cost: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  amountTendered: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
  changeAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: true }
});

export const SaleItem = sequelize.define('SaleItem', {
  saleId: { type: DataTypes.INTEGER, allowNull: false },
  productId: { type: DataTypes.INTEGER, allowNull: false },
  sku: { type: DataTypes.STRING, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  unitCost: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  lineTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false }
});
