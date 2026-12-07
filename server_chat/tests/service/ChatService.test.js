const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const ChatService = require('../../src/service/ChatService');
const UserService = require('../../src/service/UserService');
const BlockService = require('../../src/service/BlockService');
const MainServerClient = require('../../src/service/MainServerClient');
const RealtimeService = require('../../src/service/RealtimeService');
const { Chat, ChatParticipant, Message, MessageReceipt, ConversationEvent } = require('../../src/model');
const RedisConfig = require('../../src/config/RedisConfig');
const sequelize = require('../../src/config/SequelizeConfig');

describe('ChatService Unit Tests (Hydration & Decoupling)', () => {
    let originalChatParticipantFindAll;
    let originalChatParticipantFindOne;
    let originalChatFindAll;
    let originalChatFindByPk;
    let originalMessageFindAll;
    let originalGetUsersBatch;

    before(() => {
        originalChatParticipantFindAll = ChatParticipant.findAll;
        originalChatParticipantFindOne = ChatParticipant.findOne;
        originalChatFindAll = Chat.findAll;
        originalChatFindByPk = Chat.findByPk;
        originalMessageFindAll = Message.findAll;
        originalGetUsersBatch = UserService.getUsersBatch;
    });

    after(async () => {
        ChatParticipant.findAll = originalChatParticipantFindAll;
        ChatParticipant.findOne = originalChatParticipantFindOne;
        Chat.findAll = originalChatFindAll;
        Chat.findByPk = originalChatFindByPk;
        Message.findAll = originalMessageFindAll;
        UserService.getUsersBatch = originalGetUsersBatch;
        try {
            await sequelize.close();
        } catch (e) {}
        try {
            RedisConfig.disconnect();
        } catch (e) {}
    });

    it('findAllChatsByUserId hydrates participants from UserService without User model', async () => {
        const userId = 'user-me';
        const otherUserId = 'user-other';
        const chatId = 'chat-1';

        ChatParticipant.findAll = async () => [{ chatId }];

        Chat.findAll = async (options) => {
            // Verify that User model is NOT included
            const include = options.include || [];
            const participantInclude = include.find(i => i.as === 'Participants');
            assert.ok(participantInclude, 'Participants should be included');
            assert.strictEqual(participantInclude.include, undefined, 'User model must NOT be nested in Participants');

            return [
                {
                    id: chatId,
                    type: 'direct',
                    name: null,
                    image: null,
                    lastMessage: 'Hi there',
                    lastSent: new Date('2026-10-15T12:00:00Z'),
                    lastSenderId: otherUserId,
                    Participants: [
                        { userId: 'user-me', role: 'member', unreadMessage: 0 },
                        { userId: 'user-other', role: 'member', unreadMessage: 0 }
                    ],
                    get: function() { return this; }
                }
            ];
        };

        UserService.getUsersBatch = async (userIds, token) => {
            assert.ok(userIds.includes('user-me'));
            assert.ok(userIds.includes('user-other'));
            return {
                'user-me': { id: 'user-me', name: 'My Name', image: null },
                'user-other': { id: 'user-other', name: 'Other User', image: 'https://example.com/other.png' }
            };
        };

        const result = await ChatService.findAllChatsByUserId({}, userId, 'Bearer test-token');
        assert.strictEqual(result.chats.length, 1);
        const chat = result.chats[0];
        assert.strictEqual(chat.id, chatId);
        assert.strictEqual(chat.name, 'Other User');
        assert.strictEqual(chat.image, 'https://example.com/other.png');
        assert.strictEqual(chat.otherUserId, 'user-other');
        assert.strictEqual(chat.shortName, 'Other');

        const participants = chat.participants;
        assert.strictEqual(participants.length, 2);
        const otherP = participants.find(p => p.userId === 'user-other');
        assert.strictEqual(otherP.name, 'Other User');
        assert.strictEqual(otherP.image, 'https://example.com/other.png');
    });

    it('findDetailsChatById hydrates participants from UserService without User model', async () => {
        const userId = 'user-me';
        const otherUserId = 'user-other';
        const chatId = 'chat-2';

        ChatParticipant.findOne = async () => ({ role: 'member' });

        Chat.findByPk = async (id, options) => {
            const include = options.include || [];
            const participantInclude = include.find(i => i.as === 'Participants');
            assert.ok(participantInclude, 'Participants should be included');
            assert.strictEqual(participantInclude.include, undefined, 'User model must NOT be nested in Participants');

            return {
                id: chatId,
                type: 'direct',
                name: null,
                Participants: [
                    { userId: 'user-me', role: 'member' },
                    { userId: 'user-other', role: 'member' }
                ],
                get: function() { return this; }
            };
        };

        Message.findAll = async () => [
            { id: 'msg-1', chatId, senderId: otherUserId, content: 'Hello' }
        ];

        UserService.getUsersBatch = async (userIds, token) => {
            return {
                'user-me': { id: 'user-me', name: 'My Name', image: null },
                'user-other': { id: 'user-other', name: 'Other User', image: 'https://example.com/other.png' }
            };
        };

        const result = await ChatService.findDetailsChatById(chatId, {}, userId, 'Bearer test-token');
        assert.strictEqual(result.id, chatId);
        assert.strictEqual(result.name, 'Other User');
        assert.strictEqual(result.messages.length, 1);
        assert.strictEqual(result.messages[0].content, 'Hello');

        const otherP = result.participants.find(p => p.userId === 'user-other');
        assert.strictEqual(otherP.name, 'Other User');
        assert.strictEqual(otherP.image, 'https://example.com/other.png');
    });

    it('createGroup rejects if fewer than 2 users are provided', async () => {
        await assert.rejects(
            async () => ChatService.createGroup({ users: [{ id: 'user-2' }] }, { id: 'user-1', permissions: ['admin:access'] }),
            /Need at least 2 users/
        );
    });

    it('createGroup rejects missing permissions, non-string target IDs, and case-insensitive duplicates', async () => {
        await assert.rejects(
            async () => ChatService.createGroup({ users: [{ id: 'user-2' }, { id: 'user-3' }] }, { id: 'user-1' }),
            /Only administrators can create group chats/
        );

        await assert.rejects(
            async () => ChatService.createGroup(
                { users: [{ id: ['user-2'] }, { id: 'user-3' }] },
                { id: 'user-1', permissions: ['admin:access'] }
            ),
            /must be a string/
        );

        await assert.rejects(
            async () => ChatService.createGroup(
                {
                    users: [
                        { id: '018f4a3e-62b1-7890-a234-1000000000AA' },
                        { id: '018f4a3e-62b1-7890-a234-1000000000aa' },
                    ],
                },
                { id: 'user-1', permissions: ['admin:access'] }
            ),
            /Need at least 2 users/
        );
    });

    it('openOrReuseSupportChat rejects non-string customerId and staff self-support', async () => {
        await assert.rejects(
            async () => ChatService.openOrReuseSupportChat(
                { id: '018f4a3e-62b1-7890-a234-200000000001', permissions: ['admin:access'] },
                { customerId: ['018f4a3e-62b1-7890-a234-100000000001'] }
            ),
            /Invalid customerId format/
        );

        await assert.rejects(
            async () => ChatService.openOrReuseSupportChat(
                { id: '018f4a3e-62b1-7890-a234-200000000001', permissions: ['admin:access'] },
                {}
            ),
            /Store staff cannot open customer support conversations for themselves/
        );
    });

    it('createGroup rejects if any user is blocked', async () => {
        const originalIsBlocked = BlockService.isBlocked;
        BlockService.isBlocked = async (u1, u2) => u2 === 'user-blocked';

        try {
            await assert.rejects(
                async () => ChatService.createGroup(
                    { users: [{ id: 'user-2' }, { id: 'user-blocked' }] },
                    { id: 'user-1', permissions: ['admin:access'] }
                ),
                /Cannot create group — a blocked user is included/
            );
        } finally {
            BlockService.isBlocked = originalIsBlocked;
        }
    });

    it('updateGroup rejects if any user to add is blocked', async () => {
        const originalIsBlocked = BlockService.isBlocked;
        BlockService.isBlocked = async (u1, u2) => u2 === 'user-blocked';

        try {
            await assert.rejects(
                async () => ChatService.updateGroup(
                    { chatId: 'chat-1', users: [{ id: 'user-blocked' }] },
                    { id: 'user-1', permissions: ['admin:access'] }
                ),
                /Cannot add a blocked user to the group/
            );
        } finally {
            BlockService.isBlocked = originalIsBlocked;
        }
    });

    it('leaveOrDeleteChat removes user membership and deletes chat if empty', async () => {
        const origTransaction = sequelize.transaction;
        const origFindByPk = Chat.findByPk;
        const origDestroyParticipant = ChatParticipant.destroy;
        const origCountParticipant = ChatParticipant.count;
        const origDestroyChat = Chat.destroy;

        let destroyedChat = false;
        sequelize.transaction = async () => ({ commit: async () => {}, rollback: async () => {} });
        Chat.findByPk = async () => ({ id: 'chat-1', type: 'direct' });
        ChatParticipant.findOne = async () => ({ role: 'member' });
        ChatParticipant.destroy = async () => 1;
        ChatParticipant.count = async () => 0;
        Chat.destroy = async () => {
            destroyedChat = true;
            return 1;
        };

        try {
            const result = await ChatService.leaveOrDeleteChat('chat-1', 'user-1');
            assert.strictEqual(result.chatId, 'chat-1');
            assert.strictEqual(result.deleted, true);
            assert.strictEqual(destroyedChat, true);
        } finally {
            sequelize.transaction = origTransaction;
            Chat.findByPk = origFindByPk;
            ChatParticipant.destroy = origDestroyParticipant;
            ChatParticipant.count = origCountParticipant;
            Chat.destroy = origDestroyChat;
        }
    });

    it('isValidIsoTimestamp validates strict ISO-8601 timestamps and rejects non-ISO strings like "1"', () => {
        assert.strictEqual(ChatService.isValidIsoTimestamp('2026-12-07T03:52:51Z'), true);
        assert.strictEqual(ChatService.isValidIsoTimestamp('2026-12-07T03:52:51.123Z'), true);
        assert.strictEqual(ChatService.isValidIsoTimestamp('2026-12-07T03:52:51.123456789+06:00'), true);

        assert.strictEqual(ChatService.isValidIsoTimestamp('1'), false);
        assert.strictEqual(ChatService.isValidIsoTimestamp('12345'), false);
        assert.strictEqual(ChatService.isValidIsoTimestamp('2026-12-07'), false);
        assert.strictEqual(ChatService.isValidIsoTimestamp('2026-02-30T00:00:00Z'), false);
        assert.strictEqual(ChatService.isValidIsoTimestamp('not-a-date'), false);
        assert.strictEqual(ChatService.isValidIsoTimestamp(12345), false);
        assert.strictEqual(ChatService.isValidIsoTimestamp(null), false);
    });

    it('createGroup extracts userId from objects or strings, passes ignoreDuplicates, enforces staff roles, and buildGroupName is null-safe', async () => {
        const origTx = sequelize.transaction;
        const origIsBlocked = BlockService.isBlocked;
        const origFetchAccess = MainServerClient.fetchUserAccess;
        const origChatCreate = Chat.create;
        const origBulkCreate = ChatParticipant.bulkCreate;

        let capturedRows = null;
        let capturedBulkOpts = null;

        sequelize.transaction = async () => ({ commit: async () => {}, rollback: async () => {} });
        BlockService.isBlocked = async () => false;
        MainServerClient.fetchUserAccess = async (uid) => ({
            id: uid,
            name: uid === '018f4a3e-62b1-7890-a234-56789abcdef2' ? 'Staff Two' : 'Courier Three',
            active: true,
            permissions: uid === '018f4a3e-62b1-7890-a234-56789abcdef2'
                ? ['admin:access']
                : ['delivery_man:access'],
        });
        Chat.create = async (data) => ({ ...data });
        ChatParticipant.bulkCreate = async (rows, opts) => {
            capturedRows = rows;
            capturedBulkOpts = opts;
            return rows;
        };

        try {
            assert.strictEqual(ChatService.buildGroupName({}, ['uid-1', { id: 'uid-2' }]), 'Group');
            assert.strictEqual(ChatService.buildGroupName({ name: 'Alice Smith' }, ['uid-1', { name: 'Bob Lee' }]), 'Alice, Bob');

            const u2 = '018f4a3e-62b1-7890-a234-56789abcdef2';
            const u3 = '018f4a3e-62b1-7890-a234-56789abcdef3';
            const res = await ChatService.createGroup(
                { users: [u2, { userId: u3 }] },
                { id: '018f4a3e-62b1-7890-a234-56789abcdef1', permissions: ['admin:access'] }
            );
            assert.ok(res.chatId);
            assert.strictEqual(capturedBulkOpts.ignoreDuplicates, true);
            assert.deepStrictEqual(
                capturedRows.map((r) => r.userId),
                ['018f4a3e-62b1-7890-a234-56789abcdef1', u2, u3]
            );
        } finally {
            sequelize.transaction = origTx;
            BlockService.isBlocked = origIsBlocked;
            MainServerClient.fetchUserAccess = origFetchAccess;
            Chat.create = origChatCreate;
            ChatParticipant.bulkCreate = origBulkCreate;
        }
    });

    it('createGroup and updateGroup reject customers, inactive accounts, and duplicate/self-only lists', async () => {
        const origIsBlocked = BlockService.isBlocked;
        const origFetchAccess = MainServerClient.fetchUserAccess;

        const adminActor = { id: 'admin-1', permissions: ['admin:access'] };
        BlockService.isBlocked = async () => false;
        MainServerClient.fetchUserAccess = async (uid) => {
            if (uid === 'cust-1') {
                return { id: 'cust-1', name: 'Customer', active: true, permissions: ['user:access'] };
            }
            if (uid === 'inactive-1') {
                return { id: 'inactive-1', name: 'Banned Staff', active: false, permissions: ['delivery_man:access'] };
            }
            if (uid === 'staff-1' || uid === 'staff-2') {
                return { id: uid, name: uid, active: true, permissions: ['delivery_man:access'] };
            }
            return null;
        };

        try {
            await assert.rejects(
                async () => ChatService.createGroup({ users: ['admin-1', 'staff-1', { id: 'staff-1' }] }, adminActor),
                /Need at least 2 users/
            );

            await assert.rejects(
                async () => ChatService.createGroup({ users: ['staff-1', 'cust-1'] }, adminActor),
                (err) => err.status === 403 && /store staff/i.test(err.message)
            );

            await assert.rejects(
                async () => ChatService.createGroup({ users: ['staff-1', 'inactive-1'] }, adminActor),
                (err) => err.status === 404
            );

            await assert.rejects(
                async () => ChatService.updateGroup({ chatId: 'chat-1', users: ['cust-1'] }, adminActor),
                (err) => err.status === 403 && /store staff/i.test(err.message)
            );
        } finally {
            BlockService.isBlocked = origIsBlocked;
            MainServerClient.fetchUserAccess = origFetchAccess;
        }
    });

    it('openOrReuseSupportChat recovers from unique constraint race using fresh locked retryTx and reconciles atomically', async () => {
        const customerId = '018f4a3e-62b1-7890-a234-100000000001';
        const adminId = '018f4a3e-62b1-7890-a234-200000000001';
        const orderId = '018f4a3e-62b1-7890-a234-400000000001';
        const chatId = '018f4a3e-62b1-7890-a234-900000000001';

        const origTx = sequelize.transaction;
        const origFetchAccess = MainServerClient.fetchUserAccess;
        const origFetchOrderParticipants = MainServerClient.fetchOrderDeliveryParticipants;
        const origChatFindOne = Chat.findOne;
        const origChatCreate = Chat.create;
        const origChatUpdate = Chat.update;
        const origChatFindByPk = Chat.findByPk;
        const origPartFindOne = ChatParticipant.findOne;
        const origPartFindOrCreate = ChatParticipant.findOrCreate;
        const origMsgFindAll = Message.findAll;
        const origEventCreate = ConversationEvent.create;
        const origEventFindAll = ConversationEvent.findAll;
        const origNotifyQueue = RealtimeService.notifySupportQueueUpdated;
        const origGetUsersBatch = UserService.getUsersBatch;

        const txLog = [];
        let txCounter = 0;
        let findOneCall = 0;
        const retryFindOneOpts = [];
        const participantTxRefs = [];
        const eventsCreated = [];

        const existingChatRecord = {
            id: chatId,
            type: 'support',
            status: 'open',
            createdBy: customerId,
            assignedTo: null,
            orderId,
            Participants: [{ userId: customerId, role: 'member' }],
            get: function () { return this; },
        };

        sequelize.transaction = async () => {
            txCounter += 1;
            const id = txCounter;
            return {
                id,
                LOCK: { UPDATE: 'UPDATE' },
                commit: async () => { txLog.push(`commit:${id}`); },
                rollback: async () => { txLog.push(`rollback:${id}`); },
            };
        };
        MainServerClient.fetchUserAccess = async () => ({ id: customerId, active: true, permissions: [] });
        MainServerClient.fetchOrderDeliveryParticipants = async () => ({
            orderId,
            customerId,
            customerName: 'Customer',
            deliveryManId: null,
            deliveryManName: null,
            status: 'ACCEPTED',
            deliveryChatClosed: false,
        });
        Chat.findOne = async (opts) => {
            findOneCall += 1;
            if (findOneCall === 1) return null;
            retryFindOneOpts.push(opts);
            return existingChatRecord;
        };
        Chat.create = async () => {
            const err = new Error('duplicate');
            err.name = 'SequelizeUniqueConstraintError';
            err.original = { code: '23505' };
            throw err;
        };
        Chat.update = async (updates, opts) => {
            assert.strictEqual(opts.transaction?.id, 2);
            existingChatRecord.assignedTo = updates.assignedTo;
            return [1];
        };
        ChatParticipant.findOrCreate = async ({ where, defaults, transaction }) => {
            participantTxRefs.push({ userId: where.userId, txId: transaction?.id });
            return [{ ...defaults, update: async () => {} }, true];
        };
        ConversationEvent.create = async (data, opts) => {
            eventsCreated.push({ eventType: data.eventType, txId: opts?.transaction?.id });
            return data;
        };
        ConversationEvent.findAll = async () => [];
        ChatParticipant.findOne = async () => ({ role: 'admin' });
        Chat.findByPk = async () => existingChatRecord;
        Message.findAll = async () => [];
        UserService.getUsersBatch = async () => ({});
        RealtimeService.notifySupportQueueUpdated = () => true;

        try {
            const res = await ChatService.openOrReuseSupportChat(
                { id: adminId, name: 'Admin', permissions: ['admin:access'] },
                { orderId, customerId }
            );
            assert.strictEqual(res.created, false);
            assert.strictEqual(res.chat.assignedTo, adminId);
            assert.deepStrictEqual(txLog, ['rollback:1', 'commit:2']);
            assert.strictEqual(retryFindOneOpts[0].transaction.id, 2);
            assert.strictEqual(retryFindOneOpts[0].lock, 'UPDATE');
            assert.deepStrictEqual(participantTxRefs, [
                { userId: customerId, txId: 2 },
                { userId: adminId, txId: 2 },
            ]);
            assert.deepStrictEqual(eventsCreated, [{ eventType: 'support_claimed', txId: 2 }]);
        } finally {
            sequelize.transaction = origTx;
            MainServerClient.fetchUserAccess = origFetchAccess;
            MainServerClient.fetchOrderDeliveryParticipants = origFetchOrderParticipants;
            Chat.findOne = origChatFindOne;
            Chat.create = origChatCreate;
            Chat.update = origChatUpdate;
            Chat.findByPk = origChatFindByPk;
            ChatParticipant.findOne = origPartFindOne;
            ChatParticipant.findOrCreate = origPartFindOrCreate;
            Message.findAll = origMsgFindAll;
            ConversationEvent.create = origEventCreate;
            ConversationEvent.findAll = origEventFindAll;
            RealtimeService.notifySupportQueueUpdated = origNotifyQueue;
            UserService.getUsersBatch = origGetUsersBatch;
        }
    });

    it('syncDeliveryChat recovers from unique constraint race in retryTx, evicts tracking room, and backfills closedBy', async () => {
        const orderId = '018f4a3e-62b1-7890-a234-400000000001';
        const customerId = '018f4a3e-62b1-7890-a234-100000000001';
        const courier1Id = '018f4a3e-62b1-7890-a234-300000000001';
        const courier2Id = '018f4a3e-62b1-7890-a234-300000000002';
        const adminId = '018f4a3e-62b1-7890-a234-200000000001';
        const chatId = '018f4a3e-62b1-7890-a234-900000000002';

        const origTx = sequelize.transaction;
        const origChatFindOne = Chat.findOne;
        const origChatCreate = Chat.create;
        const origPartFindAll = ChatParticipant.findAll;
        const origPartDestroy = ChatParticipant.destroy;
        const origPartFindOrCreate = ChatParticipant.findOrCreate;
        const origPartIncrement = ChatParticipant.increment;
        const origMessageCreate = Message.create;
        const origReceiptBulkCreate = MessageReceipt.bulkCreate;
        const origEventCreate = ConversationEvent.create;
        const origRevokeChat = RealtimeService.revokeChatAccess;
        const origRevokeOrder = RealtimeService.revokeOrderTrackingAccess;
        const origNotifyLifecycle = RealtimeService.notifyChatLifecycleUpdated;
        const origNotifyMessageSent = RealtimeService.notifyMessageSent;

        const txLog = [];
        let txCounter = 0;
        let findOneCount = 0;
        const retryOpts = [];
        const revokedChatCalls = [];
        const revokedOrderCalls = [];
        const createdMessages = [];
        const emittedSystemNotices = [];

        const existingDeliveryChat = {
            id: chatId,
            type: 'delivery',
            status: 'open',
            orderId,
            createdBy: customerId,
            assignedTo: courier1Id,
            closedAt: null,
            closedBy: null,
            update: async function (updates, opts) {
                assert.strictEqual(opts.transaction?.id, 2);
                Object.assign(this, updates);
                return this;
            },
        };

        sequelize.transaction = async () => {
            txCounter += 1;
            const id = txCounter;
            return {
                id,
                LOCK: { UPDATE: 'UPDATE' },
                commit: async () => { txLog.push(`commit:${id}`); },
                rollback: async () => { txLog.push(`rollback:${id}`); },
            };
        };
        Chat.findOne = async (opts) => {
            findOneCount += 1;
            if (findOneCount === 1) return null;
            retryOpts.push(opts);
            return existingDeliveryChat;
        };
        Chat.create = async () => {
            const err = new Error('duplicate');
            err.name = 'SequelizeUniqueConstraintError';
            err.original = { code: '23505' };
            throw err;
        };
        ChatParticipant.findAll = async () => [{ userId: customerId }, { userId: courier1Id }];
        ChatParticipant.destroy = async () => 1;
        ChatParticipant.findOrCreate = async ({ defaults }) => [defaults, true];
        ChatParticipant.increment = async () => [1];
        Message.create = async (data) => {
            const msg = { ...data, createdAt: new Date('2026-12-07T02:00:00Z') };
            createdMessages.push(msg);
            return msg;
        };
        MessageReceipt.bulkCreate = async (rows) => rows;
        ConversationEvent.create = async (data) => data;
        RealtimeService.revokeChatAccess = (cid, uid, reason) => {
            revokedChatCalls.push({ cid, uid, reason });
            return true;
        };
        RealtimeService.revokeOrderTrackingAccess = (oid, uid, reason) => {
            revokedOrderCalls.push({ oid, uid, reason });
            return true;
        };
        RealtimeService.notifyChatLifecycleUpdated = () => {};
        RealtimeService.notifyMessageSent = (cid, msg, participants) => {
            emittedSystemNotices.push({ cid, msg, participants });
        };

        try {
            const syncRes = await ChatService.syncDeliveryChat({
                orderId,
                customerId,
                deliveryManId: courier2Id,
                deliveryManName: 'Courier Two',
                previousDeliveryManId: courier1Id,
                actorId: adminId,
            });
            assert.strictEqual(syncRes.assignedTo, courier2Id);
            assert.deepStrictEqual(syncRes.revokedUserIds, [courier1Id]);
            assert.deepStrictEqual(txLog, ['rollback:1', 'commit:2']);
            assert.strictEqual(retryOpts[0].transaction.id, 2);
            assert.strictEqual(retryOpts[0].lock, 'UPDATE');
            assert.deepStrictEqual(revokedChatCalls, [{ cid: chatId, uid: courier1Id, reason: 'delivery_reassigned' }]);
            assert.deepStrictEqual(revokedOrderCalls, [{ oid: orderId, uid: courier1Id, reason: 'delivery_reassigned' }]);
            assert.strictEqual(createdMessages.length, 1);
            assert.strictEqual(createdMessages[0].senderId, null);
            assert.strictEqual(createdMessages[0].contentType, 'system');
            assert.match(createdMessages[0].content, new RegExp(`/orders/${orderId}`));
            assert.strictEqual(emittedSystemNotices.length, 1);

            // Now simulate chat already closed by Redis (closedAt set, closedBy null), followed by HTTP backfill with actorId
            existingDeliveryChat.status = 'closed';
            existingDeliveryChat.closedAt = new Date('2026-12-07T01:00:00Z');
            existingDeliveryChat.closedBy = null;
            existingDeliveryChat.update = async function (updates) {
                Object.assign(this, updates);
                return this;
            };
            Chat.findOne = async () => existingDeliveryChat;

            await ChatService.syncDeliveryChat({
                orderId,
                customerId,
                deliveryManId: courier2Id,
                closed: true,
                actorId: courier2Id,
            });
            assert.strictEqual(existingDeliveryChat.closedBy, courier2Id);
            assert.strictEqual(createdMessages.length, 1);
        } finally {
            sequelize.transaction = origTx;
            Chat.findOne = origChatFindOne;
            Chat.create = origChatCreate;
            ChatParticipant.findAll = origPartFindAll;
            ChatParticipant.destroy = origPartDestroy;
            ChatParticipant.findOrCreate = origPartFindOrCreate;
            ChatParticipant.increment = origPartIncrement;
            Message.create = origMessageCreate;
            MessageReceipt.bulkCreate = origReceiptBulkCreate;
            ConversationEvent.create = origEventCreate;
            RealtimeService.revokeChatAccess = origRevokeChat;
            RealtimeService.revokeOrderTrackingAccess = origRevokeOrder;
            RealtimeService.notifyChatLifecycleUpdated = origNotifyLifecycle;
            RealtimeService.notifyMessageSent = origNotifyMessageSent;
        }
    });
});
