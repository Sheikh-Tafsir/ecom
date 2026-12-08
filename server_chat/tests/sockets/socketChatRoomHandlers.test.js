const { describe, it, after } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const setupChatRoomHandlers = require('../../src/sockets/socketChatRoomHandlers');
const { setupPresenceHandler } = require('../../src/sockets/socketPresenceHandler');
const setupTypingHandler = require('../../src/sockets/socketTypingHandler');
const ChatService = require('../../src/service/ChatService');
const CacheService = require('../../src/service/CacheService');
const RealtimeService = require('../../src/service/RealtimeService');
const PresenceService = require('../../src/service/PresenceService');
const RuntimeError = require('../../src/common/RuntimeError');
const {
    JOIN_CHAT_EVENT,
    LEAVE_CHAT_EVENT,
    PRESENCE_QUERY_EVENT,
    TYPING_EVENT,
} = require('../../src/sockets/socketEvents');
const sequelize = require('../../src/config/SequelizeConfig');
const RedisConfig = require('../../src/config/RedisConfig');

function createMockSocket() {
    const socket = new EventEmitter();
    socket.user = { id: '018f4a3e-62b1-7890-a234-56789abcdef1', name: 'Test User' };
    socket.rooms = new Set();
    socket.join = () => {};
    socket.leave = () => {};
    return socket;
}

describe('Socket Crash Safety Guards (F-11)', () => {
    after(async () => {
        try { await sequelize.close(); } catch {}
        try { RedisConfig.disconnect(); } catch {}
    });

    it('handles null payloads and non-function acks without throwing on room/presence/typing handlers', async () => {
        const socket = createMockSocket();
        setupChatRoomHandlers(null, socket);
        setupPresenceHandler(null, socket);
        setupTypingHandler(null, socket);

        for (const handler of socket.listeners(JOIN_CHAT_EVENT)) {
            await handler(null, 'not-a-function');
            await handler(undefined);
        }

        for (const handler of socket.listeners(LEAVE_CHAT_EVENT)) {
            handler(null, 'not-a-function');
            handler(undefined);
        }

        for (const handler of socket.listeners(PRESENCE_QUERY_EVENT)) {
            await handler(null, 'not-a-function');
            let ackResult = null;
            await handler(null, (res) => { ackResult = res; });
            assert.deepStrictEqual(ackResult, {});
        }

        for (const handler of socket.listeners(TYPING_EVENT)) {
            await handler(null);
            await handler(undefined);
        }
    });

    it('sanitizes non-RuntimeError errors in join-chat ack while preserving RuntimeError messages', async () => {
        const chatId = '018f4a3e-62b1-7890-a234-56789abcdef9';
        const socket = createMockSocket();
        const origCheckRoom = ChatService.checkChatRoomAccess;

        try {
            setupChatRoomHandlers(null, socket);

            ChatService.checkChatRoomAccess = async () => {
                throw new Error('SELECT * FROM chats -- raw SQL error');
            };
            const sanitizedAck = await new Promise((resolve) => {
                socket.emit(JOIN_CHAT_EVENT, { chatId }, resolve);
            });
            assert.strictEqual(sanitizedAck.error?.global, 'Internal server error');

            ChatService.checkChatRoomAccess = async () => {
                throw new RuntimeError(404, 'Not a participant of chat');
            };
            const domainAck = await new Promise((resolve) => {
                socket.emit(JOIN_CHAT_EVENT, { chatId }, resolve);
            });
            assert.strictEqual(domainAck.error?.global, 'Not a participant of chat');
        } finally {
            ChatService.checkChatRoomAccess = origCheckRoom;
        }
    });

    it('filters invalid UUIDs out of presence-query before calling PresenceService', async () => {
        const validUid1 = '018f4a3e-62b1-7890-a234-56789abcdef1';
        const validUid2 = '018f4a3e-62b1-7890-a234-56789abcdef2';
        const socket = createMockSocket();
        const origGetPresence = PresenceService.getUsersPresence;
        const queriedBatches = [];

        PresenceService.getUsersPresence = async (ids) => {
            queriedBatches.push(ids);
            return Object.fromEntries(ids.map((id) => [id, { online: true, lastSeen: null }]));
        };

        try {
            setupPresenceHandler(null, socket);

            const emptyAck = await new Promise((resolve) => {
                socket.emit(PRESENCE_QUERY_EVENT, { userIds: ['not-a-uuid', 123, null, '../bad'] }, resolve);
            });
            assert.deepStrictEqual(emptyAck, {});
            assert.strictEqual(queriedBatches.length, 0);

            const filteredAck = await new Promise((resolve) => {
                socket.emit(PRESENCE_QUERY_EVENT, {
                    userIds: ['bad-id', validUid1, validUid1, '12345', validUid2],
                }, resolve);
            });
            assert.deepStrictEqual(queriedBatches, [[validUid1, validUid2]]);
            assert.strictEqual(filteredAck[validUid1].online, true);
            assert.strictEqual(filteredAck[validUid2].online, true);
        } finally {
            PresenceService.getUsersPresence = origGetPresence;
        }
    });

    it('drops typing events for closed chats and unassigned admin support tickets', async () => {
        const chatId = '018f4a3e-62b1-7890-a234-56789abcdef8';
        const socket = createMockSocket();
        socket.user = {
            id: '018f4a3e-62b1-7890-a234-56789abcdef1',
            name: 'Admin User',
            permissions: ['admin:access'],
        };

        const origInRoom = RealtimeService.isSocketInChatRoom;
        const origBroadcast = RealtimeService.broadcastToChatExcept;
        const origCacheSet = CacheService.set;
        const origGetMeta = ChatService.getChatMetadata;
        const broadcasts = [];

        try {
            RealtimeService.isSocketInChatRoom = () => true;
            RealtimeService.broadcastToChatExcept = (...args) => broadcasts.push(args);
            CacheService.set = async () => 'OK';
            setupTypingHandler(null, socket);

            const [typingListener] = socket.listeners(TYPING_EVENT);

            ChatService.getChatMetadata = async () => ({ id: chatId, type: 'support', status: 'closed', assignedTo: socket.user.id });
            await typingListener({ chatId });

            ChatService.getChatMetadata = async () => ({ id: chatId, type: 'support', status: 'open', assignedTo: null });
            await typingListener({ chatId });

            assert.strictEqual(broadcasts.length, 0);

            ChatService.getChatMetadata = async () => ({ id: chatId, type: 'support', status: 'open', assignedTo: socket.user.id });
            await typingListener({ chatId });

            assert.strictEqual(broadcasts.length, 1);
        } finally {
            RealtimeService.isSocketInChatRoom = origInRoom;
            RealtimeService.broadcastToChatExcept = origBroadcast;
            CacheService.set = origCacheSet;
            ChatService.getChatMetadata = origGetMeta;
        }
    });
});
