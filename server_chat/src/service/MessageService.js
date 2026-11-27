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
    getChatType,
} = require('./ChatService');
const BlockService = require('./BlockService');
const RateLimiterService = require('./RateLimiterService');
const RealtimeService = require('./RealtimeService');
const { MAX_MESSAGE_LENGTH } = require('../constants/chat.constants');
const { CHAT_TYPE } = require('../utils/Enum');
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

    // 3. Block checks — derive target from chatId when present to prevent receiverId bypass (F-28)
    let prefetchedParticipants = null;
    if (chatId) {
        const chatType = await getChatType(chatId);
        if (chatType === CHAT_TYPE.DIRECT) {
            prefetchedParticipants = await findChatParticipantsByChatId(chatId);
            const otherUser = prefetchedParticipants.find(p => String(p.userId) !== String(userId));
            if (otherUser && await BlockService.isBlocked(userId, otherUser.userId)) {
                throw new RuntimeError(403, "Cannot send message — user is blocked.");
            }
        }
    } else if (receiverId) {
        if (await BlockService.isBlocked(userId, receiverId)) {
            throw new RuntimeError(403, "Cannot send message — user is blocked.");
        }
    }

    // 4. Atomic persistence in PostgreSQL
    const { message, participants, duplicate } = await sendMessage(userId, {
        chatId,
        receiverId: chatId ? undefined : receiverId,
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

    logger.info(`Message sent from ${user?.name || userId} (${userId}) in chat ${message.chatId}`);

    return messageData;
};

module.exports = {
    sendMessage,
    processAndSendMessage,
};
