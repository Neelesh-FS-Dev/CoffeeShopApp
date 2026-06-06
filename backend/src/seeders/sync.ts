import { sequelize } from '../config/database';
import { logger } from '../config/logger';
import '../models';

/* Force-syncs the schema (DROPS and recreates all tables). Dev convenience -
 * never run against production data. */
(async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
    logger.info('Schema recreated (force sync). Run `npm run seed` to add demo data.');
    process.exit(0);
  } catch (err) {
    logger.error('Sync failed', err);
    process.exit(1);
  }
})();
