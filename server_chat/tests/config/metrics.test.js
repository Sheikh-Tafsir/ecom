const { describe, it, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { logger } = require('../../src/config/logger');
const sequelize = require('../../src/config/SequelizeConfig');
const RedisConfig = require('../../src/config/RedisConfig');

describe('Observability Metrics & Logger Tracing Mixin', () => {
    after(async () => {
        try { await sequelize.close(); } catch {}
        try { RedisConfig.disconnect(); } catch {}
    });

    it('exposes /metrics with application="ecom-chat-server" default label', async () => {
        const app = createApp();
        const res = await request(app).get('/metrics');
        assert.strictEqual(res.status, 200);
        assert.match(res.text, /application="ecom-chat-server"/);
        assert.match(res.text, /chat_websocket_connections_active/);
    });

    it('logs cleanly without active trace context', () => {
        assert.doesNotThrow(() => logger.info('Observability log check'));
    });
});
