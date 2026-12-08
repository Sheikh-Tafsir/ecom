const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const request = require('supertest');
const { Server } = require('socket.io');

const { createApp } = require('../../src/app');
const { generateAccessToken } = require('../../src/service/JwtService');
const CacheService = require('../../src/service/CacheService');
const RateLimiterService = require('../../src/service/RateLimiterService');
const MainServerClient = require('../../src/service/MainServerClient');
const BlockService = require('../../src/service/BlockService');
const UserService = require('../../src/service/UserService');
const RealtimeService = require('../../src/service/RealtimeService');
const sequelize = require('../../src/config/SequelizeConfig');
const RedisConfig = require('../../src/config/RedisConfig');
const { Chat, ChatParticipant, Message, MessageReceipt, ConversationEvent } = require('../../src/model');

describe('Role-Scoped Chat, Support Queue & Order Delivery Sync Workflows', () => {
    const customerId = '018f4a3e-62b1-7890-a234-100000000001';
    const strangerId = '018f4a3e-62b1-7890-a234-100000000009';
    const adminAId = '018f4a3e-62b1-7890-a234-200000000001';
    const adminBId = '018f4a3e-62b1-7890-a234-200000000002';
    const courier1Id = '018f4a3e-62b1-7890-a234-300000000001';
    const courier2Id = '018f4a3e-62b1-7890-a234-300000000002';
    const orderId = '018f4a3e-62b1-7890-a234-400000000001';
    const internalKey = 'test-internal-service-key-32-chars-minimum';

    let app;
    let customerToken;
    let strangerToken;
    let adminAToken;
    let adminBToken;
    let courier1Token;

    let chatsStore;
    let participantsStore;
    let messagesStore;
    let eventsStore;
    let currentOrderCourier;

    let originals;
    let prevSecret;
    let prevPrefix;
    let prevInternalKey;

    const toSequelizeChat = (record) => ({
        ...record,
        get: ({ plain } = {}) => (plain ? { ...record } : record),
        update: async (updates) => {
            Object.assign(record, updates);
            return toSequelizeChat(record);
        },
        toJSON: () => ({ ...record }),
    });

    before(() => {
        prevSecret = process.env.ACCESS_TOKEN_SECRET;
        prevPrefix = process.env.REVOKED_TOKENS_PREFIX;
        prevInternalKey = process.env.INTERNAL_SERVICE_KEY;
        process.env.ACCESS_TOKEN_SECRET = 'test-access-secret-minimum-32-chars-for-jwt';
        process.env.REVOKED_TOKENS_PREFIX = 'v1:revokedAccessTokens:';
        process.env.INTERNAL_SERVICE_KEY = internalKey;

        originals = {
            getOrThrow: CacheService.getOrThrow,
            isMessageRateLimited: RateLimiterService.isMessageRateLimited,
            isBlocked: BlockService.isBlocked,
            getUsersBatch: UserService.getUsersBatch,
            fetchUserAccess: MainServerClient.fetchUserAccess,
            fetchOrderDeliveryParticipants: MainServerClient.fetchOrderDeliveryParticipants,
            transaction: sequelize.transaction,
            query: sequelize.query,
            chatFindOne: Chat.findOne,
            chatFindByPk: Chat.findByPk,
            chatFindAll: Chat.findAll,
            chatCount: Chat.count,
            chatCreate: Chat.create,
            chatUpdate: Chat.update,
            partFindOne: ChatParticipant.findOne,
            partFindAll: ChatParticipant.findAll,
            partFindOrCreate: ChatParticipant.findOrCreate,
            partBulkCreate: ChatParticipant.bulkCreate,
            partDestroy: ChatParticipant.destroy,
            partIncrement: ChatParticipant.increment,
            msgFindAll: Message.findAll,
            msgCreate: Message.create,
            receiptBulkCreate: MessageReceipt.bulkCreate,
            eventCreate: ConversationEvent.create,
            eventFindAll: ConversationEvent.findAll,
            realtimeIo: RealtimeService.getIo(),
        };

        customerToken = generateAccessToken({ id: customerId, name: 'Alice Customer', permissions: ['user:access'] });
        strangerToken = generateAccessToken({ id: strangerId, name: 'Mallory Stranger', permissions: ['user:access'] });
        adminAToken = generateAccessToken({ id: adminAId, name: 'Agent Alpha', permissions: ['admin:access'] });
        adminBToken = generateAccessToken({ id: adminBId, name: 'Agent Beta', permissions: ['super_admin:access'] });
        courier1Token = generateAccessToken({ id: courier1Id, name: 'Courier One', permissions: ['delivery_man:access'] });

        CacheService.getOrThrow = async () => null;
        RateLimiterService.isMessageRateLimited = async () => false;
        BlockService.isBlocked = async () => false;
        UserService.getUsersBatch = async (ids) => {
            const names = {
                [customerId]: { id: customerId, name: 'Alice Customer', image: null },
                [adminAId]: { id: adminAId, name: 'Agent Alpha', image: null },
                [adminBId]: { id: adminBId, name: 'Agent Beta', image: null },
                [courier1Id]: { id: courier1Id, name: 'Courier One', image: null },
                [courier2Id]: { id: courier2Id, name: 'Courier Two', image: null },
            };
            const map = {};
            for (const uid of ids) {
                map[uid] = names[uid] || { id: uid, name: 'User', image: null };
            }
            return map;
        };
        MainServerClient.fetchUserAccess = async (uid) => {
            if (uid === adminAId) {
                return { id: adminAId, name: 'Agent Alpha', active: true, permissions: ['admin:access'] };
            }
            if (uid === adminBId) {
                return { id: adminBId, name: 'Agent Beta', active: true, permissions: ['super_admin:access'] };
            }
            if (uid === courier1Id) {
                return { id: courier1Id, name: 'Courier One', active: true, permissions: ['delivery_man:access'] };
            }
            if (uid === courier2Id) {
                return { id: courier2Id, name: 'Courier Two', active: true, permissions: ['delivery_man:access'] };
            }
            if (uid === customerId) {
                return { id: customerId, name: 'Alice Customer', active: true, permissions: [] };
            }
            if (uid === strangerId) {
                return { id: strangerId, name: 'Mallory Stranger', active: true, permissions: [] };
            }
            return null;
        };
        MainServerClient.fetchOrderDeliveryParticipants = async (oid) => {
            if (oid !== orderId) return null;
            return {
                orderId,
                customerId,
                customerName: 'Alice Customer',
                deliveryManId: currentOrderCourier,
                deliveryManName: currentOrderCourier === courier2Id ? 'Courier Two' : 'Courier One',
                status: 'SHIPPED',
                deliveryChatClosed: false,
            };
        };

        sequelize.transaction = async () => ({ commit: async () => {}, rollback: async () => {} });
        sequelize.query = async (sql, opts = {}) => {
            const { user1, user2 } = opts.replacements || {};
            if (sql.includes("WHERE c.type = 'direct'") && user1 && user2) {
                for (const c of chatsStore.values()) {
                    if (c.type !== 'direct') continue;
                    const pIds = participantsStore.filter((p) => p.chatId === c.id).map((p) => p.userId);
                    if (pIds.length === 2 && pIds.includes(user1) && pIds.includes(user2)) {
                        return [{ id: c.id }];
                    }
                }
                return [];
            }
            return [];
        };

        Chat.findOne = async ({ where }) => {
            for (const c of chatsStore.values()) {
                if (where.type && c.type !== where.type) continue;
                if (where.status && c.status !== where.status) continue;
                if (where.createdBy && c.createdBy !== where.createdBy) continue;
                if ('orderId' in where && c.orderId !== where.orderId) continue;
                return toSequelizeChat(c);
            }
            return null;
        };

        Chat.findByPk = async (id, opts = {}) => {
            const c = chatsStore.get(id);
            if (!c) return null;
            if (opts?.raw) return { ...c };
            const copy = toSequelizeChat(c);
            if (opts?.include) {
                copy.Participants = participantsStore
                    .filter((p) => p.chatId === id)
                    .map((p) => ({ ...p }));
            }
            return copy;
        };

        Chat.findAll = async ({ where = {} }) => {
            return Array.from(chatsStore.values())
                .filter((c) => {
                    if (where.type && c.type !== where.type) return false;
                    if (where.status && c.status !== where.status) return false;
                    if ('assignedTo' in where && c.assignedTo !== where.assignedTo) return false;
                    return true;
                })
                .map((c) => {
                    const wrapped = toSequelizeChat(c);
                    wrapped.Participants = participantsStore
                        .filter((p) => p.chatId === c.id)
                        .map((p) => ({ ...p }));
                    return wrapped;
                });
        };

        Chat.count = async ({ where = {} }) => {
            return Array.from(chatsStore.values()).filter((c) => {
                if (where.type && c.type !== where.type) return false;
                if (where.status && c.status !== where.status) return false;
                if ('assignedTo' in where && c.assignedTo !== where.assignedTo) return false;
                return true;
            }).length;
        };

        Chat.create = async (data) => {
            const rec = {
                lastMessage: null,
                lastSent: new Date('2026-12-06T12:00:00Z'),
                lastSenderId: null,
                closedAt: null,
                closedBy: null,
                ...data,
            };
            chatsStore.set(rec.id, rec);
            return toSequelizeChat(rec);
        };

        Chat.update = async (updates, { where }) => {
            let count = 0;
            for (const c of chatsStore.values()) {
                if (where.id && c.id !== where.id) continue;
                if (where.type && c.type !== where.type) continue;
                if (where.status && c.status !== where.status) continue;
                if ('assignedTo' in where && c.assignedTo !== where.assignedTo) continue;
                Object.assign(c, updates);
                count += 1;
            }
            return [count];
        };

        ChatParticipant.findOne = async ({ where }) => {
            const p = participantsStore.find((item) => item.chatId === where.chatId && item.userId === where.userId);
            return p ? { ...p, update: async (u) => Object.assign(p, u) } : null;
        };

        ChatParticipant.findAll = async ({ where }) =>
            participantsStore.filter((p) => (!where.chatId || p.chatId === where.chatId));

        ChatParticipant.findOrCreate = async ({ where, defaults }) => {
            let p = participantsStore.find((item) => item.chatId === where.chatId && item.userId === where.userId);
            if (p) {
                return [{ ...p, update: async (u) => Object.assign(p, u) }, false];
            }
            p = { unreadMessage: 0, ...defaults };
            participantsStore.push(p);
            return [{ ...p, update: async (u) => Object.assign(p, u) }, true];
        };

        ChatParticipant.bulkCreate = async (rows) => {
            for (const r of rows) {
                if (!participantsStore.some((p) => p.chatId === r.chatId && p.userId === r.userId)) {
                    participantsStore.push({ unreadMessage: 0, ...r });
                }
            }
            return rows;
        };

        ChatParticipant.destroy = async ({ where }) => {
            const beforeLen = participantsStore.length;
            participantsStore = participantsStore.filter((p) => {
                if (where.chatId && p.chatId !== where.chatId) return true;
                if (where.userId && typeof where.userId === 'object' && Array.isArray(where.userId[Object.getOwnPropertySymbols(where.userId)[0]])) {
                    const list = where.userId[Object.getOwnPropertySymbols(where.userId)[0]];
                    return !list.includes(p.userId);
                }
                if (where.userId && p.userId !== where.userId) return true;
                return false;
            });
            return beforeLen - participantsStore.length;
        };

        ChatParticipant.increment = async () => [1];

        Message.findAll = async ({ where }) =>
            messagesStore.filter((m) => m.chatId === where.chatId);

        Message.create = async (data) => {
            const msg = { ...data, createdAt: new Date(), toJSON() { return { ...this }; } };
            messagesStore.push(msg);
            return msg;
        };

        MessageReceipt.bulkCreate = async (rows) => rows;

        ConversationEvent.create = async (data) => {
            const ev = { ...data, createdAt: new Date() };
            eventsStore.push(ev);
            return ev;
        };
        ConversationEvent.findAll = async ({ where, order, limit }) => {
            let list = eventsStore.filter((ev) => ev.chatId === where.chatId);
            if (Array.isArray(order) && order[0]?.[0] === 'createdAt' && String(order[0]?.[1]).toUpperCase() === 'DESC') {
                list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            }
            if (typeof limit === 'number') {
                list = list.slice(0, limit);
            }
            return list;
        };
    });

    beforeEach(() => {
        app = createApp();
        chatsStore = new Map();
        participantsStore = [];
        messagesStore = [];
        eventsStore = [];
        currentOrderCourier = courier1Id;
    });

    after(async () => {
        if (prevSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
        else process.env.ACCESS_TOKEN_SECRET = prevSecret;
        if (prevPrefix === undefined) delete process.env.REVOKED_TOKENS_PREFIX;
        else process.env.REVOKED_TOKENS_PREFIX = prevPrefix;
        if (prevInternalKey === undefined) delete process.env.INTERNAL_SERVICE_KEY;
        else process.env.INTERNAL_SERVICE_KEY = prevInternalKey;

        CacheService.getOrThrow = originals.getOrThrow;
        RateLimiterService.isMessageRateLimited = originals.isMessageRateLimited;
        BlockService.isBlocked = originals.isBlocked;
        UserService.getUsersBatch = originals.getUsersBatch;
        MainServerClient.fetchUserAccess = originals.fetchUserAccess;
        MainServerClient.fetchOrderDeliveryParticipants = originals.fetchOrderDeliveryParticipants;
        sequelize.transaction = originals.transaction;
        sequelize.query = originals.query;
        Chat.findOne = originals.chatFindOne;
        Chat.findByPk = originals.chatFindByPk;
        Chat.findAll = originals.chatFindAll;
        Chat.count = originals.chatCount;
        Chat.create = originals.chatCreate;
        Chat.update = originals.chatUpdate;
        ChatParticipant.findOne = originals.partFindOne;
        ChatParticipant.findAll = originals.partFindAll;
        ChatParticipant.findOrCreate = originals.partFindOrCreate;
        ChatParticipant.bulkCreate = originals.partBulkCreate;
        ChatParticipant.destroy = originals.partDestroy;
        ChatParticipant.increment = originals.partIncrement;
        Message.findAll = originals.msgFindAll;
        Message.create = originals.msgCreate;
        MessageReceipt.bulkCreate = originals.receiptBulkCreate;
        ConversationEvent.create = originals.eventCreate;
        ConversationEvent.findAll = originals.eventFindAll;
        RealtimeService.init(originals.realtimeIo);

        try { await sequelize.close(); } catch {}
        try { RedisConfig.disconnect(); } catch {}
    });

    it('blocks non-admins from initiating arbitrary direct DMs, creating groups, opening support inbox, or calling internal sync', async () => {
        const dmRes = await request(app)
            .post('/chats/messages')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ receiverId: strangerId, content: 'Cold DM' });
        assert.strictEqual(dmRes.status, 403);

        const grpRes = await request(app)
            .post('/chats/groups')
            .set('Authorization', `Bearer ${courier1Token}`)
            .send({ users: [{ id: customerId }, { id: strangerId }] });
        assert.strictEqual(grpRes.status, 403);

        const inboxRes = await request(app)
            .get('/chats/support/inbox')
            .set('Authorization', `Bearer ${customerToken}`);
        assert.strictEqual(inboxRes.status, 403);

        const internalRes = await request(app)
            .post('/chats/internal/delivery/sync')
            .send({ orderId, customerId, deliveryManId: courier1Id });
        assert.strictEqual(internalRes.status, 403);
    });

    it('runs complete Stage 1 Support Queue lifecycle: open/reuse -> inbox -> claim -> reassign -> close', async () => {
        const openRes = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({});
        assert.strictEqual(openRes.status, 201);
        const ticketId = openRes.body.data.id;
        assert.strictEqual(openRes.body.data.type, 'support');
        assert.strictEqual(openRes.body.data.status, 'open');
        assert.strictEqual(openRes.body.data.assignedTo, null);

        // Reuse same open ticket on second click
        const reuseRes = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({});
        assert.strictEqual(reuseRes.status, 200);
        assert.strictEqual(reuseRes.body.data.id, ticketId);

        // Customer can message while unassigned
        const custMsgRes = await request(app)
            .post(`/chats/${ticketId}/messages`)
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ content: 'I need refund help' });
        assert.strictEqual(custMsgRes.status, 201);

        // Admin cannot reply before claiming
        const unClaimedReply = await request(app)
            .post(`/chats/${ticketId}/messages`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ content: 'Replying without claim' });
        assert.strictEqual(unClaimedReply.status, 403);

        // Admin sees ticket in Support Inbox
        const inboxRes = await request(app)
            .get('/chats/support/inbox?filter=unassigned')
            .set('Authorization', `Bearer ${adminAToken}`);
        assert.strictEqual(inboxRes.status, 200);
        assert.strictEqual(inboxRes.body.data.chats.length, 1);
        assert.strictEqual(inboxRes.body.data.counts.unassigned, 1);

        // Admin A claims; Admin B cannot double-claim (409)
        const claimRes = await request(app)
            .post(`/chats/support/${ticketId}/claim`)
            .set('Authorization', `Bearer ${adminAToken}`);
        assert.strictEqual(claimRes.status, 200);
        assert.strictEqual(claimRes.body.data.assignedTo, adminAId);

        const secondClaimRes = await request(app)
            .post(`/chats/support/${ticketId}/claim`)
            .set('Authorization', `Bearer ${adminBToken}`);
        assert.strictEqual(secondClaimRes.status, 409);
        assert.match(secondClaimRes.body?.error?.global || '', /claimed/i);

        // Support chat cannot be deleted or hijacked via group participant mutation
        const deleteSupportRes = await request(app)
            .delete(`/chats/${ticketId}`)
            .set('Authorization', `Bearer ${customerToken}`);
        assert.strictEqual(deleteSupportRes.status, 403);

        // Give Admin A participant row if needed to verify group-type guard specifically
        participantsStore.push({ id: 'part-admin-a', chatId: ticketId, userId: adminAId, role: 'admin', unreadMessage: 0 });
        const addParticipantSupportRes = await request(app)
            .post(`/chats/groups/${ticketId}/participants`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ users: [{ id: strangerId }] });
        assert.strictEqual(addParticipantSupportRes.status, 403);

        // Reject reassigning to non-admin customer
        const badReassignRes = await request(app)
            .post(`/chats/support/${ticketId}/reassign`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ assigneeId: customerId });
        assert.strictEqual(badReassignRes.status, 400);

        // Reassign to Admin B
        const reassignRes = await request(app)
            .post(`/chats/support/${ticketId}/reassign`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ assigneeId: adminBId });
        assert.strictEqual(reassignRes.status, 200);
        assert.strictEqual(reassignRes.body.data.assignedTo, adminBId);

        // Close ticket -> blocks new messages
        const closeRes = await request(app)
            .post(`/chats/support/${ticketId}/close`)
            .set('Authorization', `Bearer ${adminBToken}`);
        assert.strictEqual(closeRes.status, 200);
        assert.strictEqual(closeRes.body.data.status, 'closed');

        const blockedSend = await request(app)
            .post(`/chats/${ticketId}/messages`)
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ content: 'After close' });
        assert.strictEqual(blockedSend.status, 403);

        // Double close and reassign on closed ticket both return 409
        const doubleCloseRes = await request(app)
            .post(`/chats/support/${ticketId}/close`)
            .set('Authorization', `Bearer ${adminBToken}`);
        assert.strictEqual(doubleCloseRes.status, 409);

        const reassignClosedRes = await request(app)
            .post(`/chats/support/${ticketId}/reassign`)
            .set('Authorization', `Bearer ${adminBToken}`)
            .send({ assigneeId: adminAId });
        assert.strictEqual(reassignClosedRes.status, 409);

        // Reopen succeeds; reopening already-open ticket returns 409
        const reopenRes = await request(app)
            .post(`/chats/support/${ticketId}/reopen`)
            .set('Authorization', `Bearer ${adminBToken}`);
        assert.strictEqual(reopenRes.status, 200);
        assert.strictEqual(reopenRes.body.data.status, 'open');

        const doubleReopenRes = await request(app)
            .post(`/chats/support/${ticketId}/reopen`)
            .set('Authorization', `Bearer ${adminBToken}`);
        assert.strictEqual(doubleReopenRes.status, 409);
    });

    it('syncs Stage 2 Order Delivery Chat, revokes & kicks previous courier on reassignment, and closes on terminal state', async () => {
        const httpServer = http.createServer(app);
        const io = new Server(httpServer);
        const emissions = [];
        const kickedUsers = [];
        const origTo = io.to.bind(io);
        const origIn = io.in.bind(io);

        io.to = (room) => {
            const b = origTo(room);
            return {
                emit: (event, payload) => {
                    emissions.push({ room, event, payload });
                    return b.emit(event, payload);
                },
            };
        };
        io.in = (room) => {
            const selector = origIn(room);
            return {
                ...selector,
                socketsLeave: (targetRoom) => {
                    kickedUsers.push({ userRoom: room, leftRoom: targetRoom });
                    return selector.socketsLeave(targetRoom);
                },
            };
        };
        RealtimeService.init(io);

        try {
            // Stranger cannot open delivery chat for customer's order
            const forbiddenRes = await request(app)
                .post(`/chats/delivery/order/${orderId}`)
                .set('Authorization', `Bearer ${strangerToken}`);
            assert.strictEqual(forbiddenRes.status, 403);

            // Customer opens order delivery chat -> includes (customer, courier1) & initial system message
            const openRes = await request(app)
                .post(`/chats/delivery/order/${orderId}`)
                .set('Authorization', `Bearer ${customerToken}`);
            assert.strictEqual(openRes.status, 200);
            const deliveryChatId = openRes.body.data.id;
            assert.strictEqual(openRes.body.data.type, 'delivery');
            assert.strictEqual(openRes.body.data.orderId, orderId);
            assert.ok(
                messagesStore.some(
                    (m) =>
                        m.chatId === deliveryChatId &&
                        m.contentType === 'system' &&
                        m.senderId === null &&
                        m.content.includes('Courier One') &&
                        m.content.includes(`/orders/${orderId}`)
                )
            );

            // Courier 1 can message before reassignment
            const msgRes = await request(app)
                .post(`/chats/${deliveryChatId}/messages`)
                .set('Authorization', `Bearer ${courier1Token}`)
                .send({ content: 'Arriving in 10 mins' });
            assert.strictEqual(msgRes.status, 201);

            // Internal sync reassigns order to Courier 2 -> revokes Courier 1 & kicks socket
            currentOrderCourier = courier2Id;
            const reassignSyncRes = await request(app)
                .post('/chats/internal/delivery/sync')
                .set('X-Internal-Service-Key', internalKey)
                .send({
                    orderId,
                    customerId,
                    deliveryManId: courier2Id,
                    previousDeliveryManId: courier1Id,
                    status: 'SHIPPED',
                    closed: false,
                    actorId: adminAId,
                });
            assert.strictEqual(reassignSyncRes.status, 200);
            assert.strictEqual(reassignSyncRes.body.data.assignedTo, courier2Id);
            assert.ok(
                messagesStore.some(
                    (m) =>
                        m.chatId === deliveryChatId &&
                        m.contentType === 'system' &&
                        m.senderId === null &&
                        m.content.includes('Courier Two') &&
                        m.content.includes(`/orders/${orderId}`)
                )
            );

            // Courier 1 lost DB participant access and was kicked from chat room via Socket.IO
            const oldCourierSend = await request(app)
                .post(`/chats/${deliveryChatId}/messages`)
                .set('Authorization', `Bearer ${courier1Token}`)
                .send({ content: 'Should fail' });
            assert.strictEqual(oldCourierSend.status, 404);
            assert.ok(kickedUsers.some((k) => k.userRoom === `user_${courier1Id}` && k.leftRoom === `chat_${deliveryChatId}`));
            assert.ok(emissions.some((e) => e.room === `user_${courier1Id}` && e.event === 'chat-access-revoked'));

            // Terminal status sync closes delivery chat
            const closeSyncRes = await request(app)
                .post('/chats/internal/delivery/sync')
                .set('X-Internal-Service-Key', internalKey)
                .send({
                    orderId,
                    customerId,
                    deliveryManId: courier2Id,
                    status: 'DELIVERED',
                    closed: true,
                    actorId: courier2Id,
                });
            assert.strictEqual(closeSyncRes.status, 200);
            assert.strictEqual(closeSyncRes.body.data.status, 'closed');
            assert.ok(
                messagesStore.some(
                    (m) =>
                        m.chatId === deliveryChatId &&
                        m.contentType === 'system' &&
                        m.senderId === null &&
                        m.content.toLowerCase().includes('closed') &&
                        m.content.includes(`/orders/${orderId}`)
                )
            );

            const customerAfterClose = await request(app)
                .post(`/chats/${deliveryChatId}/messages`)
                .set('Authorization', `Bearer ${customerToken}`)
                .send({ content: 'Thanks!' });
            assert.strictEqual(customerAfterClose.status, 403);

            // Stale internal delivery sync does not reopen or reassign an already closed delivery chat
            const staleSyncRes = await request(app)
                .post('/chats/internal/delivery/sync')
                .set('X-Internal-Service-Key', internalKey)
                .send({
                    orderId,
                    customerId,
                    deliveryManId: courier1Id,
                    status: 'SHIPPED',
                    closed: false,
                    actorId: adminAId,
                });
            assert.strictEqual(staleSyncRes.status, 200);
            assert.strictEqual(staleSyncRes.body.data.status, 'closed');
            assert.strictEqual(staleSyncRes.body.data.assignedTo, courier2Id);

            // Delivery chat cannot be deleted even by participant
            const deleteDeliveryRes = await request(app)
                .delete(`/chats/${deliveryChatId}`)
                .set('Authorization', `Bearer ${customerToken}`);
            assert.strictEqual(deleteDeliveryRes.status, 403);
            // Admin cannot open self-support or pass non-string customerId array
            const staffSelfSupport = await request(app)
                .post('/chats/support')
                .set('Authorization', `Bearer ${adminAToken}`)
                .send({});
            assert.strictEqual(staffSelfSupport.status, 403);

            const arrayCustomerRes = await request(app)
                .post('/chats/support')
                .set('Authorization', `Bearer ${adminAToken}`)
                .send({ customerId: [customerId] });
            assert.strictEqual(arrayCustomerRes.status, 400);

            await new Promise((resolve) => io.close(resolve));
        } finally {
            // already closed above
        }
    });

    it('enforces order ownership on order-linked support chats, self-DM ban, senderName hydration, and delivery-only courier access', async () => {
        // Admin cannot DM themselves
        const selfDmRes = await request(app)
            .post('/chats/messages')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ receiverId: adminAId, content: 'Note to self' });
        assert.strictEqual(selfDmRes.status, 400);

        // Stranger cannot open support ticket linked to customer's order
        const foreignOrderSupportRes = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${strangerToken}`)
            .send({ orderId });
        assert.strictEqual(foreignOrderSupportRes.status, 403);

        // Customer CAN open support ticket linked to their own order
        const ownOrderSupportRes = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ orderId });
        assert.strictEqual(ownOrderSupportRes.status, 201);
        const ticketId = ownOrderSupportRes.body.data.id;

        await request(app)
            .post(`/chats/${ticketId}/messages`)
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ content: 'Where is my parcel?' });

        // Unclaimed admin inspecting ticket receives hydrated senderName on messages
        const inspectRes = await request(app)
            .get(`/chats/${ticketId}`)
            .set('Authorization', `Bearer ${adminAToken}`);
        assert.strictEqual(inspectRes.status, 200);
        assert.strictEqual(inspectRes.body.data.messages[0].senderName, 'Alice Customer');

        // Admins who are neither customer nor assigned courier cannot open delivery thread
        const adminDeliveryOpenRes = await request(app)
            .post(`/chats/delivery/order/${orderId}`)
            .set('Authorization', `Bearer ${adminAToken}`);
        assert.strictEqual(adminDeliveryOpenRes.status, 403);
    });

    it('enables bidirectional Admin <-> Delivery direct chats and staff-only groups while blocking cold Admin/Courier -> Customer outreach outside Order Details', async () => {
        // Courier cannot initiate a DM with a customer
        const courierCustomerOpen = await request(app)
            .post('/chats/conversations/open')
            .set('Authorization', `Bearer ${courier1Token}`)
            .send({ targetUserId: strangerId });
        assert.strictEqual(courierCustomerOpen.status, 403);

        const courierCustomerSend = await request(app)
            .post('/chats/messages')
            .set('Authorization', `Bearer ${courier1Token}`)
            .send({ receiverId: strangerId, content: 'Cold message to customer' });
        assert.strictEqual(courierCustomerSend.status, 403);

        // Courier CAN resolve & start a direct team chat with an Admin
        const draftTeamRes = await request(app)
            .post('/chats/conversations/open')
            .set('Authorization', `Bearer ${courier1Token}`)
            .send({ targetUserId: adminAId });
        assert.strictEqual(draftTeamRes.status, 200);
        assert.strictEqual(draftTeamRes.body.data.mode, 'direct_draft');

        const courierToAdminMsg = await request(app)
            .post('/chats/messages')
            .set('Authorization', `Bearer ${courier1Token}`)
            .send({ receiverId: adminAId, content: 'Customer phone unreachable at gate' });
        assert.strictEqual(courierToAdminMsg.status, 201);
        const teamChatId = courierToAdminMsg.body.data.chatId;

        // Admin resolving the same courier finds the existing direct thread and can reply
        const existingTeamRes = await request(app)
            .post('/chats/conversations/open')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ targetUserId: courier1Id });
        assert.strictEqual(existingTeamRes.status, 200);
        assert.strictEqual(existingTeamRes.body.data.mode, 'existing');
        assert.strictEqual(existingTeamRes.body.data.chatId, teamChatId);

        const adminReplyRes = await request(app)
            .post(`/chats/${teamChatId}/messages`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ content: 'Call dispatch extension 102' });
        assert.strictEqual(adminReplyRes.status, 201);

        // Admins CANNOT cold-open or cold-DM customers outside Order Details
        const adminColdOpenCust = await request(app)
            .post('/chats/conversations/open')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ targetUserId: customerId });
        assert.strictEqual(adminColdOpenCust.status, 403);

        const adminColdSendMsg = await request(app)
            .post('/chats/messages')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ receiverId: strangerId, content: 'Unsolicited cold ping' });
        assert.strictEqual(adminColdSendMsg.status, 403);

        const adminOrderlessSupport = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ customerId: strangerId });
        assert.strictEqual(adminOrderlessSupport.status, 403);

        const adminMissingCustomerId = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ orderId });
        assert.strictEqual(adminMissingCustomerId.status, 403);

        // Admin cannot pass a mismatched customerId for an order belonging to customerId
        const adminMismatchedOrderSupport = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ orderId, customerId: strangerId });
        assert.strictEqual(adminMismatchedOrderSupport.status, 403);

        // Admin CAN contact a customer explicitly via Order Details ({ orderId, customerId })
        const adminOrderSupportRes = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ orderId, customerId });
        assert.strictEqual(adminOrderSupportRes.status, 201);
        const orderSupportId = adminOrderSupportRes.body.data.id;
        assert.strictEqual(chatsStore.get(orderSupportId).type, 'support');
        assert.strictEqual(chatsStore.get(orderSupportId).orderId, orderId);
        assert.strictEqual(chatsStore.get(orderSupportId).createdBy, customerId);
        assert.strictEqual(chatsStore.get(orderSupportId).assignedTo, adminAId);

        const adminOrderMsg = await request(app)
            .post(`/chats/${orderSupportId}/messages`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ content: 'Confirming delivery address for your order' });
        assert.strictEqual(adminOrderMsg.status, 201);

        // Another admin cannot steal/reply inside that order support ticket without reassignment
        const adminBSupportAttempt = await request(app)
            .post(`/chats/${orderSupportId}/messages`)
            .set('Authorization', `Bearer ${adminBToken}`)
            .send({ content: 'Interfering reply' });
        assert.strictEqual(adminBSupportAttempt.status, 403);

        // Customer clicking Contact Support on the SAME order lands in that exact order support ticket
        const customerOrderSupportRes = await request(app)
            .post('/chats/support')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ orderId });
        assert.strictEqual(customerOrderSupportRes.status, 200);
        assert.strictEqual(customerOrderSupportRes.body.data.id, orderSupportId);

        // Group chats are strictly Store Staff only: creating or updating with a customer returns 403
        const groupWithCustomerRes = await request(app)
            .post('/chats/groups')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ users: [{ id: courier1Id }, { id: customerId }] });
        assert.strictEqual(groupWithCustomerRes.status, 403);

        const staffGroupRes = await request(app)
            .post('/chats/groups')
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ users: [{ id: adminBId }, { id: courier1Id }] });
        assert.strictEqual(staffGroupRes.status, 201);
        const groupId = staffGroupRes.body.data;

        const addCustomerToGroupRes = await request(app)
            .post(`/chats/groups/${groupId}/participants`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ users: [{ id: customerId }] });
        assert.strictEqual(addCustomerToGroupRes.status, 403);

        const addCourierToGroupRes = await request(app)
            .post(`/chats/groups/${groupId}/participants`)
            .set('Authorization', `Bearer ${adminAToken}`)
            .send({ users: [{ id: courier2Id }] });
        assert.strictEqual(addCourierToGroupRes.status, 200);
    });

    it('validates chat filters/cursors/lastSeen (400), scopes ConversationEvents to admins (latest 30 DESC), and avoids self-kick on reassign', async () => {
        const httpServer = http.createServer(app);
        const io = new Server(httpServer);
        const revokedEmissions = [];
        const origTo = io.to.bind(io);
        io.to = (room) => {
            const b = origTo(room);
            return {
                emit: (event, payload) => {
                    if (event === 'chat-access-revoked') {
                        revokedEmissions.push({ room, event, payload });
                    }
                    return b.emit(event, payload);
                },
            };
        };
        RealtimeService.init(io);

        try {
            const supportRes = await request(app)
                .post('/chats/support')
                .set('Authorization', `Bearer ${customerToken}`)
                .send({});
            assert.strictEqual(supportRes.status, 201);
            const ticketId = supportRes.body.data.id;

            // Seed >30 newer ConversationEvents with ascending timestamps to verify DESC limit 30 + reverse order
            const baseMs = Date.now() + 60_000;
            for (let i = 1; i <= 35; i += 1) {
                eventsStore.push({
                    id: `018f4a3e-62b1-7890-a234-5000000000${String(i).padStart(2, '0')}`,
                    chatId: ticketId,
                    actorId: adminAId,
                    eventType: `event_${i}`,
                    targetId: null,
                    createdAt: new Date(baseMs + i * 1000),
                });
            }

            // Validation checks: bogus chat type, non-ISO cursor "1", and invalid lastSeen
            const badTypeRes = await request(app)
                .get('/chats?type=bogus')
                .set('Authorization', `Bearer ${customerToken}`);
            assert.strictEqual(badTypeRes.status, 400);

            const badListCursorRes = await request(app)
                .get(`/chats?cursorLastSent=1&cursorId=${ticketId}`)
                .set('Authorization', `Bearer ${customerToken}`);
            assert.strictEqual(badListCursorRes.status, 400);

            const badDetailCursorRes = await request(app)
                .get(`/chats/${ticketId}?cursorCreatedAt=1&cursorId=${ticketId}`)
                .set('Authorization', `Bearer ${customerToken}`);
            assert.strictEqual(badDetailCursorRes.status, 400);

            const badViewRes = await request(app)
                .post(`/chats/${ticketId}/view`)
                .set('Authorization', `Bearer ${customerToken}`)
                .send({ lastSeen: '1' });
            assert.strictEqual(badViewRes.status, 400);

            // Customer sees empty events array (internal audit log hidden)
            const custDetailRes = await request(app)
                .get(`/chats/${ticketId}`)
                .set('Authorization', `Bearer ${customerToken}`);
            assert.strictEqual(custDetailRes.status, 200);
            assert.deepStrictEqual(custDetailRes.body.data.events, []);

            // Admin sees latest 30 events in chronological order
            const adminDetailRes = await request(app)
                .get(`/chats/${ticketId}`)
                .set('Authorization', `Bearer ${adminAToken}`);
            assert.strictEqual(adminDetailRes.status, 200);
            assert.strictEqual(adminDetailRes.body.data.events.length, 30);
            assert.strictEqual(adminDetailRes.body.data.events[0].eventType, 'event_6');
            assert.strictEqual(adminDetailRes.body.data.events[29].eventType, 'event_35');

            // Admin A claims then reassigns self -> Admin B: Admin A should NOT receive chat-access-revoked
            await request(app)
                .post(`/chats/support/${ticketId}/claim`)
                .set('Authorization', `Bearer ${adminAToken}`);

            const selfReassignRes = await request(app)
                .post(`/chats/support/${ticketId}/reassign`)
                .set('Authorization', `Bearer ${adminAToken}`)
                .send({ assigneeId: adminBId });
            assert.strictEqual(selfReassignRes.status, 200);
            assert.strictEqual(revokedEmissions.some((e) => e.room === `user_${adminAId}`), false);

            // Admin A reassigning Admin B's ticket away from Admin B DOES revoke Admin B's chat access
            const thirdPartyReassignRes = await request(app)
                .post(`/chats/support/${ticketId}/reassign`)
                .set('Authorization', `Bearer ${adminAToken}`)
                .send({ assigneeId: adminAId });
            assert.strictEqual(thirdPartyReassignRes.status, 200);
            assert.strictEqual(revokedEmissions.some((e) => e.room === `user_${adminBId}`), true);
            // Admin cannot open self-support or pass non-string customerId array
            const staffSelfSupport = await request(app)
                .post('/chats/support')
                .set('Authorization', `Bearer ${adminAToken}`)
                .send({});
            assert.strictEqual(staffSelfSupport.status, 403);

            const arrayCustomerRes = await request(app)
                .post('/chats/support')
                .set('Authorization', `Bearer ${adminAToken}`)
                .send({ customerId: [customerId] });
            assert.strictEqual(arrayCustomerRes.status, 400);

            await new Promise((resolve) => io.close(resolve));
        } finally {
            // already closed above
        }
    });
});
