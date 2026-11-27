const rateLimit = require('express-rate-limit');

const rateLimitMessage = {
    error: { global: 'Too many requests, please try again later.' }
};

/**
 * Create a per-IP limiter for unauthenticated/public endpoints.
 * Relies on Express `trust proxy` so `req.ip` reflects the client IP rather than the gateway.
 */
const createPublicIpLimiter = (overrides = {}) => rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: rateLimitMessage,
    ...overrides,
});

/**
 * Create a per-user limiter applied after `AuthenticationMiddleware` so authenticated users
 * behind a shared gateway or NAT IP do not consume each other's quota.
 */
const createUserApiLimiter = (overrides = {}) => rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : req.ip),
    message: rateLimitMessage,
    ...overrides,
});

const publicIpLimiter = createPublicIpLimiter();
const userApiLimiter = createUserApiLimiter();

module.exports = {
    createPublicIpLimiter,
    createUserApiLimiter,
    publicIpLimiter,
    userApiLimiter,
};
