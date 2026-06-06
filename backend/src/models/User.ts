import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
} from 'sequelize';
import bcrypt from 'bcryptjs';
import { sequelize } from '../config/database';
import { UserRole } from '../types';

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<string>;
  declare role: CreationOptional<UserRole>;
  declare name: string | null;
  declare phone: string | null; // customers log in by phone
  declare email: string | null; // staff/admin log in by email
  declare passwordHash: string | null; // staff/admin only
  declare avatarUrl: string | null;
  declare birthday: string | null; // ISO date (YYYY-MM-DD) for birthday bonus
  declare loyaltyPoints: CreationOptional<number>;
  declare lastActivityAt: CreationOptional<Date>;
  declare isActive: CreationOptional<boolean>;
  declare notificationsEnabled: CreationOptional<boolean>;
  declare addresses: CreationOptional<
    { id: string; label: string; line1: string; line2?: string; city: string; pincode: string; isDefault?: boolean }[]
  >;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  async setPassword(plain: string): Promise<void> {
    this.passwordHash = await bcrypt.hash(plain, 10);
  }

  async comparePassword(plain: string): Promise<boolean> {
    if (!this.passwordHash) return false;
    return bcrypt.compare(plain, this.passwordHash);
  }

  toSafeJSON() {
    const { passwordHash, ...rest } = this.get();
    return rest;
  }
}

User.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    role: { type: DataTypes.ENUM(...Object.values(UserRole)), allowNull: false, defaultValue: UserRole.CUSTOMER },
    name: { type: DataTypes.STRING, allowNull: true },
    phone: { type: DataTypes.STRING, allowNull: true, unique: true },
    email: { type: DataTypes.STRING, allowNull: true, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: true },
    avatarUrl: { type: DataTypes.STRING, allowNull: true },
    birthday: { type: DataTypes.DATEONLY, allowNull: true },
    loyaltyPoints: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lastActivityAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    notificationsEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    addresses: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'users', modelName: 'User' }
);
