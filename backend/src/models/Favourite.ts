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
import { Product } from './Product';

export class Favourite extends Model<InferAttributes<Favourite>, InferCreationAttributes<Favourite>> {
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<User['id']>;
  declare productId: ForeignKey<Product['id']>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Favourite.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    productId: { type: DataTypes.UUID, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'favourites',
    modelName: 'Favourite',
    indexes: [{ unique: true, fields: ['user_id', 'product_id'] }],
  }
);
