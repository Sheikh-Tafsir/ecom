const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const { sendMessage, processAndSendMessage } = require('../../src/service/MessageService');
const RateLimiterService = require('../../src/service/RateLimiterService');
const BlockService = require('../../src/service/BlockService');
const RealtimeService = require('../../src/service/RealtimeService');
const sequelize = require('../../src/config/SequelizeConfig');
const { ChatParticipant, Chat, Message, MessageReceipt } = require('../../src/model');

describe('MessageService Authorization', () => {
    let testChat;
    let isDbConnected = false;
    const testChatId = '018f4a3e-62b1-7890-a234-56789abcdef0';
    const validUserId = '018f4a3e-62b1-7890-a234-56789abcdef1';
    const maliciousUserId = '018f4a3e-62b1-7890-a234-56789abcdef2';

    before(async () => {
        try {
            await sequelize.authenticate();
            isDbConnected = true;
            testChat = await Chat.create({ type: 'group', name: 'Security Test Room' });
            await ChatParticipant.create({ chatId: testChat.id, userId: validUserId, role: 'member' });
        } catch (e) {
            isDbConnected = false;
            // Stub for unit testing when DB is unavailable
            testChat = { id: testChatId, type: 'group', name: 'Security Test Room' };

            const mockTransaction = {
                commit: async () => {},
                rollback: async () => {}
            };
            sequelize.transaction = async () => mockTransaction;

            ChatParticipant.findOne = async ({ where }) => {
                if (where.chatId === testChat.id && where.userId === validUserId) {
                    return { role: 'member' };
                }
                return null;
            };

            Chat.findByPk = async (id) => {
                if (id === testChat.id) {
                    return {
                        id: testChat.id,
                        update: async () => {}
                    };
                }
                return null;
            };

            Message.create = async (data) => data;
            ChatParticipant.increment = async () => [1];
            ChatParticipant.findAll = async () => [{ userId: validUserId }];
            MessageReceipt.bulkCreate = async (receipts) => receipts;
        }
    });

    after(async () => {
        try {
            if (isDbConnected && testChat) {
                await ChatParticipant.destroy({ where: { chatId: testChat.id } });
                await Chat.destroy({ where: { id: testChat.id } });
            }
        } catch (e) {
            // Ignore cleanup errors
        }
        try {
            await sequelize.close();
        } catch (e) {}
        try {
            const RedisConfig = require('../../src/config/RedisConfig');
            RedisConfig.disconnect();
        } catch (e) {}
    });

    it('should prevent user from sending message to a room they do not belong to', async () => {
        const body = {
            chatId: testChat.id,
            content: 'I should not be able to send this',
            contentType: 'text'
        };

        await assert.rejects(
            async () => sendMessage(maliciousUserId, body),
            /Not a participant/
        );
    });

    it('should allow participant to send message', async () => {
        const body = {
            chatId: testChat.id,
            content: 'Hello World',
            contentType: 'text'
        };

        const result = await sendMessage(validUserId, body);
        assert.strictEqual(result.message.chatId, testChat.id);
        assert.strictEqual(result.message.senderId, validUserId);
    });

    it('passes transaction to participant lookup inside sendMessage (F-14)', async () => {
        const origTransaction = sequelize.transaction;
        const origChatFindByPk = Chat.findByPk;
        const origPartFindOne = ChatParticipant.findOne;
        const origPartFindAll = ChatParticipant.findAll;
        const origPartIncrement = ChatParticipant.increment;
        const origMessageCreate = Message.create;
        const origBulkCreate = MessageReceipt.bulkCreate;

        const fakeTx = { commit: async () => {}, rollback: async () => {} };
        let capturedFindAllOptions = null;

        try {
            sequelize.transaction = async () => fakeTx;
            ChatParticipant.findOne = async () => ({ role: 'member' });
            Chat.findByPk = async () => ({ id: testChat.id, update: async () => {} });
            Message.create = async (data) => data;
            ChatParticipant.increment = async () => [1];
            ChatParticipant.findAll = async (opts) => {
                capturedFindAllOptions = opts;
                return [{ userId: validUserId }, { userId: maliciousUserId }];
            };
            MessageReceipt.bulkCreate = async (rows) => rows;

            await sendMessage(validUserId, {
                chatId: testChat.id,
                content: 'Transaction check',
                contentType: 'text',
            });

            assert.strictEqual(capturedFindAllOptions?.transaction, fakeTx);
        } finally {
            sequelize.transaction = origTransaction;
            Chat.findByPk = origChatFindByPk;
            ChatParticipant.findOne = origPartFindOne;
            ChatParticipant.findAll = origPartFindAll;
            ChatParticipant.increment = origPartIncrement;
            Message.create = origMessageCreate;
            MessageReceipt.bulkCreate = origBulkCreate;
        }
    });

    it('enforces chatId block check even when an unblocked receiverId is supplied (F-28)', async () => {
        const origIsRateLimited = RateLimiterService.isMessageRateLimited;
        const origIsBlocked = BlockService.isBlocked;
        const origChatFindByPk = Chat.findByPk;
        const origPartFindAll = ChatParticipant.findAll;
        const origNotify = RealtimeService.notifyMessageSent;

        const blockedOtherId = '018f4a3e-62b1-7890-a234-56789abcdef9';
        const unblockedDecoyId = '018f4a3e-62b1-7890-a234-56789abcdef8';
        const checkedPairs = [];

        try {
            RateLimiterService.isMessageRateLimited = async () => false;
            Chat.findByPk = async () => ({ id: testChat.id, type: 'direct', update: async () => {} });
            ChatParticipant.findAll = async () => [{ userId: validUserId }, { userId: blockedOtherId }];
            BlockService.isBlocked = async (u1, u2) => {
                checkedPairs.push([u1, u2]);
                return u2 === blockedOtherId;
            };
            RealtimeService.notifyMessageSent = () => {};

            await assert.rejects(
                () => processAndSendMessage(
                    { id: validUserId, name: 'Valid' },
                    {
                        chatId: testChat.id,
                        receiverId: unblockedDecoyId,
                        content: 'Bypass attempt',
                        contentType: 'text',
                    }
                ),
                /user is blocked/
            );

            assert.deepStrictEqual(checkedPairs, [[validUserId, blockedOtherId]]);
        } finally {
            RateLimiterService.isMessageRateLimited = origIsRateLimited;
            BlockService.isBlocked = origIsBlocked;
            Chat.findByPk = origChatFindByPk;
            ChatParticipant.findAll = origPartFindAll;
            RealtimeService.notifyMessageSent = origNotify;
        }
    });
});
