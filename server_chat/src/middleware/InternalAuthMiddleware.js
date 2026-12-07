const crypto = require('crypto');
const RuntimeError = require('../common/RuntimeError');
const { FORBIDDEN_ACCESS } = require('../utils/Messages');
const { logger } = require('../config/logger');

const safeKeyEquals = (providedKey, expectedKey) => {
    const providedDigest = crypto.createHash('sha256').update(String(providedKey), 'utf8').digest();
    const expectedDigest = crypto.createHash('sha256').update(String(expectedKey), 'utf8').digest();
    return crypto.timingSafeEqual(providedDigest, expectedDigest);
};

const InternalAuthMiddleware = (req, res, next) => {
    const expectedKey = process.env.INTERNAL_SERVICE_KEY;
    const providedKey = req.header('X-Internal-Service-Key');

    if (!expectedKey || !providedKey || !safeKeyEquals(providedKey, expectedKey)) {
        logger.warn('Unauthorized internal chat endpoint call: invalid or missing X-Internal-Service-Key');
        return next(new RuntimeError(403, FORBIDDEN_ACCESS));
    }

    next();
};

module.exports = InternalAuthMiddleware;
