const { describe, it, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const {
    createUserApiLimiter,
    publicIpLimiter,
    userApiLimiter,
} = require('../../src/middleware/RateLimitMiddleware');

describe('RateLimitMiddleware & Proxy IP Resolution (F-27)', () => {
    const servers = [];

    after(() => {
        for (const s of servers) {
            s.close();
        }
    });

    it('buckets authenticated users separately even through shared gateway proxy IP', async () => {
        const app = express();
        app.set('trust proxy', 'loopback, linklocal, uniquelocal');

        const perUserLimiter = createUserApiLimiter({ max: 2 });

        app.get(
            '/test',
            (req, _res, next) => {
                req.user = { id: req.headers['x-test-user'] };
                next();
            },
            perUserLimiter,
            (req, res) => res.json({ ip: req.ip, userId: req.user.id })
        );

        const server = await new Promise((resolve) => {
            const s = app.listen(0, () => resolve(s));
        });
        servers.push(server);
        const port = server.address().port;
        const url = `http://127.0.0.1:${port}/test`;

        const r1 = await fetch(url, {
            headers: { 'x-test-user': 'user-1', 'x-forwarded-for': '203.0.113.9, 172.18.0.4' },
        });
        const body1 = await r1.json();
        assert.strictEqual(r1.status, 200);
        assert.strictEqual(body1.ip, '203.0.113.9');

        const r2 = await fetch(url, { headers: { 'x-test-user': 'user-1' } });
        assert.strictEqual(r2.status, 200);

        // User 1 exceeds bucket on 3rd call
        const r3 = await fetch(url, { headers: { 'x-test-user': 'user-1' } });
        assert.strictEqual(r3.status, 429);

        // User 2 on the same loopback connection has an independent bucket
        const r4 = await fetch(url, { headers: { 'x-test-user': 'user-2' } });
        assert.strictEqual(r4.status, 200);
    });

    it('RateLimitMiddleware exports userApiLimiter and publicIpLimiter', () => {
        assert.strictEqual(typeof publicIpLimiter, 'function');
        assert.strictEqual(typeof userApiLimiter, 'function');
    });
});
