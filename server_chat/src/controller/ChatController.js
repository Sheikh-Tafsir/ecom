const express = require('express');
const AsyncHandler = require('../middleware/AsyncHandler');

const AuthenticationMiddleware = require('../middleware/AuthenticationMiddleware');
const AuthorizationMiddleware = require('../middleware/AuthorizationMiddleware');
const InternalAuthMiddleware = require('../middleware/InternalAuthMiddleware');
const { userApiLimiter } = require('../middleware/RateLimitMiddleware');
const ValidateUuidParams = require('../middleware/ValidateUuidParams');
const { Permission } = require('../utils/Enum');

const ChatService = require('../service/ChatService');
const BlockService = require('../service/BlockService');
const MessageService = require('../service/MessageService');
const RealtimeService = require('../service/RealtimeService');
const RuntimeError = require('../common/RuntimeError');
const { isValidUuid } = require('../utils/UuidUtils');
const {FOUND, SENT, DELETED, UPDATED} = require("../utils/Messages");
const {ok, created} = require("../utils/ResponseUtils");

const router = express.Router();

// Internal machine-to-machine lifecycle synchronization from Main Server
router.post('/internal/delivery/sync', InternalAuthMiddleware, AsyncHandler(async (req, res) => {
    const data = await ChatService.syncDeliveryChat(req.body || {});
    ok(res, { message: UPDATED, data });
}));

router.use(AuthenticationMiddleware, userApiLimiter);

const extractIdempotencyKey = (req) => {
    const headerKey = req.header('Idempotency-Key');
    if (headerKey && !isValidUuid(headerKey)) {
        throw new RuntimeError(400, 'Idempotency-Key must be a valid UUID.');
    }
    return headerKey || undefined;
};

const validateParticipantUuids = (users) => {
    if (!Array.isArray(users)) return;
    for (const u of users) {
        const targetId = typeof u === 'object' && u ? (u.id ?? u.userId) : u;
        if (typeof targetId !== 'string' || !targetId.trim() || !isValidUuid(targetId.trim())) {
            throw new RuntimeError(400, 'All participants must have a valid UUID.');
        }
    }
};

/**
 * @swagger
 * components:
 *   schemas:
 *     Participant:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *         image:
 *           type: string
 *         role:
 *           type: string
 *     Chat:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         type:
 *           type: string
 *           enum: [direct, group, support, delivery]
 *         name:
 *           type: string
 *         image:
 *           type: string
 *         lastMessage:
 *           type: string
 *         lastSent:
 *           type: string
 *           format: date-time
 *         unreadMessage:
 *           type: integer
 *         participants:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Participant'
 *     Message:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         chatId:
 *           type: string
 *           format: uuid
 *         content:
 *           type: string
 *         contentType:
 *           type: string
 *           enum: [text, image, file]
 *         senderId:
 *           type: string
 *           format: uuid
 *         createdAt:
 *           type: string
 *           format: date-time
 *     Pagination:
 *       type: object
 *       properties:
 *         hasMore:
 *           type: boolean
 *         nextCursor:
 *           type: string
 *           format: uuid
 *         limit:
 *           type: integer
 */

// /chats

/**
 * @swagger
 * /chats:
 *   get:
 *     summary: Get all chats for the authenticated user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [direct, group, support, delivery]
 *         description: Filter chats by type
 *       - in: query
 *         name: cursorLastSent
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Pagination cursor (lastSent of the last chat in previous page)
 *       - in: query
 *         name: cursorId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Pagination cursor (id of the last chat in previous page)
 *     responses:
 *       200:
 *         description: A list of chats
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     chats:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Chat'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
 */
router.get("", AsyncHandler(async (req, res) => {
    const data = await ChatService.findAllChatsByUserId(req?.query, req.user?.id, req.headers.authorization);
    ok(res, {message: FOUND, data})
}));

// ==================== Support Queue (Stage 1) ====================

router.post('/conversations/open', AsyncHandler(async (req, res) => {
    const data = await ChatService.openDirectOrSupportTarget(
        req.user,
        req.body?.targetUserId,
        req.headers.authorization
    );
    ok(res, { message: FOUND, data });
}));

router.post('/support', AsyncHandler(async (req, res) => {
    const result = await ChatService.openOrReuseSupportChat(
        req.user,
        {
            orderId: req.body?.orderId ?? null,
            customerId: req.body?.customerId ?? null,
        },
        req.headers.authorization
    );
    const respond = result.created ? created : ok;
    respond(res, { message: result.created ? 'Support conversation opened' : FOUND, data: result.chat });
}));

router.get(
    '/support/inbox',
    AuthorizationMiddleware.requireAny(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.findSupportInbox(req.query, req.user, req.headers.authorization);
        ok(res, { message: FOUND, data });
    })
);

router.post(
    '/support/:id/claim',
    AuthorizationMiddleware.requireAny(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS),
    ValidateUuidParams('id'),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.claimSupportChat(req.params.id, req.user, req.headers.authorization);
        ok(res, { message: 'Support conversation claimed', data });
    })
);

router.post(
    '/support/:id/reassign',
    AuthorizationMiddleware.requireAny(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS),
    ValidateUuidParams('id'),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.reassignSupportChat(
            req.params.id,
            req.body?.assigneeId,
            req.user,
            req.headers.authorization
        );
        ok(res, { message: 'Support conversation reassigned', data });
    })
);

router.post(
    '/support/:id/close',
    ValidateUuidParams('id'),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.closeSupportChat(req.params.id, req.user, req.headers.authorization);
        ok(res, { message: 'Support conversation closed', data });
    })
);

router.post(
    '/support/:id/reopen',
    AuthorizationMiddleware.requireAny(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS),
    ValidateUuidParams('id'),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.reopenSupportChat(req.params.id, req.user, req.headers.authorization);
        ok(res, { message: 'Support conversation reopened', data });
    })
);

// ==================== Order Delivery Threads (Stage 2) ====================

router.post(
    '/delivery/order/:orderId',
    ValidateUuidParams('orderId'),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.openOrSyncDeliveryChatForOrder(
            req.params.orderId,
            req.user,
            req.headers.authorization
        );
        ok(res, { message: FOUND, data });
    })
);

/**
 * @swagger
 * /chats/{id}:
 *   get:
 *     summary: Get detailed chat information including messages
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The chat ID
 *       - in: query
 *         name: cursorCreatedAt
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Pagination cursor (createdAt of the last message in previous page)
 *       - in: query
 *         name: cursorId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Pagination cursor (id of the last message in previous page)
 *       - in: query
 *         name: afterId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Forward pagination cursor — returns messages with id greater than this value (used for fetching missed messages after reconnect)
 *     responses:
 *       200:
 *         description: Chat details and messages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     type:
 *                       type: string
 *                     name:
 *                       type: string
 *                     participants:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Participant'
 *                     messages:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Message'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
 *       404:
 *         description: Chat not found or user is not a participant
 */
router.get("/:id", ValidateUuidParams('id'), AsyncHandler(async (req, res) => {
    const data = await ChatService.findDetailsChatById(
        req.params?.id,
        req?.query,
        req.user?.id,
        req.headers.authorization,
        req.user
    );
    ok(res, {message: FOUND, data})
}));

/**
 * @swagger
 * /chats/{id}/view:
 *   post:
 *     summary: Mark messages in a chat as seen
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The chat ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               lastSeen:
 *                 type: string
 *                 format: date-time
 *                 description: Timestamp of the last seen message
 *     responses:
 *       201:
 *         description: Successfully marked as seen
 *       403:
 *         description: Not a participant of the chat
 */
router.post("/:id/view", ValidateUuidParams('id'), AsyncHandler(async (req, res) => {
    const chatId = req.params?.id;
    const userId = req.user?.id;
    const seenAt = await ChatService.seenChatMessage(chatId, req.body, userId);

    RealtimeService.notifyMessagesSeen(chatId, userId, seenAt || req.body?.lastSeen);

    ok(res, {message: 'Messages marked as seen'});
}));

// ==================== Send Message (HTTP) ====================

/**
 * @swagger
 * /chats/{id}/messages:
 *   post:
 *     summary: Send a message in an existing chat via HTTP
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The chat ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *               contentType:
 *                 type: string
 *                 enum: [text, image, file]
 *                 default: text
 *               tempId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       400:
 *         description: Empty message or exceeds limit
 *       403:
 *         description: User is blocked or not a participant
 *       429:
 *         description: Rate limit exceeded
 */
router.post("/:id/messages", ValidateUuidParams('id'), AsyncHandler(async (req, res) => {
    const clientId = extractIdempotencyKey(req);
    const payload = { ...req.body, chatId: req.params.id };
    delete payload.receiverId;
    if (clientId) {
        payload.clientId = clientId;
    }

    const messageData = await MessageService.processAndSendMessage(
        req.user,
        payload
    );
    const respond = messageData?._isDuplicate ? ok : created;
    respond(res, { message: SENT, data: messageData });
}));

/**
 * @swagger
 * /chats/messages:
 *   post:
 *     summary: Send a message (existing chat or new direct conversation) via HTTP
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               chatId:
 *                 type: string
 *                 format: uuid
 *               receiverId:
 *                 type: string
 *                 format: uuid
 *               content:
 *                 type: string
 *               contentType:
 *                 type: string
 *                 enum: [text, image, file]
 *                 default: text
 *               tempId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Existing message returned for idempotent retry
 *       201:
 *         description: Message sent successfully
 *       400:
 *         description: Empty message or invalid payload
 *       403:
 *         description: User is blocked
 *       429:
 *         description: Rate limit exceeded
 */
router.post("/messages", AsyncHandler(async (req, res) => {
    const clientId = extractIdempotencyKey(req);
    if (req.body.chatId && !isValidUuid(req.body.chatId)) {
        throw new RuntimeError(400, 'Invalid chatId format');
    }
    if (req.body.receiverId && !isValidUuid(req.body.receiverId)) {
        throw new RuntimeError(400, 'Invalid receiverId format');
    }

    const payload = { ...req.body };
    if (payload.chatId) {
        delete payload.receiverId;
    }
    if (clientId) {
        payload.clientId = clientId;
    }

    const messageData = await MessageService.processAndSendMessage(
        req.user,
        payload
    );
    const respond = messageData?._isDuplicate ? ok : created;
    respond(res, { message: SENT, data: messageData });
}));

// ==================== Group Chats (HTTP) ====================

/**
 * @swagger
 * /chats/groups:
 *   post:
 *     summary: Create a new group chat via HTTP
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - users
 *             properties:
 *               name:
 *                 type: string
 *               users:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *     responses:
 *       201:
 *         description: Group created successfully
 *       400:
 *         description: Invalid input or fewer than 2 users
 *       403:
 *         description: Cannot create group with a blocked user
 */
router.post(
    "/groups",
    AuthorizationMiddleware.requireAny(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS),
    AsyncHandler(async (req, res) => {
    validateParticipantUuids(req.body?.users);
    const response = await ChatService.createGroup(req.body, req.user);
    const { ChatParticipant } = require('../model');
    const participants = await ChatParticipant.findAll({
        where: { chatId: response.chatId },
        attributes: ['userId'],
        raw: true,
    });
    const userIds = participants.map(p => p.userId);
    const { GROUP_CREATE_RESPONSE_EVENT } = require('../sockets/socketEvents');
    RealtimeService.notifyGroupEvent(response.chatId, GROUP_CREATE_RESPONSE_EVENT, userIds);
    created(res, { message: "Group created successfully", data: response.chatId });
}));

/**
 * @swagger
 * /chats/groups/{id}/participants:
 *   post:
 *     summary: Add participants to a group chat via HTTP
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - users
 *             properties:
 *               users:
 *                 type: array
 *     responses:
 *       200:
 *         description: Participants added successfully
 *       400:
 *         description: Invalid input or user list empty
 *       403:
 *         description: Not an admin or blocked user included
 */
router.post(
    "/groups/:id/participants",
    AuthorizationMiddleware.requireAny(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS),
    ValidateUuidParams('id'),
    AsyncHandler(async (req, res) => {
    validateParticipantUuids(req.body?.users);
    const response = await ChatService.updateGroup({ ...req.body, chatId: req.params.id }, req.user);
    const { ChatParticipant } = require('../model');
    const participants = await ChatParticipant.findAll({
        where: { chatId: response.chatId },
        attributes: ['userId'],
        raw: true,
    });
    const userIds = participants.map(p => p.userId);
    const { GROUP_UPDATE_RESPONSE_EVENT } = require('../sockets/socketEvents');
    RealtimeService.notifyGroupEvent(response.chatId, GROUP_UPDATE_RESPONSE_EVENT, userIds);
    ok(res, { message: "Group updated successfully", data: response.chatId });
}));

// ==================== Block / Unblock ====================

/**
 * @swagger
 * /chats/users/{userId}/block:
 *   post:
 *     summary: Block a user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User blocked
 */
router.post('/users/:userId/block',
    ValidateUuidParams('userId'),
    AsyncHandler(async (req, res) => {
        await BlockService.blockUser(req.user.id, req.params.userId);

        // Notify both users in real-time (multi-tab/device sync)
        RealtimeService.notifyUserBlocked(req.user.id, req.params.userId, true);

        ok(res, {message: 'User blocked successfully'});
    })
);

/**
 * @swagger
 * /chats/users/{userId}/block:
 *   delete:
 *     summary: Unblock a user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User unblocked
 */
router.delete('/users/:userId/block',
    ValidateUuidParams('userId'),
    AsyncHandler(async (req, res) => {
        await BlockService.unblockUser(req.user.id, req.params.userId);

        // Notify both users in real-time (multi-tab/device sync)
        RealtimeService.notifyUserBlocked(req.user.id, req.params.userId, false);

        ok(res, {message: 'User unblocked successfully'});
    })
);

/**
 * @swagger
 * /chats/users/{userId}/block-status:
 *   get:
 *     summary: Get block status with a user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Block status
 */
router.get('/users/:userId/block-status',
    ValidateUuidParams('userId'),
    AsyncHandler(async (req, res) => {
        const status = await BlockService.getBlockStatus(req.user.id, req.params.userId);
        ok(res, {message: 'Block status retrieved', data: status});
    })
);

/**
 * @swagger
 * /chats/{id}:
 *   delete:
 *     summary: Leave or delete a chat for the current user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Chat removed
 */
router.delete('/:id',
    ValidateUuidParams('id'),
    AsyncHandler(async (req, res) => {
        const data = await ChatService.leaveOrDeleteChat(req.params.id, req.user.id);
        ok(res, {message: DELETED, data});
    })
);

module.exports = router;