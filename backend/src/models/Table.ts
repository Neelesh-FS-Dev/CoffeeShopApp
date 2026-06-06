import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
} from 'sequelize';
import { sequelize } from '../config/database';

export class Table extends Model<InferAttributes<Table>, InferCreationAttributes<Table>> {
  declare id: CreationOptional<string>;
  declare label: string; // e.g. "T1", "Patio-3"
  declare capacity: CreationOptional<number>;
  declare qrCode: CreationOptional<string>; // opaque token encoded in the QR image
  declare qrImageUrl: string | null; // cloudinary/data-url of generated QR
  declare isOccupied: CreationOptional<boolean>;
  declare isActive: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Table.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    label: { type: DataTypes.STRING, allowNull: false, unique: true },
    capacity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2 },
    qrCode: { type: DataTypes.STRING, allowNull: false, unique: true },
    qrImageUrl: { type: DataTypes.TEXT, allowNull: true },
    isOccupied: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'tables', modelName: 'Table' }
);
