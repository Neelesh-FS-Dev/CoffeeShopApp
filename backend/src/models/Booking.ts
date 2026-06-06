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
import { Table } from './Table';
import { BookingStatus } from '../types';

export class Booking extends Model<InferAttributes<Booking>, InferCreationAttributes<Booking>> {
  declare id: CreationOptional<string>;
  declare customerId: ForeignKey<User['id']>;
  declare tableId: ForeignKey<Table['id']> | null;
  declare guestName: string | null;
  declare partySize: CreationOptional<number>;
  declare date: string; // YYYY-MM-DD
  declare slotStart: Date; // full timestamp of slot start
  declare slotEnd: Date;
  declare status: CreationOptional<BookingStatus>;
  declare notes: string | null;
  declare reminderSent: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Booking.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    customerId: { type: DataTypes.UUID, allowNull: false },
    tableId: { type: DataTypes.UUID, allowNull: true },
    guestName: { type: DataTypes.STRING, allowNull: true },
    partySize: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2 },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    slotStart: { type: DataTypes.DATE, allowNull: false },
    slotEnd: { type: DataTypes.DATE, allowNull: false },
    status: { type: DataTypes.ENUM(...Object.values(BookingStatus)), allowNull: false, defaultValue: BookingStatus.PENDING },
    notes: { type: DataTypes.STRING, allowNull: true },
    reminderSent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'bookings', modelName: 'Booking' }
);
