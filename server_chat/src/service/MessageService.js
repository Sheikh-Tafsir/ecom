const {Op} = require('sequelize');
const xss = require('xss');
const sequelize = require('../config/SequelizeConfig');
const {ChatParticipant, Message, MessageReceipt} = require('../model');
const RuntimeError = require('../common/RuntimeError');
const ApiResponse = require('../common/ApiResponse');
const { generateUuidV7, isValidUuid } = require('../utils/UuidUtils');
const {
    findChatByChatIdAndUserId,
    findOrCreateDirectChat,
    findChatParticipantsByChatId,
    getChatMetadata,
    openOrReuseSupportChat,
} = require('./ChatService');
const MainServerClient = require('./MainServerClient');
const BlockService = require('./BlockService');
const RateLimiterService = require('./RateLimiterService');
const RealtimeService = require('./RealtimeService');
const { isAdminUser, isDeliveryUser, isStaffPermissions } = require('../middleware/AuthorizationMiddleware');
const { MAX_MESSAGE_LENGTH } = require('../constants/chat.constants');
const { CHAT_TYPE, CHAT_STATUS } = require('../utils/Enum');
const { logger } = require('../config/logger');

const isUniqueConstraintError = (err) =>
    err?.name === 'SequelizeUniqueConstraintError' || err?.original?.code === '23505';

const resolveClientId = (clientId, tempId) => {
    if (isValidUuid(clientId)) return clientId;
    if (isValidUuid(tempId)) return tempId;
    return null;
};

const sendMessage = async (senderId, body, prefetchedParticipants = null) => {
    const {chatId, receiverId, content, contentType, tempId, clientId} = body;

    if (!content) {
        throw new RuntimeError(400, "Message content cannot be empty.");
    }

    const resolvedClientId = resolveClientId(clientId, tempId);
    const t = await sequelize.transaction();
    let rolledBack = false;

    try {
        const chat = chatId
            ? await findChatByChatIdAndUserId(chatId, senderId, t)
            : await findOrCreateDirectChat(senderId, receiverId, t);

        const sanitizedContent = xss(content);

        let message;
        try {
            message = await Message.create(
                {
                    id: generateUuidV7(),
                    chatId: chat.id,
                    senderId,
                    content: sanitizedContent,
                    contentType,
                    clientId: resolvedClientId,
                },
                {transaction: t}
            );
        } catch (err) {
            if (resolvedClientId && isUniqueConstraintError(err)) {
                await t.rollback();
                rolledBack = true;

                const existing = await Message.findOne({
                    where: { senderId, clientId: resolvedClientId },
                });
                if (existing) {
                    if (String(existing.chatId) !== String(chat.id)) {
                        throw new RuntimeError(422, 'Idempotency-Key already used for another conversation.');
                    }
                    return { message: existing, participants: [], duplicate: true };
                }
            }
            throw err;
        }

        // Store sanitized preview to prevent stored XSS in chat list previews
        await chat.update(
            {lastSent: new Date(), lastMessage: sanitizedContent, lastSenderId: senderId},
            {transaction: t}
        );

        await ChatParticipant.increment(
            {unreadMessage: 1},
            {
                where: {
                    chatId: chat.id,
                    userId: {[Op.ne]: senderId},
                },
                transaction: t,
            }
        );

        // Create delivery receipts in the same transaction
        const participants = prefetchedParticipants || await findChatParticipantsByChatId(chat.id, t);
        const now = new Date();
        const receipts = participants
            .filter(p => String(p.userId) !== String(senderId))
            .map(p => ({
                id: generateUuidV7(),
                messageId: message.id,
                userId: p.userId,
                deliveredAt: now,
                readAt: null,
            }));

        if (receipts.length > 0) {
            await MessageReceipt.bulkCreate(receipts, {
                ignoreDuplicates: true,
                transaction: t,
            });
        }

        await t.commit();

        return { message, participants, duplicate: false };

    } catch (err) {
        if (!rolledBack) {
            await t.rollback();
        }
        throw err;
    }
};

/**
 * processAndSendMessage — End-to-end message sending orchestration:
 *
 * 1. Checks message sending rate limits (RateLimiterService -> CacheService)
 * 2. Validates content non-emptiness, maximum length, and valid contentType
 * 3. Enforces user blocking rules (BlockService)
 * 4. Persists the message and delivery receipts atomically (sendMessage)
 * 5. Dispatches real-time Socket.IO events (room broadcast + participant sidebar updates)
 * 6. Returns the formatted message DTO
 *
 * @param {Object} user - The authenticated user entity ({ id, name, ... })
 * @param {Object} body - Request payload ({ chatId, receiverId, content, contentType, tempId })
 * @param {Object|null} io - Socket.IO server instance for real-time fan-out
 * @returns {Promise<Object>} Formatted message payload
 */
const processAndSendMessage = async (user, body, io = null) => {
    const userId = user?.id;
    const chatId = body?.chatId;
    const receiverId = body?.receiverId;
    const content = body?.content;
    const contentType = body?.contentType || 'text';
    const tempId = body?.tempId;
    const clientId = body?.clientId;

    if (!chatId && !receiverId) {
        throw new RuntimeError(400, "Either chatId or receiverId must be provided.");
    }

    // 1. Rate limiting check via RateLimiterService
    if (await RateLimiterService.isMessageRateLimited(userId)) {
        throw new RuntimeError(429, "Rate limit exceeded. Slow down.");
    }

    // 2. Content validation
    if (!content || typeof content !== 'string' || content.trim().length === 0 || content.length > MAX_MESSAGE_LENGTH) {
        throw new RuntimeError(400, "Message content cannot be empty or exceed maximum length.");
    }

    if (!['text', 'image', 'file'].includes(contentType)) {
        throw new RuntimeError(400, "Invalid content type.");
    }

    // 3. Role-scoped initiation & conversation lifecycle checks
    let prefetchedParticipants = null;
    let chatMeta = null;
    let effectiveChatId = chatId || null;

    if (effectiveChatId) {
        chatMeta = await getChatMetadata(effectiveChatId);
        if (chatMeta?.status === CHAT_STATUS.CLOSED) {
            throw new RuntimeError(403, "This conversation is closed.");
        }
        if (chatMeta?.type === CHAT_TYPE.SUPPORT && isAdminUser(user)) {
            if (!chatMeta.assignedTo) {
                throw new RuntimeError(403, "Claim this support conversation before replying.");
            }
            if (String(chatMeta.assignedTo) !== String(userId)) {
                throw new RuntimeError(403, "This support conversation is assigned to another agent.");
            }
        }
        if (chatMeta?.type === CHAT_TYPE.DIRECT) {
            prefetchedParticipants = await findChatParticipantsByChatId(effectiveChatId);
            const otherUser = prefetchedParticipants.find(p => String(p.userId) !== String(userId));
            if (otherUser && await BlockService.isBlocked(userId, otherUser.userId)) {
                throw new RuntimeError(403, "Cannot send message — user is blocked.");
            }
        }
    } else if (receiverId) {
        if (String(receiverId) === String(userId)) {
            throw new RuntimeError(400, "Cannot send a direct message to yourself.");
        }
        const callerIsAdmin = isAdminUser(user);
        const callerIsDelivery = isDeliveryUser(user);
        if (!callerIsAdmin && !callerIsDelivery) {
            throw new RuntimeError(403, "Direct messaging without a support or delivery conversation is restricted.");
        }

        const targetAccess = await MainServerClient.fetchUserAccess(receiverId);
        if (!targetAccess || !targetAccess.active) {
            throw new RuntimeError(404, "Recipient account not found or inactive.");
        }

        const targetIsStaff = isStaffPermissions(targetAccess.permissions);
        if (!targetIsStaff) {
            if (!callerIsAdmin) {
                throw new RuntimeError(403, "Delivery partners can only initiate direct conversations with store staff.");
            }
            const supportResult = await openOrReuseSupportChat(user, { customerId: receiverId });
            const resolvedSupport = supportResult.chat;
            if (resolvedSupport.assignedTo && String(resolvedSupport.assignedTo) !== String(userId)) {
                throw new RuntimeError(403, "This customer already has an open support conversation assigned to another agent.");
            }
            effectiveChatId = resolvedSupport.id;
            chatMeta = resolvedSupport;
        } else if (await BlockService.isBlocked(userId, receiverId)) {
            throw new RuntimeError(403, "Cannot send message — user is blocked.");
        }
    }

    // 4. Atomic persistence in PostgreSQL
    const { message, participants, duplicate } = await sendMessage(userId, {
        chatId: effectiveChatId,
        receiverId: effectiveChatId ? undefined : receiverId,
        content: content.trim(),
        contentType,
        tempId,
        clientId,
    }, prefetchedParticipants);

    const messageData = message.toJSON ? message.toJSON() : message;
    if (tempId) {
        messageData.tempId = tempId;
    }

    if (duplicate) {
        Object.defineProperty(messageData, '_isDuplicate', {
            value: true,
            enumerable: false,
        });
        logger.info(`Idempotent message replay returned for user ${userId} in chat ${message.chatId}`);
        return messageData;
    }

    // 5. Real-time broadcast via RealtimeService
    if (io) {
        RealtimeService.init(io);
    }
    RealtimeService.notifyMessageSent(message.chatId, messageData, participants);

    // Notify Support Inbox watchers when an unassigned support ticket gets a new message
    if (chatMeta?.type === CHAT_TYPE.SUPPORT && !chatMeta.assignedTo) {
        RealtimeService.notifySupportQueueUpdated({
            action: 'customer_message',
            chatId: message.chatId,
            lastMessage: messageData.content,
            lastSent: messageData.createdAt,
        });
    }

    logger.info(`Message sent from ${user?.name || userId} (${userId}) in chat ${message.chatId}`);

    return messageData;
};

module.exports = {
    sendMessage,
    processAndSendMessage,
};
