const { describe, it, after } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const setupChatRoomHandlers = require('../../src/sockets/socketChatRoomHandlers');
const { setupPresenceHandler } = require('../../src/sockets/socketPresenceHandler');
const setupTypingHandler = require('../../src/sockets/socketTypingHandler');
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
});
