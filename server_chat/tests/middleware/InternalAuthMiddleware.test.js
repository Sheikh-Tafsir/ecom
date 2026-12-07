const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const InternalAuthMiddleware = require('../../src/middleware/InternalAuthMiddleware');

describe('InternalAuthMiddleware Unit Tests', () => {
    let prevKey;

    beforeEach(() => {
        prevKey = process.env.INTERNAL_SERVICE_KEY;
        process.env.INTERNAL_SERVICE_KEY = 'expected-internal-service-key-secret';
    });

    afterEach(() => {
        if (prevKey === undefined) delete process.env.INTERNAL_SERVICE_KEY;
        else process.env.INTERNAL_SERVICE_KEY = prevKey;
    });

    const invoke = (headerValue) => new Promise((resolve) => {
        const req = {
            header: (name) => (name === 'X-Internal-Service-Key' ? headerValue : undefined),
        };
        InternalAuthMiddleware(req, {}, (err) => resolve(err || null));
    });

    it('allows requests with exact matching X-Internal-Service-Key', async () => {
        const err = await invoke('expected-internal-service-key-secret');
        assert.strictEqual(err, null);
    });

    it('rejects missing, same-length wrong, and different-length wrong keys with 403', async () => {
        for (const badKey of [undefined, '', 'x'.repeat('expected-internal-service-key-secret'.length), 'short', 'way-too-long-key-value-that-does-not-match']) {
            const err = await invoke(badKey);
            assert.ok(err, `Expected 403 error for key: ${String(badKey)}`);
            assert.strictEqual(err.status, 403);
        }
    });
});
