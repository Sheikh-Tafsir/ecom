const test = require('node:test');
const assert = require('node:assert');
const RedisConfig = require('../../src/config/RedisConfig');
const CacheService = require('../../src/service/CacheService');
const { ensureTokenNotRevoked, TokenRevocationError } = require('../../src/service/TokenRevocationService');

test('ensureTokenNotRevoked rejects inactive users with 401', async () => {
    await assert.rejects(
        () => ensureTokenNotRevoked({ jti: 'j1', sub: 'u1', status: 'Banned', iatMs: 2000 }),
        (err) => err instanceof TokenRevocationError && err.status === 401
    );
});

test('ensureTokenNotRevoked rejects revoked JTI with 401', async () => {
    const orig = CacheService.getOrThrow;
    const prevPrefix = process.env.REVOKED_TOKENS_PREFIX;
    process.env.REVOKED_TOKENS_PREFIX = 'v1:revoked:';
    CacheService.getOrThrow = async (key) => (key === 'v1:revoked:j-bad' ? 'true' : null);

    try {
        await assert.rejects(
            () => ensureTokenNotRevoked({ jti: 'j-bad', sub: 'u1', status: 'Active', iatMs: 2000 }),
            (err) => err instanceof TokenRevocationError && err.status === 401
        );
    } finally {
        CacheService.getOrThrow = orig;
        if (prevPrefix === undefined) delete process.env.REVOKED_TOKENS_PREFIX;
        else process.env.REVOKED_TOKENS_PREFIX = prevPrefix;
    }
});

test('ensureTokenNotRevoked rejects session issued before user revocation timestamp with 401', async () => {
    const orig = CacheService.getOrThrow;
    const prevPrefix = process.env.REVOKED_TOKENS_PREFIX;
    process.env.REVOKED_TOKENS_PREFIX = 'v1:revoked:';
    CacheService.getOrThrow = async (key) => (key === 'v1:revoked:user:u1' ? '5000' : null);

    try {
        await assert.rejects(
            () => ensureTokenNotRevoked({ jti: 'j-ok', sub: 'u1', status: 'Active', iatMs: 4000 }),
            (err) => err instanceof TokenRevocationError && err.status === 401
        );
        await assert.doesNotReject(
            () => ensureTokenNotRevoked({ jti: 'j-ok', sub: 'u1', status: 'Active', iatMs: 6000 })
        );
    } finally {
        CacheService.getOrThrow = orig;
        if (prevPrefix === undefined) delete process.env.REVOKED_TOKENS_PREFIX;
        else process.env.REVOKED_TOKENS_PREFIX = prevPrefix;
    }
});

test('ensureTokenNotRevoked fails closed with 503 on Redis error', async () => {
    const orig = CacheService.getOrThrow;
    CacheService.getOrThrow = async () => { throw new Error('Redis down'); };

    try {
        await assert.rejects(
            () => ensureTokenNotRevoked({ jti: 'j-ok', sub: 'u1', status: 'Active', iatMs: 6000 }),
            (err) => err instanceof TokenRevocationError && err.status === 503
        );
    } finally {
        CacheService.getOrThrow = orig;
    }
});

test.after(async () => {
    try {
        RedisConfig.disconnect();
    } catch (e) {
        // Ignore
    }
});
