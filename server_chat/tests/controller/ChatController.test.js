const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const request = require('supertest');
const { Server } = require('socket.io');

const { createApp } = require('../../src/app');
const { generateAccessToken } = require('../../src/service/JwtService');
const CacheService = require('../../src/service/CacheService');
const RateLimiterService = require('../../src/service/RateLimiterService');
const BlockService = require('../../src/service/BlockService');
const RealtimeService = require('../../src/service/RealtimeService');
const sequelize = require('../../src/config/SequelizeConfig');
const RedisConfig = require('../../src/config/RedisConfig');
const { Chat, ChatParticipant, Message, MessageReceipt } = require('../../src/model');

describe('ChatController HTTP Route Integration & Real-Time Delivery', () => {
    const senderId = '018f4a3e-62b1-7890-a234-56789abcdef1';
    const recipientId = '018f4a3e-62b1-7890-a234-56789abcdef2';
    const outsiderId = '018f4a3e-62b1-7890-a234-56789abcdef3';
    const chatId = '018f4a3e-62b1-7890-a234-56789abcdef0';
    const otherChatId = '018f4a3e-62b1-7890-a234-56789abcdef9';
    const blockedChatId = '018f4a3e-62b1-7890-a234-56789abcdef8';

    let app;
    let senderToken;
    let outsiderToken;
    let storeBySenderClientKey;
    let rateLimitedFlag;

    let originals;
    let prevSecret;
    let prevPrefix;

    before(() => {
        prevSecret = process.env.ACCESS_TOKEN_SECRET;
        prevPrefix = process.env.REVOKED_TOKENS_PREFIX;
        process.env.ACCESS_TOKEN_SECRET = 'test-access-secret-minimum-32-chars-for-jwt';
        process.env.REVOKED_TOKENS_PREFIX = 'v1:revokedAccessTokens:';

        originals = {
            getOrThrow: CacheService.getOrThrow,
            isMessageRateLimited: RateLimiterService.isMessageRateLimited,
            isBlocked: BlockService.isBlocked,
            transaction: sequelize.transaction,
            chatFindByPk: Chat.findByPk,
            partFindOne: ChatParticipant.findOne,
            partFindAll: ChatParticipant.findAll,
            partIncrement: ChatParticipant.increment,
            msgCreate: Message.create,
            msgFindOne: Message.findOne,
            receiptBulkCreate: MessageReceipt.bulkCreate,
            realtimeIo: RealtimeService.getIo(),
        };

        senderToken = generateAccessToken({ id: senderId, name: 'Alice', email: 'alice@example.com', permissions: [] });
        outsiderToken = generateAccessToken({ id: outsiderId, name: 'Eve', email: 'eve@example.com', permissions: [] });

        CacheService.getOrThrow = async () => null;
        RateLimiterService.isMessageRateLimited = async () => rateLimitedFlag;
        BlockService.isBlocked = async (u1, u2) => u2 === outsiderId;
        sequelize.transaction = async () => ({ commit: async () => {}, rollback: async () => {} });

        ChatParticipant.findOne = async ({ where }) => {
            if (where.userId === senderId && [chatId, otherChatId, blockedChatId].includes(where.chatId)) {
                return { role: 'member' };
            }
            return null;
        };
        ChatParticipant.findAll = async ({ where }) => {
            if (where.chatId === blockedChatId) {
                return [{ userId: senderId }, { userId: outsiderId }];
            }
            return [{ userId: senderId }, { userId: recipientId }];
        };
        Chat.findByPk = async (id, opts = {}) => {
            if (![chatId, otherChatId, blockedChatId].includes(id)) return null;
            if (opts?.attributes?.includes('type')) {
                return { id, type: 'direct' };
            }
            return { id, update: async () => {} };
        };
        ChatParticipant.increment = async () => [1];
        MessageReceipt.bulkCreate = async (rows) => rows;

        Message.create = async (data) => {
            if (data.clientId) {
                const key = `${data.senderId}:${data.clientId}`;
                if (storeBySenderClientKey.has(key)) {
                    const dupErr = new Error('duplicate key value violates unique constraint');
                    dupErr.name = 'SequelizeUniqueConstraintError';
                    dupErr.original = { code: '23505' };
                    throw dupErr;
                }
                const saved = { ...data, createdAt: new Date('2026-11-27T00:00:00Z'), toJSON() { return { ...this }; } };
                storeBySenderClientKey.set(key, saved);
                return saved;
            }
            return { ...data, createdAt: new Date('2026-11-27T00:00:00Z'), toJSON() { return { ...this }; } };
        };
        Message.findOne = async ({ where }) => {
            return storeBySenderClientKey.get(`${where.senderId}:${where.clientId}`) || null;
        };
    });

    beforeEach(() => {
        app = createApp();
        storeBySenderClientKey = new Map();
        rateLimitedFlag = false;
    });

    after(async () => {
        if (prevSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
        else process.env.ACCESS_TOKEN_SECRET = prevSecret;
        if (prevPrefix === undefined) delete process.env.REVOKED_TOKENS_PREFIX;
        else process.env.REVOKED_TOKENS_PREFIX = prevPrefix;

        CacheService.getOrThrow = originals.getOrThrow;
        RateLimiterService.isMessageRateLimited = originals.isMessageRateLimited;
        BlockService.isBlocked = originals.isBlocked;
        sequelize.transaction = originals.transaction;
        Chat.findByPk = originals.chatFindByPk;
        ChatParticipant.findOne = originals.partFindOne;
        ChatParticipant.findAll = originals.partFindAll;
        ChatParticipant.increment = originals.partIncrement;
        Message.create = originals.msgCreate;
        Message.findOne = originals.msgFindOne;
        MessageReceipt.bulkCreate = originals.receiptBulkCreate;
        RealtimeService.init(originals.realtimeIo);

        try { await sequelize.close(); } catch {}
        try { RedisConfig.disconnect(); } catch {}
    });

    it('rejects unauthenticated requests (401) and invalid UUID route params (400)', async () => {
        const unauthRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .send({ content: 'Hi' });
        assert.strictEqual(unauthRes.status, 401);

        const badUuidRes = await request(app)
            .post('/chats/not-a-uuid/messages')
            .set('Authorization', `Bearer ${senderToken}`)
            .send({ content: 'Hi' });
        assert.strictEqual(badUuidRes.status, 400);
    });

    it('rejects non-participants with 404 and blocked DM recipients (even with unblocked decoy receiverId) with 403', async () => {
        const nonMemberRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${outsiderToken}`)
            .send({ content: 'Sneak in' });
        assert.strictEqual(nonMemberRes.status, 404);

        const blockedBypassRes = await request(app)
            .post(`/chats/${blockedChatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .send({ content: 'Bypass', receiverId: recipientId });
        assert.strictEqual(blockedBypassRes.status, 403);
    });

    it('deduplicates retries by Idempotency-Key (201 then 200), detects cross-chat key reuse (422), and rejects invalid Idempotency-Key (400)', async () => {
        const badKeyRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .set('Idempotency-Key', 'not-a-uuid')
            .send({ content: 'Bad key' });
        assert.strictEqual(badKeyRes.status, 400);

        const idempotencyKey = '11111111-1111-4111-8111-111111111111';

        const firstRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .set('Idempotency-Key', idempotencyKey)
            .send({ content: 'Hello once', contentType: 'text', tempId: idempotencyKey });
        assert.strictEqual(firstRes.status, 201);
        assert.strictEqual(firstRes.body.data.content, 'Hello once');
        assert.strictEqual(firstRes.body.data.tempId, idempotencyKey);

        const retryRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .set('Idempotency-Key', idempotencyKey)
            .send({ content: 'Hello once', contentType: 'text', tempId: idempotencyKey });
        assert.strictEqual(retryRes.status, 200);
        assert.strictEqual(retryRes.body.data.id, firstRes.body.data.id);
        assert.strictEqual(storeBySenderClientKey.size, 1);

        const crossChatRes = await request(app)
            .post(`/chats/${otherChatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .set('Idempotency-Key', idempotencyKey)
            .send({ content: 'Wrong chat', contentType: 'text' });
        assert.strictEqual(crossChatRes.status, 422);
    });

    it('enforces message rate limits (429) and rejects oversized message or JSON payloads (400 / 413)', async () => {
        const tooLongRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .send({ content: 'x'.repeat(4097) });
        assert.strictEqual(tooLongRes.status, 400);

        const oversizedBodyRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .send({ content: 'x'.repeat(1100000) });
        assert.strictEqual(oversizedBodyRes.status, 413);

        rateLimitedFlag = true;
        const rateLimitRes = await request(app)
            .post(`/chats/${chatId}/messages`)
            .set('Authorization', `Bearer ${senderToken}`)
            .send({ content: 'Too fast' });
        assert.strictEqual(rateLimitRes.status, 429);
    });

    it('delivers HTTP-sent messages in real time via Socket.IO rooms on initial send and skips broadcast on duplicate retry', async () => {
        const httpServer = http.createServer(app);
        const io = new Server(httpServer);
        const emissions = [];
        const origTo = io.to.bind(io);
        io.to = (room) => {
            const broadcaster = origTo(room);
            return {
                emit: (event, payload) => {
                    emissions.push({ room, event, payload });
                    return broadcaster.emit(event, payload);
                },
            };
        };
        RealtimeService.init(io);

        try {
            const idempotencyKey = '22222222-2222-4222-8222-222222222222';
            const sendRes = await request(app)
                .post(`/chats/${chatId}/messages`)
                .set('Authorization', `Bearer ${senderToken}`)
                .set('Idempotency-Key', idempotencyKey)
                .send({ content: 'Live socket check', tempId: idempotencyKey });
            assert.strictEqual(sendRes.status, 201);

            const roomMsgs = emissions.filter((e) => e.room === `chat_${chatId}` && e.event === 'receive-message');
            const userUpdates = emissions.filter((e) => e.room === `user_${recipientId}` && e.event === 'chat-updated');
            assert.strictEqual(roomMsgs.length, 1);
            assert.strictEqual(roomMsgs[0].payload.data.content, 'Live socket check');
            assert.strictEqual(userUpdates.length, 1);
            assert.strictEqual(userUpdates[0].payload.data.lastMessage, 'Live socket check');

            const retryRes = await request(app)
                .post(`/chats/${chatId}/messages`)
                .set('Authorization', `Bearer ${senderToken}`)
                .set('Idempotency-Key', idempotencyKey)
                .send({ content: 'Live socket check', tempId: idempotencyKey });
            assert.strictEqual(retryRes.status, 200);
            assert.strictEqual(emissions.length, 3); // 1 chat room + 2 participant user_ rooms from initial send only
        } finally {
            await new Promise((resolve) => io.close(resolve));
        }
    });

    it('DELETE /chats/:id removes participant and returns 200', async () => {
        const origDestroyPart = ChatParticipant.destroy;
        const origCountPart = ChatParticipant.count;
        const origDestroyChat = Chat.destroy;

        ChatParticipant.destroy = async () => 1;
        ChatParticipant.count = async () => 1;
        Chat.destroy = async () => 0;

        try {
            const res = await request(app)
                .delete(`/chats/${chatId}`)
                .set('Authorization', `Bearer ${senderToken}`);
            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.body.data.chatId, chatId);
            assert.strictEqual(res.body.data.deleted, false);
        } finally {
            ChatParticipant.destroy = origDestroyPart;
            ChatParticipant.count = origCountPart;
            Chat.destroy = origDestroyChat;
        }
    });

    it('disables Swagger and OpenAPI routes when DEPLOYMENT_ENVIRONMENT=prod', async () => {
        const prevDeployEnv = process.env.DEPLOYMENT_ENVIRONMENT;
        const prevNodeEnv = process.env.NODE_ENV;
        try {
            process.env.DEPLOYMENT_ENVIRONMENT = 'prod';
            delete process.env.NODE_ENV;
            const prodApp = createApp();

            const unauthDocsRes = await request(prodApp).get('/chats/v3/api-docs');
            assert.strictEqual(unauthDocsRes.status, 401);

            const authedDocsRes = await request(prodApp)
                .get('/chats/v3/api-docs')
                .set('Authorization', `Bearer ${senderToken}`);
            assert.strictEqual(authedDocsRes.status, 404);

            const uiRes = await request(prodApp).get('/api-docs');
            assert.strictEqual(uiRes.status, 404);
        } finally {
            if (prevDeployEnv === undefined) {
                delete process.env.DEPLOYMENT_ENVIRONMENT;
            } else {
                process.env.DEPLOYMENT_ENVIRONMENT = prevDeployEnv;
            }
            if (prevNodeEnv === undefined) {
                delete process.env.NODE_ENV;
            } else {
                process.env.NODE_ENV = prevNodeEnv;
            }
        }
    });
});
