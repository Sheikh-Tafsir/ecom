const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');

const TrimInput = require('./middleware/TrimInput');
const { createPublicIpLimiter } = require('./middleware/RateLimitMiddleware');
const NotFoundHandler = require('./middleware/NotFoundHandler');
const ErrorHandler = require('./middleware/ErrorHandler');

const ChatController = require('./controller/ChatController');
const UploadController = require('./controller/UploadController');
const { specs, swaggerUi } = require('./config/swagger');

/**
 * Create and configure the Express application without starting DB init,
 * Socket.IO, or an HTTP listener so integration tests can mount it cleanly.
 */
function createApp() {
    const app = express();
    const publicIpLimiter = createPublicIpLimiter();

    // Trust private Docker/localhost reverse proxies (nginx -> gateway) so req.ip is client IP
    app.set('trust proxy', 'loopback, linklocal, uniquelocal');

    app.use(helmet());
    app.use(
        express.json({ limit: '1mb' }),
        cookieParser(),
        TrimInput
    );

    app.use('/api-docs', publicIpLimiter, swaggerUi.serve, swaggerUi.setup(specs));

    app.get(['/', '/health'], publicIpLimiter, async (req, res) => {
        const health = {
            status: 'UP',
            timestamp: new Date(),
            uptime: process.uptime(),
            dependencies: {},
        };

        try {
            const sequelize = require('./config/SequelizeConfig');
            await sequelize.authenticate();
            health.dependencies.database = 'UP';
        } catch {
            health.status = 'DEGRADED';
            health.dependencies.database = 'DOWN';
        }

        try {
            const redis = require('./config/RedisConfig');
            await redis.ping();
            health.dependencies.redis = 'UP';
        } catch {
            health.status = 'DEGRADED';
            health.dependencies.redis = 'DOWN';
        }

        const statusCode = health.status === 'UP' ? 200 : 503;
        res.status(statusCode).json(health);
    });

    app.get('/chats/v3/api-docs', publicIpLimiter, (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(specs);
    });

    app.use('/chats', ChatController);
    app.use('/uploads', UploadController);

    app.use(NotFoundHandler);
    app.use(ErrorHandler);

    return app;
}

module.exports = { createApp };
