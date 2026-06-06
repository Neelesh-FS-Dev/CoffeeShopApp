import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
  ForeignKey,
} from 'sequelize';
import { sequelize } from '../config/database';
import { User } from './User';
import { Coupon } from './Coupon';
import { Order } from './Order';

/* Records each time a user redeems a coupon - used to enforce perUserLimit. */
export class CouponRedemption extends Model<
  InferAttributes<CouponRedemption>,
  InferCreationAttributes<CouponRedemption>
> {
  declare id: CreationOptional<string>;
  declare couponId: ForeignKey<Coupon['id']>;
  declare userId: ForeignKey<User['id']>;
  declare orderId: ForeignKey<Order['id']> | null;
  declare discountApplied: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

CouponRedemption.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    couponId: { type: DataTypes.UUID, allowNull: false },
    userId: { type: DataTypes.UUID, allowNull: false },
    orderId: { type: DataTypes.UUID, allowNull: true },
    discountApplied: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { const v = this.getDataValue('discountApplied'); return v === null ? 0 : parseFloat(v as unknown as string); } },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'coupon_redemptions', modelName: 'CouponRedemption' }
);
