import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
  ForeignKey,
  NonAttribute,
} from 'sequelize';
import { sequelize } from '../config/database';
import { OrderStatus, OrderType, PaymentMethod, PaymentStatus } from '../types';
import { User } from './User';
import { Table } from './Table';
import { OrderItem } from './OrderItem';

export class Order extends Model<InferAttributes<Order>, InferCreationAttributes<Order>> {
  declare id: CreationOptional<string>;
  declare orderNumber: string; // human friendly e.g. "CS-1042"
  declare customerId: ForeignKey<User['id']>;
  declare staffId: ForeignKey<User['id']> | null; // who is handling it
  declare tableId: ForeignKey<Table['id']> | null;
  declare type: OrderType;
  declare status: CreationOptional<OrderStatus>;

  // Money breakdown (rupees)
  declare subtotal: number;
  declare discount: CreationOptional<number>;
  declare loyaltyRedeemed: CreationOptional<number>; // ₹ value redeemed via points
  declare loyaltyPointsUsed: CreationOptional<number>;
  declare tax: CreationOptional<number>;
  declare deliveryFee: CreationOptional<number>;
  declare total: number;

  declare couponCode: string | null;
  declare paymentMethod: PaymentMethod;
  declare paymentStatus: CreationOptional<PaymentStatus>;

  declare deliveryAddress: { line1: string; line2?: string; city: string; pincode: string } | null;
  declare notes: string | null;

  // Queue + scheduling
  declare queuePosition: CreationOptional<number | null>;
  declare estimatedReadyAt: Date | null;
  declare scheduledFor: Date | null; // order-ahead time
  declare prepMinutes: CreationOptional<number>; // sum of item prep times

  // Loyalty earned on completion
  declare pointsEarned: CreationOptional<number>;
  declare loyaltyMultiplier: CreationOptional<number>;

  declare acceptedAt: Date | null;
  declare readyAt: Date | null;
  declare completedAt: Date | null;
  declare cancelledAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare items?: NonAttribute<OrderItem[]>;
  declare customer?: NonAttribute<User>;
}

Order.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    orderNumber: { type: DataTypes.STRING, allowNull: false, unique: true },
    customerId: { type: DataTypes.UUID, allowNull: false },
    staffId: { type: DataTypes.UUID, allowNull: true },
    tableId: { type: DataTypes.UUID, allowNull: true },
    type: { type: DataTypes.ENUM(...Object.values(OrderType)), allowNull: false },
    status: { type: DataTypes.ENUM(...Object.values(OrderStatus)), allowNull: false, defaultValue: OrderStatus.PENDING },

    subtotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false, get() { return num(this.getDataValue('subtotal')); } },
    discount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { return num(this.getDataValue('discount')); } },
    loyaltyRedeemed: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { return num(this.getDataValue('loyaltyRedeemed')); } },
    loyaltyPointsUsed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    tax: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { return num(this.getDataValue('tax')); } },
    deliveryFee: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { return num(this.getDataValue('deliveryFee')); } },
    total: { type: DataTypes.DECIMAL(10, 2), allowNull: false, get() { return num(this.getDataValue('total')); } },

    couponCode: { type: DataTypes.STRING, allowNull: true },
    paymentMethod: { type: DataTypes.ENUM(...Object.values(PaymentMethod)), allowNull: false },
    paymentStatus: { type: DataTypes.ENUM(...Object.values(PaymentStatus)), allowNull: false, defaultValue: PaymentStatus.PENDING },

    deliveryAddress: { type: DataTypes.JSONB, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },

    queuePosition: { type: DataTypes.INTEGER, allowNull: true },
    estimatedReadyAt: { type: DataTypes.DATE, allowNull: true },
    scheduledFor: { type: DataTypes.DATE, allowNull: true },
    prepMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },

    pointsEarned: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    loyaltyMultiplier: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 1 },

    acceptedAt: { type: DataTypes.DATE, allowNull: true },
    readyAt: { type: DataTypes.DATE, allowNull: true },
    completedAt: { type: DataTypes.DATE, allowNull: true },
    cancelledAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'orders', modelName: 'Order' }
);

function num(v: unknown): number {
  return v === null || v === undefined ? 0 : parseFloat(v as string);
}
