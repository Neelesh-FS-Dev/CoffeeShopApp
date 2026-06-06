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
import { PaymentMethod, PaymentStatus } from '../types';

export class Payment extends Model<InferAttributes<Payment>, InferCreationAttributes<Payment>> {
  declare id: CreationOptional<string>;
  declare orderId: ForeignKey<Order['id']>;
  declare method: PaymentMethod;
  declare status: CreationOptional<PaymentStatus>;
  declare amount: number;
  declare currency: CreationOptional<string>;

  // Razorpay references
  declare razorpayOrderId: string | null;
  declare razorpayPaymentId: string | null;
  declare razorpaySignature: string | null;
  declare refundId: string | null;
  declare refundedAmount: CreationOptional<number>;
  declare failureReason: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Payment.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    orderId: { type: DataTypes.UUID, allowNull: false },
    method: { type: DataTypes.ENUM(...Object.values(PaymentMethod)), allowNull: false },
    status: { type: DataTypes.ENUM(...Object.values(PaymentStatus)), allowNull: false, defaultValue: PaymentStatus.PENDING },
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, get() { const v = this.getDataValue('amount'); return v === null ? 0 : parseFloat(v as unknown as string); } },
    currency: { type: DataTypes.STRING, allowNull: false, defaultValue: 'INR' },
    razorpayOrderId: { type: DataTypes.STRING, allowNull: true },
    razorpayPaymentId: { type: DataTypes.STRING, allowNull: true },
    razorpaySignature: { type: DataTypes.STRING, allowNull: true },
    refundId: { type: DataTypes.STRING, allowNull: true },
    refundedAmount: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, get() { const v = this.getDataValue('refundedAmount'); return v === null ? 0 : parseFloat(v as unknown as string); } },
    failureReason: { type: DataTypes.STRING, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'payments', modelName: 'Payment' }
);
