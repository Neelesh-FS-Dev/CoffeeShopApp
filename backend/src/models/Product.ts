import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
  ForeignKey,
} from 'sequelize';
import { sequelize } from '../config/database';
import { Category } from './Category';

export class Product extends Model<InferAttributes<Product>, InferCreationAttributes<Product>> {
  declare id: CreationOptional<string>;
  declare categoryId: ForeignKey<Category['id']>;
  declare name: string;
  declare description: string | null;
  declare imageUrl: string | null;
  declare basePrice: number; // in rupees
  declare preparationTime: CreationOptional<number>; // minutes - feeds queue ETA
  declare isAvailable: CreationOptional<boolean>;
  declare isFeatured: CreationOptional<boolean>;
  declare tags: CreationOptional<string[]>; // e.g. ["veg", "bestseller"]
  declare ratingAvg: CreationOptional<number>;
  declare ratingCount: CreationOptional<number>;
  declare soldCount: CreationOptional<number>; // denormalised for top-products analytics
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Product.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    categoryId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    imageUrl: { type: DataTypes.STRING, allowNull: true },
    basePrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false, get() {
      const v = this.getDataValue('basePrice');
      return v === null ? 0 : parseFloat(v as unknown as string);
    } },
    preparationTime: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5 },
    isAvailable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    isFeatured: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    tags: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: false, defaultValue: [] },
    ratingAvg: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    ratingCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    soldCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'products', modelName: 'Product' }
);
