import { Sequelize } from 'sequelize';
import { config } from './index';
import { logger } from './logger';

export const sequelize = new Sequelize(config.databaseUrl, {
  dialect: 'postgres',
  logging: config.isProd ? false : (msg) => logger.debug(msg),
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
  define: {
    underscored: true,
    timestamps: true,
  },
  dialectOptions: config.isProd
    ? { ssl: { require: true, rejectUnauthorized: false } }
    : {},
});

export async function connectDatabase(): Promise<void> {
  await sequelize.authenticate();
  logger.info('PostgreSQL connection established');
}
