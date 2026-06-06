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
import { Order } from './Order';
import { LoyaltyTxnType } from '../types';

/* Append-only ledger of point movements. Current balance is denormalised on
 * User.loyaltyPoints but can always be re-derived by summing this ledger. */
export class LoyaltyTransaction extends Model<
  InferAttributes<LoyaltyTransaction>,
  InferCreationAttributes<LoyaltyTransaction>
> {
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<User['id']>;
  declare orderId: ForeignKey<Order['id']> | null;
  declare type: LoyaltyTxnType;
  declare points: number; // positive = credit, negative = debit
  declare balanceAfter: number;
  declare description: string | null;
  declare expiresAt: Date | null; // when earned points lapse (inactivity)
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

LoyaltyTransaction.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    orderId: { type: DataTypes.UUID, allowNull: true },
    type: { type: DataTypes.ENUM(...Object.values(LoyaltyTxnType)), allowNull: false },
    points: { type: DataTypes.INTEGER, allowNull: false },
    balanceAfter: { type: DataTypes.INTEGER, allowNull: false },
    description: { type: DataTypes.STRING, allowNull: true },
    expiresAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'loyalty_transactions', modelName: 'LoyaltyTransaction' }
);
