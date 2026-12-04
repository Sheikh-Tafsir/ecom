const {Op, Sequelize} = require('sequelize');
const sequelize = require('../config/SequelizeConfig');
const {Chat, ChatParticipant, Message} = require('../model');
const UserService = require('./UserService');
const BlockService = require('./BlockService');
const {NOT_FOUND} = require('../utils/Messages');
const {CHAT_TYPE, CHAT_MEMBER_TYPE} = require('../utils/Enum');
const RuntimeError = require('../common/RuntimeError');
const { generateUuidV7 } = require('../utils/UuidUtils');
const { CHAT_LIST_DEFAULT_SIZE, CHAT_MESSAGE_DEFAULT_SIZE } = require('../constants/chat.constants');

/* =========================
   LOOKUPS / REPOSITORY
========================= */

const findChatById = async (chatId, transaction) => {
    const chat = await Chat.findByPk(chatId, {
        attributes: ['id'],
        transaction,
    });

    if (!chat) throw new RuntimeError(404, "Chat with id: " + chatId + " not found");

    return chat;
}

const checkChatParticipant = async (chatId, userId, transaction) => {
    const membership = await ChatParticipant.findOne({
        where: {
            chatId,
            userId,
        },
        attributes: ["role"],
        transaction,
    });

    if (!membership) {
        throw new RuntimeError(404, "User with id: " + userId + " Not a participant of chat with id: " + chatId);
    }
}

const findChatByChatIdAndUserId = async (chatId, userId, transaction) => {
    await checkChatParticipant(chatId, userId, transaction);
    return await findChatById(chatId, transaction);
};

const findOrCreateDirectChat = async (user1, user2, transaction) => {
    const [existingChat] = await sequelize.query(
        `
            SELECT c.id
            FROM chats c
                     JOIN chat_participants cp ON cp.chat_id = c.id
            WHERE c.type = 'direct'
              AND (cp.user_id = :user1::uuid OR cp.user_id = :user2::uuid)
            GROUP BY c.id
            HAVING COUNT(DISTINCT cp.user_id) = 2 
                AND COUNT(cp.user_id) = 2 LIMIT 1
        `,
        {
            replacements: {user1, user2},
            transaction,
            type: sequelize.QueryTypes.SELECT
        }
    );

    if (existingChat) {
        return await findChatById(existingChat?.id, transaction);
    }

    const chat = await Chat.create(
        {id: generateUuidV7(), type: CHAT_TYPE.DIRECT},
        {transaction}
    );

    await ChatParticipant.bulkCreate(
        [
            {id: generateUuidV7(), chatId: chat.id, userId: user1, role: CHAT_MEMBER_TYPE.MEMBER},
            {id: generateUuidV7(), chatId: chat.id, userId: user2, role: CHAT_MEMBER_TYPE.MEMBER},
        ],
        {transaction}
    );

    return chat;
};

const findChatParticipantsByChatId = async (chatId, transaction = null) => {
    return await ChatParticipant.findAll({
        where: { chatId },
        attributes: ['userId'],
        raw: true,
        ...(transaction ? { transaction } : {}),
    });
};

const findAllChatParticipantsByUserId = async (userId) => {
    return await ChatParticipant.findAll({
        where: {userId},
        attributes: ['chatId'],
        raw: true,
    });
}

/* =========================
   READ METHODS
========================= */

const findAllChatsByUserId = async (filters = {}, userId, token) => {
    const {
        type,
        cursorLastSent,
        cursorId,
    } = filters;

    const where = {};
    if (type) where.type = type;

    if (cursorLastSent && cursorId) {
        where[Op.or] = [
            {
                lastSent: {
                    [Op.lt]: cursorLastSent
                }
            },
            {
                lastSent: cursorLastSent,
                id: {
                    [Op.lt]: cursorId
                }
            }
        ];
    }

    const limit = CHAT_LIST_DEFAULT_SIZE;

    // Get all chat IDs the user is participant of
    const userParticipants = await findAllChatParticipantsByUserId(userId);
    const chatIds = userParticipants.map(up => up.chatId);

    const chats = await Chat.findAll({
        where: {
            ...where,
            id: chatIds
        },
        include: [
            {
                model: ChatParticipant,
                as: "Participants",
                attributes: ["userId", "role", "unreadMessage"],
            }
        ],
        order: [
            ["lastSent", "DESC"],
            ["id", "DESC"],
        ],
        limit: limit + 1,
    });

    const hasMore = chats.length > limit;

    const pageChats = hasMore
        ? chats.slice(0, limit)
        : chats;

    // Collect all unique userIds of participants across the chats
    const participantUserIds = new Set();
    for (const chat of pageChats) {
        const participants = chat.Participants || [];
        for (const p of participants) {
            if (p.userId) {
                participantUserIds.add(p.userId);
            }
        }
    }

    // Hydrate participants using UserService
    const usersMap = await UserService.getUsersBatch(Array.from(participantUserIds), token);

    const formattedChats = pageChats.map(chat => formatChatListDetails(chat, userId, usersMap));

    const nextCursor =
        hasMore && pageChats.length
            ? pageChats[pageChats.length - 1].id
            : null;

    return {
        chats: formattedChats,
        pagination: {
            hasMore,
            nextCursor,
            limit,
        },
    };
};

const formatChatListDetails = (chat, userId, usersMap = {}) => {
    const c = typeof chat.get === 'function' ? chat.get({plain: true}) : chat;

    const participants = (c.Participants || []).map(p => {
        const user = usersMap[p.userId];
        return {
            id: p.userId,
            userId: p.userId,
            name: user?.name || "User",
            image: user?.image || null,
            role: p.role,
        };
    });

    const currentUserParticipant = (c.Participants || []).find(p => String(p.userId) === String(userId));
    const unreadMessage = currentUserParticipant ? currentUserParticipant.unreadMessage : 0;

    let name = c.name;
    let image = c.image;
    let otherUserId = null;
    let shortName = null;

    if (c.type === CHAT_TYPE.DIRECT) {
        const other = participants.find(p => String(p.id) !== String(userId));
        name = other?.name || "Unknown";
        image = other?.image || null;
        otherUserId = other?.id;
        shortName = other?.name ? other.name.split(" ")[0] : "Unknown";
    } else {
        shortName = name;
    }

    return {
        id: c.id,
        type: c.type,
        name,
        image,
        lastMessage: c.lastMessage,
        lastSent: c.lastSent,
        lastSenderId: c.lastSenderId,
        unreadMessage,
        participants,
        Participants: participants,
        otherUserId,
        shortName
    };
};

const findDetailsChatById = async (id, filters = {}, userId, token) => {
    await checkChatParticipant(id, userId, null)

    const {
        cursorCreatedAt,
        cursorId,
        afterId,
    } = filters;

    const limit = CHAT_MESSAGE_DEFAULT_SIZE;

    // Build message query conditions
    // afterId: forward pagination — fetch messages NEWER than this ID (for reconnect sync)
    // cursorCreatedAt+cursorId: backward pagination — fetch OLDER messages (for infinite scroll up)
    const messageWhere = {chatId: id};
    const isForwardPagination = !!afterId;

    if (afterId) {
        messageWhere.id = {[Op.gt]: afterId};
    } else if (cursorCreatedAt && cursorId) {
        messageWhere[Op.or] = [
            {
                createdAt: {
                    [Op.lt]: cursorCreatedAt,
                },
            },
            {
                createdAt: cursorCreatedAt,
                id: {
                    [Op.lt]: cursorId,
                },
            },
        ];
    }

    const [chat, messages] = await Promise.all([
        Chat.findByPk(id, {
            include: [
                {
                    model: ChatParticipant,
                    as: "Participants",
                    attributes: ["userId", "role"],
                },
            ],
        }),

        Message.findAll({
            where: messageWhere,
            // Forward: oldest-first (ASC) so messages arrive in chronological order
            // Backward: newest-first (DESC), then reversed below for chronological display
            order: isForwardPagination
                ? [["id", "ASC"]]
                : [["createdAt", "DESC"], ["id", "DESC"]],
            limit: limit + 1,
        })
    ]);

    if (!chat) {
        throw new RuntimeError(404, NOT_FOUND);
    }

    const c = typeof chat.get === 'function' ? chat.get({plain: true}) : chat;
    const participantUserIds = (c.Participants || []).map(p => p.userId).filter(Boolean);
    const usersMap = await UserService.getUsersBatch(participantUserIds, token);

    const hasMore = messages.length > limit;

    const pageMessages = hasMore
        ? messages.slice(0, limit)
        : messages;

    const nextCursor =
        hasMore && pageMessages.length
            ? pageMessages[pageMessages.length - 1].id
            : null;

    return {
        ...formatChatDetails(chat, userId, usersMap),

        // Forward pagination already returns chronological order
        // Backward pagination needs reverse (was fetched DESC)
        messages: isForwardPagination ? pageMessages : pageMessages.reverse(),

        pagination: {
            hasMore,
            nextCursor,
            limit,
        },
    }
};

const formatChatDetails = (chat, userId, usersMap = {}) => {
    const c = typeof chat.get === 'function' ? chat.get({plain: true}) : chat;

    const participants = (c.Participants || []).map(p => {
        const user = usersMap[p.userId];
        return {
            id: p.userId,
            userId: p.userId,
            name: user?.name || "User",
            image: user?.image || null,
            role: p.role,
        };
    });

    let name = c.name;

    if (c.type === CHAT_TYPE.DIRECT) {
        const other = participants.find(p => String(p.id) !== String(userId));
        name = other?.name || "Unknown";
    }

    return {
        id: c.id,
        type: c.type,
        name,
        participants,
        messages: c.Messages,
    };
};


const seenChatMessage = async (chatId, body, userId) => {
    const {lastSeen} = body;

    const t = await sequelize.transaction();

    try {
        const participant = await ChatParticipant.findOne({
            where: {chatId, userId},
            transaction: t,
        });

        if (!participant) {
            throw new RuntimeError(403, "Not a participant");
        }

        await participant.update(
            {
                unreadMessage: 0,
                lastSeen,
            },
            {transaction: t}
        );

        await t.commit();
    } catch (err) {
        await t.rollback();
        throw err;
    }
};

/* =========================
   MANAGEMENT METHODS
========================= */

const createGroup = async (body, user) => {
    if (!body?.users?.length || body.users.length < 2) {
        throw new RuntimeError(400, "Need at least 2 users");
    }

    // Block check: creator cannot add users they've blocked (or who blocked them)
    for (const u of body.users) {
        const targetUserId = typeof u === 'object' && u ? (u.id || u.userId) : u;
        if (targetUserId && await BlockService.isBlocked(user.id, targetUserId)) {
            throw new RuntimeError(403, "Cannot create group — a blocked user is included.");
        }
    }

    const t = await sequelize.transaction();

    try {
        const name = body.name || buildGroupName(user, body.users);

        const chat = await Chat.create(
            {id: generateUuidV7(), name, type: CHAT_TYPE.GROUP},
            {transaction: t}
        );

        await ChatParticipant.bulkCreate(
            [
                {id: generateUuidV7(), chatId: chat.id, userId: user.id, role: CHAT_MEMBER_TYPE.ADMIN},
                ...body.users.map(u => ({
                    id: generateUuidV7(),
                    chatId: chat.id,
                    userId: u.id,
                    role: CHAT_MEMBER_TYPE.MEMBER,
                })),
            ],
            {transaction: t}
        );

        await t.commit();

        return {chatId: chat.id};

    } catch (err) {
        await t.rollback();
        throw err;
    }
};

const updateGroup = async (body, user) => {
    const { chatId, users } = body;

    if (!chatId) {
        throw new RuntimeError(400, "Chat ID is required");
    }

    if (!users?.length) {
        throw new RuntimeError(400, "At least one user is required to add");
    }

    // Block check: updater cannot add users they've blocked (or who blocked them)
    for (const u of users) {
        const targetUserId = typeof u === 'object' && u ? (u.id || u.userId) : u;
        if (targetUserId && await BlockService.isBlocked(user.id, targetUserId)) {
            throw new RuntimeError(403, "Cannot add a blocked user to the group.");
        }
    }

    const t = await sequelize.transaction();

    try {
        await checkChatParticipant(chatId, user.id, t);

        const adminMembership = await ChatParticipant.findOne({
            where: { chatId, userId: user.id, role: CHAT_MEMBER_TYPE.ADMIN },
            transaction: t,
        });

        if (!adminMembership) {
            throw new RuntimeError(403, 'Only group administrators can add new participants');
        }

        await ChatParticipant.bulkCreate(
            users.map(u => ({
                id: generateUuidV7(),
                chatId,
                userId: u.id,
                role: CHAT_MEMBER_TYPE.MEMBER,
            })),
            {
                ignoreDuplicates: true,
                transaction: t
            }
        );

        await t.commit();

        return { chatId };
    } catch (err) {
        await t.rollback();
        throw err;
    }
};

const findContactUserIds = async (userId) => {
    const userParticipants = await findAllChatParticipantsByUserId(userId);
    const chatIds = userParticipants.map(p => p.chatId);

    if (chatIds.length === 0) return [];

    const contacts = await ChatParticipant.findAll({
        where: {
            chatId: {[Op.in]: chatIds},
            userId: {[Op.ne]: userId},
        },
        attributes: [[Sequelize.fn('DISTINCT', Sequelize.col('user_id')), 'userId']],
        raw: true,
    });

    return contacts.map(c => c.userId);
};

const buildGroupName = (creator, users) =>
    `${creator.name.split(" ")[0]}, ${users.map(u => u.name.split(" ")[0]).join(", ")}`;

/**
 * Get the type of a chat ('direct' or 'group') by chatId.
 * Lightweight single-attribute query.
 */
const getChatType = async (chatId) => {
    const chat = await Chat.findByPk(chatId, {
        attributes: ['type'],
        raw: true,
    });
    return chat?.type || null;
};

const leaveOrDeleteChat = async (chatId, userId) => {
    const t = await sequelize.transaction();
    try {
        await checkChatParticipant(chatId, userId, t);

        await ChatParticipant.destroy({
            where: { chatId, userId },
            transaction: t,
        });

        const remainingCount = await ChatParticipant.count({
            where: { chatId },
            transaction: t,
        });

        if (remainingCount === 0) {
            await Chat.destroy({
                where: { id: chatId },
                transaction: t,
            });
        }

        await t.commit();
        return { chatId, deleted: remainingCount === 0 };
    } catch (err) {
        await t.rollback();
        throw err;
    }
};


module.exports = {
    // Lookups
    findChatById,
    checkChatParticipant,
    findChatByChatIdAndUserId,
    findOrCreateDirectChat,
    findChatParticipantsByChatId,
    findAllChatParticipantsByUserId,
    getChatType,
    
    // Read
    findAllChatsByUserId,
    findDetailsChatById,
    seenChatMessage,
    
    // Presence
    findContactUserIds,

    // Management
    createGroup,
    updateGroup,
    leaveOrDeleteChat,
    buildGroupName,
};
