import {
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  DataTypes,
  ForeignKey,
} from 'sequelize';
import { sequelize } from '../config/database';
import { CustomizationGroup } from './CustomizationGroup';

/* An individual choice within a group, e.g. group "Size" -> options
 * "Small (+0)", "Medium (+30)", "Large (+50)". */
export class CustomizationOption extends Model<
  InferAttributes<CustomizationOption>,
  InferCreationAttributes<CustomizationOption>
> {
  declare id: CreationOptional<string>;
  declare groupId: ForeignKey<CustomizationGroup['id']>;
  declare name: string;
  declare priceDelta: CreationOptional<number>; // added to base price
  declare isAvailable: CreationOptional<boolean>;
  declare isDefault: CreationOptional<boolean>;
  declare sortOrder: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

CustomizationOption.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    groupId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    priceDelta: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      get() {
        const v = this.getDataValue('priceDelta');
        return v === null ? 0 : parseFloat(v as unknown as string);
      },
    },
    isAvailable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    isDefault: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'customization_options', modelName: 'CustomizationOption' }
);
