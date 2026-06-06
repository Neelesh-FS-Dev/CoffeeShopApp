import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
  ForeignKey,
} from 'sequelize';
import { sequelize } from '../config/database';
import { Product } from './Product';

/* A group of customization options for a product, e.g. "Size", "Milk type",
 * "Syrup", "Sugar level", "Temperature". */
export class CustomizationGroup extends Model<
  InferAttributes<CustomizationGroup>,
  InferCreationAttributes<CustomizationGroup>
> {
  declare id: CreationOptional<string>;
  declare productId: ForeignKey<Product['id']>;
  declare name: string;
  declare required: CreationOptional<boolean>;
  declare multiSelect: CreationOptional<boolean>; // e.g. multiple syrups allowed
  declare sortOrder: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

CustomizationGroup.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    productId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    required: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    multiSelect: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'customization_groups', modelName: 'CustomizationGroup' }
);
