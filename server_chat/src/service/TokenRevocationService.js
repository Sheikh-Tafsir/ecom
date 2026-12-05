const CacheService = require('./CacheService');
const { logger } = require('../config/logger');

class TokenRevocationError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

/**
 * Verifies decoded access token claims are active and not revoked either
 * by individual JTI blacklist or by user-level revocation timestamp.
 * Fails closed (HTTP/status 503) if Redis cannot be reached.
 *
 * @param {object} decoded - Decoded JWT payload
 * @param {string} [contextLabel='HTTP'] - Context label for log messages
 * @throws {TokenRevocationError} 401 when inactive/revoked, 503 on Redis error
 */
const ensureTokenNotRevoked = async (decoded, contextLabel = 'HTTP') => {
    if (decoded?.status && String(decoded.status).toLowerCase() !== 'active') {
        logger.warn(`User account is inactive (${decoded.status}) for user ${decoded.sub || decoded.id} (${contextLabel})`);
        throw new TokenRevocationError(401, 'User account is inactive');
    }

    const prefix = process.env.REVOKED_TOKENS_PREFIX || '';
    const jti = decoded.jti;
    const userId = decoded.sub || decoded.id;

    try {
        const isJtiBlacklisted = await CacheService.getOrThrow(`${prefix}${jti}`);
        if (isJtiBlacklisted) {
            logger.warn(`Access token JTI: ${jti} is revoked/blacklisted (${contextLabel})`);
            throw new TokenRevocationError(401, 'Token revoked');
        }

        if (userId) {
            const revokedAtRaw = await CacheService.getOrThrow(`${prefix}user:${userId}`);
            if (revokedAtRaw !== null && revokedAtRaw !== undefined) {
                const revokedAtMilli = Number(String(revokedAtRaw).trim());
                if (!Number.isNaN(revokedAtMilli)) {
                    const issuedAtMilli = typeof decoded.iatMs === 'number'
                        ? decoded.iatMs
                        : (typeof decoded.iat === 'number' ? decoded.iat * 1000 : 0);
                    if (issuedAtMilli <= revokedAtMilli) {
                        logger.warn(`User session revoked for user ${userId} (${contextLabel})`);
                        throw new TokenRevocationError(401, 'Session revoked');
                    }
                }
            }
        }
    } catch (err) {
        if (err instanceof TokenRevocationError) {
            throw err;
        }
        logger.error(`Cache error verifying token revocation for JTI ${jti} (${contextLabel}):`, err.message);
        throw new TokenRevocationError(503, 'Service temporarily unavailable — unable to verify token status');
    }
};

module.exports = {
    ensureTokenNotRevoked,
    TokenRevocationError,
};
