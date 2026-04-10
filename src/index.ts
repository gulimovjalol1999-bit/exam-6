import app from './app';
import { config } from './config/env';
import { connectDB } from './config/database';
import { logger } from './utils/logger';

const startServer = async (): Promise<void> => {
  await connectDB();

  const server = app.listen(config.port, () => {
    logger.info(`
╔════════════════════════════════════════════╗
║         E-Commerce API Server              ║
╠════════════════════════════════════════════╣
║  Environment : ${config.env.padEnd(27)}║
║  Port        : ${String(config.port).padEnd(27)}║
║  API Prefix  : ${config.apiPrefix.padEnd(27)}║
╚════════════════════════════════════════════╝
    `);
  });

  // ─── Graceful shutdown ───────────────────────────────────────────────────────
  const shutdown = (signal: string) => {
    logger.info(`${signal} received — shutting down gracefully...`);
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });

    // Force shutdown after 10s
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception:', err);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Rejection:', reason);
    process.exit(1);
  });
};

startServer();
