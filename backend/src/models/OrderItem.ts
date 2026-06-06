import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
  ForeignKey,
} from 'sequelize';
import { sequelize } from '../config/database';
import { Order } from './Order';
import { Product } from './Product';
import { CustomizationSelection } from '../types';

export class OrderItem extends Model<InferAttributes<OrderItem>, InferCreationAttributes<OrderItem>> {
  declare id: CreationOptional<string>;
  declare orderId: ForeignKey<Order['id']>;
  declare productId: ForeignKey<Product['id']> | null; // null-able if product later deleted
  declare productName: string; // snapshot
  declare unitBasePrice: number; // snapshot of base price
  declare customizations: CreationOptional<CustomizationSelection[]>; // snapshot
  declare customizationTotal: CreationOptional<number>; // sum of price deltas
  declare quantity: number;
  declare lineTotal: number; // (unitBasePrice + customizationTotal) * quantity
  declare notes: string | null;
  declare isFreebie: CreationOptional<boolean>; // added by FREE_ITEM coupon
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

OrderItem.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    orderId: { type: DataTypes.UUID, allowNull: false },
    productId: { type: DataTypes.UUID, allowNull: true },
    productName: { type: DataTypes.STRING, allowNull: false },
    unitBasePrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false, get() { return n(this.getDataValue('unitBasePrice')); } },
    customizations: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    customizationTotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { return n(this.getDataValue('customizationTotal')); } },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    lineTotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false, get() { return n(this.getDataValue('lineTotal')); } },
    notes: { type: DataTypes.STRING, allowNull: true },
    isFreebie: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'order_items', modelName: 'OrderItem' }
);

function n(v: unknown): number {
  return v === null || v === undefined ? 0 : parseFloat(v as string);
}
