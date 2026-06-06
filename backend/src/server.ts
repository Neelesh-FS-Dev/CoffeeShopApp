import http from 'http';
import { createApp } from './app';
import { config } from './config';
import { logger } from './config/logger';
import { connectDatabase, sequelize } from './config/database';
import { connectRedis } from './config/redis';
import { initSocket } from './sockets';
import { startCronJobs } from './cron';
import './models'; // ensure models + associations are registered

async function bootstrap(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);

  // Realtime layer.
  initSocket(server);

  // Infra connections.
  try {
    await connectDatabase();
    // In dev, sync the schema. In prod you'd run migrations instead.
    if (!config.isProd) {
      await sequelize.sync({ alter: true });
      logger.info('Database schema synced (dev)');
    }
  } catch (err) {
    logger.error('Database connection failed:', (err as Error).message);
    if (config.isProd) process.exit(1);
  }

  await connectRedis();

  // Scheduled jobs.
  startCronJobs();

  server.listen(config.port, () => {
    logger.info(`🚀 Coffee Shop API listening on http://localhost:${config.port} (${config.env})`);
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down...`);
    server.close(() => {
      sequelize.close().finally(() => process.exit(0));
    });
    // Force-exit if it hangs.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => logger.error('Unhandled rejection:', reason));
}

bootstrap().catch((err) => {
  logger.error('Fatal bootstrap error:', err);
  process.exit(1);
});
