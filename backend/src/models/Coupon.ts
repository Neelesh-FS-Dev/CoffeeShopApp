import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
} from 'sequelize';
import { sequelize } from '../config/database';
import { CouponType } from '../types';

export class Coupon extends Model<InferAttributes<Coupon>, InferCreationAttributes<Coupon>> {
  declare id: CreationOptional<string>;
  declare code: string; // e.g. FLAT50
  declare type: CouponType;
  declare description: string | null;
  declare value: CreationOptional<number>; // ₹ for flat, % for percent
  declare maxDiscount: number | null; // cap for percent coupons (e.g. SAVE10 max ₹100)
  declare minOrderValue: CreationOptional<number>; // e.g. FLAT50 needs ₹300+
  declare freeProductId: string | null; // for FREE_ITEM coupons
  declare loyaltyMultiplier: CreationOptional<number>; // for LOYALTY_MULTIPLIER (e.g. 2)
  declare usageLimit: number | null; // total redemptions allowed
  declare usedCount: CreationOptional<number>;
  declare perUserLimit: CreationOptional<number>;
  declare expiresAt: Date | null;
  declare isActive: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Coupon.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    code: { type: DataTypes.STRING, allowNull: false, unique: true },
    type: { type: DataTypes.ENUM(...Object.values(CouponType)), allowNull: false },
    description: { type: DataTypes.STRING, allowNull: true },
    value: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() {
      const v = this.getDataValue('value');
      return v === null ? 0 : parseFloat(v as unknown as string);
    } },
    maxDiscount: { type: DataTypes.DECIMAL(10, 2), allowNull: true, get() {
      const v = this.getDataValue('maxDiscount');
      return v === null ? null : parseFloat(v as unknown as string);
    } },
    minOrderValue: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() {
      const v = this.getDataValue('minOrderValue');
      return v === null ? 0 : parseFloat(v as unknown as string);
    } },
    freeProductId: { type: DataTypes.UUID, allowNull: true },
    loyaltyMultiplier: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 1 },
    usageLimit: { type: DataTypes.INTEGER, allowNull: true },
    usedCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    perUserLimit: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    expiresAt: { type: DataTypes.DATE, allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'coupons', modelName: 'Coupon' }
);
