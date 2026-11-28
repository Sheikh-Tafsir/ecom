require("dotenv").config();
const { shutdownTracing } = require("./src/config/tracing");

const http = require('http');
const { logger, endStartupPhase } = require("./src/config/logger");
const { createApp } = require("./src/app");

const SocketHandler = require("./src/sockets/socketHandlers");
const RealtimeService = require("./src/service/RealtimeService");

const app = createApp();

const server = http.createServer(app);
const io = SocketHandler(server);
RealtimeService.init(io);
app.set('io', io);

const initDb = require("./src/config/initDb");

(async () => {
    try {
        await initDb();
    } catch (err) {
        logger.error("Failed to initialize database schema:", err.message);
        process.exit(1);
    }

    const port = process.env.CHAT_SERVER_PORT || process.env.PORT || 3001;
    server.listen(port, () => {
        logger.info(`Chat server is running on port ${port} (${process.env.CHAT_SERVICE_URL}).`);
        endStartupPhase();
    });
})();

// Graceful shutdown
const gracefulShutdown = (signal) => {
    logger.info(`${signal} received. Starting graceful shutdown...`);
    server.close(() => {
        logger.info('HTTP server closed.');
        const sequelize = require('./src/config/SequelizeConfig');
        const redis = require('./src/config/RedisConfig');
        Promise.all([
            sequelize.close().then(() => logger.info('Database connection closed.')),
            redis.quit().then(() => logger.info('Redis connection closed.')),
            shutdownTracing(),
        ]).then(() => {
            logger.info('Graceful shutdown complete.');
            process.exit(0);
        }).catch((err) => {
            logger.error('Error during shutdown:', err);
            process.exit(1);
        });
    });

    setTimeout(() => {
        logger.error('Forced shutdown after timeout.');
        process.exit(1);
    }, 15000);
};

process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection:', reason);
});

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));