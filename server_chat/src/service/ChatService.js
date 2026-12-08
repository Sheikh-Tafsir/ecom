const {Op, Sequelize} = require('sequelize');
const sequelize = require('../config/SequelizeConfig');
const {Chat, ChatParticipant, Message, MessageReceipt, ConversationEvent} = require('../model');
const UserService = require('./UserService');
const BlockService = require('./BlockService');
const MainServerClient = require('./MainServerClient');
const RealtimeService = require('./RealtimeService');
const { isAdminUser, isDeliveryUser, isStaffPermissions } = require('../middleware/AuthorizationMiddleware');
const {NOT_FOUND} = require('../utils/Messages');
const {
    CHAT_TYPE,
    CHAT_STATUS,
    CHAT_MEMBER_TYPE,
    CONTENT_TYPE,
    CONVERSATION_EVENT_TYPE,
    Permission,
} = require('../utils/Enum');
const RuntimeError = require('../common/RuntimeError');
const { generateUuidV7, isValidUuid } = require('../utils/UuidUtils');
const { CHAT_LIST_DEFAULT_SIZE, CHAT_MESSAGE_DEFAULT_SIZE } = require('../constants/chat.constants');

const isUniqueConstraintError = (err) =>
    err?.name === 'SequelizeUniqueConstraintError' || err?.original?.code === '23505';

const TERMINAL_ORDER_STATUSES = new Set([
    'DELIVERED',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'RETURNED',
    'REFUNDED',
    'LOST',
]);

const appendConversationEvent = async (
    chatId,
    eventType,
    { actorId = null, targetId = null, metadata = null } = {},
    transaction = null
) => {
    if (!ConversationEvent || typeof ConversationEvent.create !== 'function') {
        return null;
    }
    return await ConversationEvent.create(
        {
            id: generateUuidV7(),
            chatId,
            actorId,
            eventType,
            targetId,
            metadata: metadata ? JSON.stringify(metadata) : null,
        },
        transaction ? { transaction } : {}
    );
};

const ISO_8601_DATETIME_PREFIX_REGEX = /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(.*)$/;
const ISO_8601_FRACTION_PREFIX_REGEX = /^\.(\d{1,9})(.*)$/;
const ISO_8601_TZ_Z_REGEX = /^[Zz]$/;
const ISO_8601_TZ_OFFSET_REGEX = /^[+-]\d{2}:?\d{2}$/;

const isValidIsoTimestamp = (value) => {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    const match = trimmed.match(ISO_8601_DATETIME_PREFIX_REGEX);
    if (!match) return false;

    let tzPart = match[7];
    if (tzPart.startsWith('.')) {
        const fracMatch = tzPart.match(ISO_8601_FRACTION_PREFIX_REGEX);
        if (!fracMatch) return false;
        tzPart = fracMatch[2];
    }

    if (!ISO_8601_TZ_Z_REGEX.test(tzPart) && !ISO_8601_TZ_OFFSET_REGEX.test(tzPart)) {
        return false;
    }

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const checkDate = new Date(Date.UTC(year, month - 1, day));
    return (
        checkDate.getUTCFullYear() === year &&
        checkDate.getUTCMonth() === month - 1 &&
        checkDate.getUTCDate() === day
    );
};

const buildCursorWhere = (cursorLastSent, cursorId, extraWhere = {}) => {
    const where = { ...extraWhere };
    if (cursorLastSent || cursorId) {
        if (!cursorLastSent || !cursorId || !isValidUuid(cursorId) || !isValidIsoTimestamp(cursorLastSent)) {
            throw new RuntimeError(400, 'Invalid pagination cursor');
        }
        where[Op.or] = [
            { lastSent: { [Op.lt]: cursorLastSent } },
            { lastSent: cursorLastSent, id: { [Op.lt]: cursorId } },
        ];
    }
    return where;
};

const collectChatHydrationUserIds = (chats = []) => {
    const ids = new Set();
    for (const chat of chats) {
        for (const p of (chat.Participants || [])) {
            if (p.userId) ids.add(String(p.userId));
        }
        if (chat.createdBy) ids.add(String(chat.createdBy));
        if (chat.assignedTo) ids.add(String(chat.assignedTo));
    }
    return Array.from(ids);
};

const mapUserSummary = (userId, usersMap = {}, fallbackName = 'User') => {
    if (!userId) return null;
    const u = usersMap[String(userId)];
    return {
        id: userId,
        name: u?.name || fallbackName,
        image: u?.image || null,
    };
};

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

const findDirectChatIdBetweenUsers = async (user1, user2, transaction = null) => {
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
            ...(transaction ? { transaction } : {}),
            type: sequelize.QueryTypes.SELECT
        }
    );

    return existingChat?.id || null;
};

const findOrCreateDirectChat = async (user1, user2, transaction) => {
    const existingChatId = await findDirectChatIdBetweenUsers(user1, user2, transaction);

    if (existingChatId) {
        return await findChatById(existingChatId, transaction);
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
    } = filters || {};

    const baseWhere = {};
    if (type !== undefined && type !== '') {
        if (typeof type !== 'string' || !Object.values(CHAT_TYPE).includes(type)) {
            throw new RuntimeError(400, 'Invalid chat type');
        }
        baseWhere.type = type;
    }

    const where = buildCursorWhere(cursorLastSent, cursorId, baseWhere);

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

    // Collect all unique userIds of participants & assignees across the chats
    const participantUserIds = collectChatHydrationUserIds(pageChats);

    // Hydrate participants using UserService
    const usersMap = await UserService.getUsersBatch(participantUserIds, token);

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

const resolveConversationDisplay = (c, participants, userId, usersMap) => {
    const createdByUser = mapUserSummary(c.createdBy, usersMap, 'Customer');
    const assignedToUser = mapUserSummary(c.assignedTo, usersMap, 'Support Agent');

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
    } else if (c.type === CHAT_TYPE.DELIVERY) {
        const other = participants.find(p => String(p.id) !== String(userId));
        if (other) {
            name = other.name;
            image = other.image || null;
            otherUserId = other.id;
            shortName = other.name ? other.name.split(" ")[0] : "Delivery";
        } else {
            name = c.name || "Order Delivery";
            shortName = name;
        }
    } else if (c.type === CHAT_TYPE.SUPPORT) {
        const viewerIsRequester = c.createdBy && String(c.createdBy) === String(userId);
        if (viewerIsRequester) {
            name = c.orderId ? `Aspire Care · Order #${String(c.orderId).slice(0, 8)}` : "Aspire Care";
            image = assignedToUser?.image || null;
            otherUserId = assignedToUser?.id || null;
            shortName = assignedToUser?.name ? assignedToUser.name.split(" ")[0] : "Aspire Care";
        } else {
            name = createdByUser?.name || "Customer";
            image = createdByUser?.image || null;
            otherUserId = createdByUser?.id || null;
            shortName = createdByUser?.name ? createdByUser.name.split(" ")[0] : "Customer";
        }
    } else {
        shortName = name;
    }

    return { name, image, otherUserId, shortName, createdByUser, assignedToUser };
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

    const {
        name,
        image,
        otherUserId,
        shortName,
        createdByUser,
        assignedToUser,
    } = resolveConversationDisplay(c, participants, userId, usersMap);

    return {
        id: c.id,
        type: c.type,
        status: c.status || CHAT_STATUS.OPEN,
        assignedTo: c.assignedTo || null,
        assignedToUser,
        createdBy: c.createdBy || null,
        createdByUser,
        orderId: c.orderId || null,
        closedAt: c.closedAt || null,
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

const findDetailsChatById = async (id, filters = {}, userId, token, user = null) => {
    const membership = await ChatParticipant.findOne({
        where: { chatId: id, userId },
        attributes: ['role'],
    });

    const {
        cursorCreatedAt,
        cursorId,
        afterId,
    } = filters;

    const limit = CHAT_MESSAGE_DEFAULT_SIZE;

    const messageWhere = {chatId: id};
    const isForwardPagination = !!afterId;

    if (afterId) {
        if (!isValidUuid(afterId)) {
            throw new RuntimeError(400, 'Invalid pagination cursor');
        }
        messageWhere.id = {[Op.gt]: afterId};
    } else if (cursorCreatedAt || cursorId) {
        if (!cursorCreatedAt || !cursorId || !isValidUuid(cursorId) || !isValidIsoTimestamp(cursorCreatedAt)) {
            throw new RuntimeError(400, 'Invalid pagination cursor');
        }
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

    const chatPromise = Chat.findByPk(id, {
        include: [
            {
                model: ChatParticipant,
                as: "Participants",
                attributes: ["userId", "role"],
            },
        ],
    });

    if (!membership) {
        const previewChat = await chatPromise;
        if (!previewChat) {
            throw new RuntimeError(404, "User with id: " + userId + " Not a participant of chat with id: " + id);
        }
        const allowAdminSupportInspect = isAdminUser(user) && previewChat.type === CHAT_TYPE.SUPPORT;
        if (!allowAdminSupportInspect) {
            throw new RuntimeError(404, "User with id: " + userId + " Not a participant of chat with id: " + id);
        }
    }

    const [chat, messages] = await Promise.all([
        chatPromise,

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
    const isWorkflowChat = c.type === CHAT_TYPE.SUPPORT || c.type === CHAT_TYPE.DELIVERY;

    let events = [];
    if (isWorkflowChat && isAdminUser(user) && ConversationEvent && typeof ConversationEvent.findAll === 'function') {
        const latestEvents = await ConversationEvent.findAll({
            where: { chatId: id },
            order: [['createdAt', 'DESC'], ['id', 'DESC']],
            limit: 30,
            raw: true,
        });
        events = Array.isArray(latestEvents) ? [...latestEvents].reverse() : [];
    }

    const hasMore = messages.length > limit;

    const pageMessages = hasMore
        ? messages.slice(0, limit)
        : messages;

    const nextCursor =
        hasMore && pageMessages.length
            ? pageMessages[pageMessages.length - 1].id
            : null;

    const messageSenderIds = pageMessages
        .map((m) => m.senderId)
        .filter(Boolean);

    const participantUserIds = Array.from(new Set([
        ...collectChatHydrationUserIds([
            {
                Participants: c.Participants || [],
                createdBy: c.createdBy,
                assignedTo: c.assignedTo,
            },
            ...events.map((ev) => ({ createdBy: ev.actorId, assignedTo: ev.targetId })),
        ]),
        ...messageSenderIds.map(String),
    ]));
    const usersMap = await UserService.getUsersBatch(participantUserIds, token);

    const formattedMessages = pageMessages.map((m) => {
        const plainMsg = typeof m.toJSON === 'function' ? m.toJSON() : { ...m };
        const sender = plainMsg.senderId ? usersMap[String(plainMsg.senderId)] : null;
        return {
            ...plainMsg,
            senderName: sender?.name || plainMsg.senderName || null,
            senderImage: sender?.image || plainMsg.senderImage || null,
        };
    });

    return {
        ...formatChatDetails(chat, userId, usersMap),
        events: events.map((ev) => ({
            ...ev,
            actorName: ev.actorId ? (usersMap[String(ev.actorId)]?.name || 'User') : 'System',
            targetName: ev.targetId ? (usersMap[String(ev.targetId)]?.name || 'User') : null,
        })),

        // Forward pagination already returns chronological order
        // Backward pagination needs reverse (was fetched DESC)
        messages: isForwardPagination ? formattedMessages : formattedMessages.reverse(),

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

    const {
        name,
        image,
        otherUserId,
        createdByUser,
        assignedToUser,
    } = resolveConversationDisplay(c, participants, userId, usersMap);

    return {
        id: c.id,
        type: c.type,
        status: c.status || CHAT_STATUS.OPEN,
        assignedTo: c.assignedTo || null,
        assignedToUser,
        createdBy: c.createdBy || null,
        createdByUser,
        orderId: c.orderId || null,
        closedAt: c.closedAt || null,
        image,
        otherUserId,
        name,
        participants,
        messages: c.Messages,
    };
};


const seenChatMessage = async (chatId, body, userId) => {
    const { lastSeen } = body || {};
    if (lastSeen !== undefined && !isValidIsoTimestamp(lastSeen)) {
        throw new RuntimeError(400, 'Invalid lastSeen timestamp');
    }
    const effectiveLastSeen = lastSeen || new Date().toISOString();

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
                lastSeen: effectiveLastSeen,
            },
            {transaction: t}
        );

        await t.commit();
        return effectiveLastSeen;
    } catch (err) {
        await t.rollback();
        throw err;
    }
};

/* =========================
   MANAGEMENT METHODS
========================= */

const extractNormalizedUserTargets = (rawUsers = [], actorUserId = null) => {
    const seen = new Set();
    const normalized = [];
    const actorKey = actorUserId ? String(actorUserId).trim().toLowerCase() : null;
    for (const u of Array.isArray(rawUsers) ? rawUsers : []) {
        const rawTargetId = typeof u === 'object' && u ? (u.id ?? u.userId) : u;
        if (rawTargetId === null || rawTargetId === undefined || rawTargetId === '') continue;
        if (typeof rawTargetId !== 'string') {
            throw new RuntimeError(400, 'Each participant user ID must be a string.');
        }
        const trimmedId = rawTargetId.trim();
        if (!trimmedId) continue;
        const key = trimmedId.toLowerCase();
        if (actorKey && key === actorKey) continue;
        if (seen.has(key)) continue;
        seen.add(key);
        normalized.push({
            id: trimmedId,
            name: typeof u === 'object' && typeof u?.name === 'string' ? u.name : null,
        });
    }
    return normalized;
};

const validateStaffGroupUsers = async (actorUserId, rawUsers, { minCount = 1, emptyMessage, blockMessage }) => {
    const targets = extractNormalizedUserTargets(rawUsers, actorUserId);
    if (targets.length < minCount) {
        throw new RuntimeError(400, emptyMessage);
    }

    for (const target of targets) {
        if (await BlockService.isBlocked(actorUserId, target.id)) {
            throw new RuntimeError(403, blockMessage);
        }
    }

    return Promise.all(
        targets.map(async (target) => {
            const access = await MainServerClient.fetchUserAccess(target.id);
            if (!access || !access.active) {
                throw new RuntimeError(404, 'One or more selected users were not found or are inactive.');
            }
            if (!isStaffPermissions(access.permissions)) {
                throw new RuntimeError(403, 'Group chats are restricted to store staff (admins and delivery personnel).');
            }
            return {
                id: target.id,
                name: target.name || access.name || null,
            };
        })
    );
};

const createGroup = async (body, user) => {
    if (!isAdminUser(user)) {
        throw new RuntimeError(403, "Only administrators can create group chats.");
    }

    const staffUsers = await validateStaffGroupUsers(user.id, body?.users, {
        minCount: 2,
        emptyMessage: "Need at least 2 users",
        blockMessage: "Cannot create group — a blocked user is included.",
    });

    const t = await sequelize.transaction();

    try {
        const name = body.name || buildGroupName(user, staffUsers);

        const chat = await Chat.create(
            {id: generateUuidV7(), name, type: CHAT_TYPE.GROUP},
            {transaction: t}
        );

        await ChatParticipant.bulkCreate(
            [
                {id: generateUuidV7(), chatId: chat.id, userId: user.id, role: CHAT_MEMBER_TYPE.ADMIN},
                ...staffUsers.map(u => ({
                    id: generateUuidV7(),
                    chatId: chat.id,
                    userId: u.id,
                    role: CHAT_MEMBER_TYPE.MEMBER,
                })),
            ],
            {
                ignoreDuplicates: true,
                transaction: t,
            }
        );

        await t.commit();

        return {chatId: chat.id};

    } catch (err) {
        await t.rollback();
        throw err;
    }
};

const updateGroup = async (body, user) => {
    if (!isAdminUser(user)) {
        throw new RuntimeError(403, "Only administrators can modify group participants.");
    }
    const { chatId, users } = body;

    if (!chatId) {
        throw new RuntimeError(400, "Chat ID is required");
    }

    const staffUsers = await validateStaffGroupUsers(user.id, users, {
        minCount: 1,
        emptyMessage: "At least one user is required to add",
        blockMessage: "Cannot add a blocked user to the group.",
    });

    const t = await sequelize.transaction();

    try {
        await checkChatParticipant(chatId, user.id, t);

        const chat = await Chat.findByPk(chatId, {
            attributes: ['id', 'type'],
            transaction: t,
        });
        if (!chat || chat.type !== CHAT_TYPE.GROUP) {
            throw new RuntimeError(403, 'Participants can only be added to group chats.');
        }

        const adminMembership = await ChatParticipant.findOne({
            where: { chatId, userId: user.id, role: CHAT_MEMBER_TYPE.ADMIN },
            transaction: t,
        });

        if (!adminMembership) {
            throw new RuntimeError(403, 'Only group administrators can add new participants');
        }

        await ChatParticipant.bulkCreate(
            staffUsers.map(u => ({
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

const buildGroupName = (creator, users = []) => {
    const creatorFirst = creator?.name ? String(creator.name).trim().split(' ')[0] : 'Group';
    const memberNames = (Array.isArray(users) ? users : [])
        .map((u) => (typeof u === 'object' && u?.name ? String(u.name).trim().split(' ')[0] : null))
        .filter(Boolean);
    return (memberNames.length > 0 ? `${creatorFirst}, ${memberNames.join(', ')}` : creatorFirst).slice(0, 63);
};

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

const getChatMetadata = async (chatId) => {
    const chat = await Chat.findByPk(chatId, {
        attributes: ['id', 'type', 'status', 'assignedTo', 'createdBy', 'orderId'],
        raw: true,
    });
    return chat || null;
};

const checkChatRoomAccess = async (chatId, user) => {
    const userId = user?.id;
    const membership = await ChatParticipant.findOne({
        where: { chatId, userId },
        attributes: ['role'],
    });
    if (membership) {
        return true;
    }

    if (isAdminUser(user)) {
        const meta = await getChatMetadata(chatId);
        if (meta?.type === CHAT_TYPE.SUPPORT) {
            return true;
        }
    }

    throw new RuntimeError(404, "User with id: " + userId + " Not a participant of chat with id: " + chatId);
};

/* =========================
   SUPPORT QUEUE (STAGE 1)
========================= */

const reconcileSupportChatInTx = async (
    chat,
    { requesterId, actorUser, normalizedOrderId, initiatedByAdmin, created },
    tx
) => {
    let claimedByAdmin = Boolean(created && initiatedByAdmin);

    if (!created && initiatedByAdmin && !chat.assignedTo) {
        const [affected] = await Chat.update(
            { assignedTo: actorUser.id },
            {
                where: {
                    id: chat.id,
                    type: CHAT_TYPE.SUPPORT,
                    status: CHAT_STATUS.OPEN,
                    assignedTo: null,
                },
                transaction: tx,
            }
        );
        if (affected > 0) {
            chat.assignedTo = actorUser.id;
            claimedByAdmin = true;
        } else if (typeof chat.reload === 'function') {
            await chat.reload({ transaction: tx });
        }
    }

    await ChatParticipant.findOrCreate({
        where: { chatId: chat.id, userId: requesterId },
        defaults: {
            id: generateUuidV7(),
            chatId: chat.id,
            userId: requesterId,
            role: CHAT_MEMBER_TYPE.MEMBER,
        },
        transaction: tx,
    });

    if (initiatedByAdmin && chat.assignedTo && String(chat.assignedTo).toLowerCase() === String(actorUser.id).toLowerCase()) {
        const [adminParticipant] = await ChatParticipant.findOrCreate({
            where: { chatId: chat.id, userId: actorUser.id },
            defaults: {
                id: generateUuidV7(),
                chatId: chat.id,
                userId: actorUser.id,
                role: CHAT_MEMBER_TYPE.ADMIN,
            },
            transaction: tx,
        });
        if (adminParticipant.role !== CHAT_MEMBER_TYPE.ADMIN) {
            await adminParticipant.update(
                { role: CHAT_MEMBER_TYPE.ADMIN },
                { transaction: tx }
            );
        }
    }

    if (created) {
        await appendConversationEvent(
            chat.id,
            CONVERSATION_EVENT_TYPE.SUPPORT_OPENED,
            {
                actorId: actorUser.id,
                targetId: initiatedByAdmin ? requesterId : null,
                metadata: normalizedOrderId ? { orderId: normalizedOrderId } : null,
            },
            tx
        );
    }

    if (claimedByAdmin) {
        await appendConversationEvent(
            chat.id,
            CONVERSATION_EVENT_TYPE.SUPPORT_CLAIMED,
            {
                actorId: actorUser.id,
                targetId: actorUser.id,
            },
            tx
        );
    }

    return { claimedByAdmin };
};

const openOrReuseSupportChat = async (user, { orderId = null, customerId = null } = {}, token = null) => {
    if (!user?.id) {
        throw new RuntimeError(401, 'Authentication Required');
    }

    const hasOrderId = orderId !== null && orderId !== undefined && orderId !== '';
    if (hasOrderId && (typeof orderId !== 'string' || !isValidUuid(orderId))) {
        throw new RuntimeError(400, 'Invalid orderId format');
    }
    const normalizedOrderId = hasOrderId ? orderId : null;

    const hasCustomerId = customerId !== null && customerId !== undefined && customerId !== '';
    if (hasCustomerId && (typeof customerId !== 'string' || !isValidUuid(customerId))) {
        throw new RuntimeError(400, 'Invalid customerId format');
    }
    const normalizedCustomerId = hasCustomerId ? customerId : null;

    let requesterId = user.id;
    const initiatedByAdmin = Boolean(
        normalizedCustomerId && normalizedCustomerId.toLowerCase() !== String(user.id).toLowerCase()
    );

    if (initiatedByAdmin) {
        if (!isAdminUser(user)) {
            throw new RuntimeError(403, 'Only administrators can open support conversations for a customer.');
        }
        if (!normalizedOrderId) {
            throw new RuntimeError(403, 'Administrators can only open support conversations linked to an existing customer order.');
        }
        const [targetAccess, orderInfo] = await Promise.all([
            MainServerClient.fetchUserAccess(normalizedCustomerId),
            MainServerClient.fetchOrderDeliveryParticipants(normalizedOrderId),
        ]);
        if (!targetAccess || !targetAccess.active) {
            throw new RuntimeError(404, 'Customer account not found or inactive.');
        }
        if (isStaffPermissions(targetAccess.permissions)) {
            throw new RuntimeError(400, 'Staff conversations use direct messaging rather than customer support.');
        }
        if (!orderInfo) {
            throw new RuntimeError(404, 'Order not found.');
        }
        if (String(orderInfo.customerId).toLowerCase() !== normalizedCustomerId.toLowerCase()) {
            throw new RuntimeError(403, 'Support conversations can only be opened for the customer who placed the order.');
        }
        requesterId = normalizedCustomerId;
    } else {
        if (isStaffPermissions(user?.permissions)) {
            throw new RuntimeError(403, 'Store staff cannot open customer support conversations for themselves.');
        }
        if (normalizedOrderId) {
            const orderInfo = await MainServerClient.fetchOrderDeliveryParticipants(normalizedOrderId);
            if (!orderInfo || String(orderInfo.customerId).toLowerCase() !== String(user.id).toLowerCase()) {
                throw new RuntimeError(403, 'You can only link support requests to your own orders.');
            }
        }
    }

    const t = await sequelize.transaction();
    let activeTx = t;
    let committed = false;
    let rolledBack = false;
    let chat;
    let created = false;
    let claimedByAdmin = false;

    try {
        chat = await Chat.findOne({
            where: {
                type: CHAT_TYPE.SUPPORT,
                status: CHAT_STATUS.OPEN,
                createdBy: requesterId,
                orderId: normalizedOrderId,
            },
            transaction: t,
            ...(t?.LOCK?.UPDATE ? { lock: t.LOCK.UPDATE } : {}),
        });

        if (!chat) {
            try {
                chat = await Chat.create(
                    {
                        id: generateUuidV7(),
                        type: CHAT_TYPE.SUPPORT,
                        status: CHAT_STATUS.OPEN,
                        createdBy: requesterId,
                        assignedTo: initiatedByAdmin ? user.id : null,
                        orderId: normalizedOrderId,
                        name: normalizedOrderId ? 'Aspire Care · Order' : 'Aspire Care',
                    },
                    { transaction: t }
                );
                created = true;
            } catch (err) {
                if (!isUniqueConstraintError(err)) {
                    throw err;
                }
                await t.rollback();
                rolledBack = true;

                const retryTx = await sequelize.transaction();
                activeTx = retryTx;
                rolledBack = false;

                chat = await Chat.findOne({
                    where: {
                        type: CHAT_TYPE.SUPPORT,
                        status: CHAT_STATUS.OPEN,
                        createdBy: requesterId,
                        orderId: normalizedOrderId,
                    },
                    transaction: retryTx,
                    ...(retryTx?.LOCK?.UPDATE ? { lock: retryTx.LOCK.UPDATE } : {}),
                });
                if (!chat) {
                    throw err;
                }
            }
        }

        ({ claimedByAdmin } = await reconcileSupportChatInTx(
            chat,
            {
                requesterId,
                actorUser: user,
                normalizedOrderId,
                initiatedByAdmin,
                created,
            },
            activeTx
        ));

        await activeTx.commit();
        committed = true;
    } catch (err) {
        if (!committed && !rolledBack && activeTx) {
            await activeTx.rollback();
        }
        throw err;
    }

    if (created || claimedByAdmin) {
        RealtimeService.notifySupportQueueUpdated({
            action: created ? 'opened' : 'claimed',
            chatId: chat.id,
            createdBy: requesterId,
            assignedTo: chat.assignedTo || null,
            orderId: normalizedOrderId,
        });
    }

    if (!created && claimedByAdmin) {
        RealtimeService.notifyChatLifecycleUpdated(
            chat.id,
            { status: chat.status || CHAT_STATUS.OPEN, assignedTo: chat.assignedTo || null },
            [requesterId, chat.assignedTo].filter(Boolean)
        );
    }

    const details = await findDetailsChatById(chat.id, {}, user.id, token, user);
    return { chat: details, created };
};

const openDirectOrSupportTarget = async (actorUser, targetUserId, token = null) => {
    if (!actorUser?.id) {
        throw new RuntimeError(401, 'Authentication Required');
    }
    if (typeof targetUserId !== 'string' || !isValidUuid(targetUserId)) {
        throw new RuntimeError(400, 'Valid targetUserId is required.');
    }
    if (String(targetUserId) === String(actorUser.id)) {
        throw new RuntimeError(400, 'Cannot start a conversation with yourself.');
    }

    const callerIsAdmin = isAdminUser(actorUser);
    const callerIsDelivery = isDeliveryUser(actorUser);
    if (!callerIsAdmin && !callerIsDelivery) {
        throw new RuntimeError(403, 'Direct user selection is restricted to store staff.');
    }

    const targetAccess = await MainServerClient.fetchUserAccess(targetUserId);
    if (!targetAccess || !targetAccess.active) {
        throw new RuntimeError(404, 'Target user account not found or inactive.');
    }

    const targetIsStaff = isStaffPermissions(targetAccess.permissions);
    if (!targetIsStaff) {
        throw new RuntimeError(
            403,
            callerIsAdmin
                ? 'Direct customer outreach from chat search is disabled. Open an order-linked support conversation from Order Details instead.'
                : 'Delivery partners can only initiate direct conversations with store staff.'
        );
    }

    if (await BlockService.isBlocked(actorUser.id, targetUserId)) {
        throw new RuntimeError(403, 'Cannot start conversation — user is blocked.');
    }

    const existingChatId = await findDirectChatIdBetweenUsers(actorUser.id, targetUserId);
    const receiver = {
        id: targetAccess.id,
        name: targetAccess.name,
        image: targetAccess.image || null,
    };

    if (existingChatId) {
        return {
            mode: 'existing',
            chatId: existingChatId,
            receiver,
        };
    }

    return {
        mode: 'direct_draft',
        chatId: null,
        receiver,
    };
};

const findSupportInbox = async (filters = {}, user, token) => {
    if (!isAdminUser(user)) {
        throw new RuntimeError(403, 'Only administrators can access the support inbox.');
    }

    const { filter = 'unassigned', cursorLastSent, cursorId } = filters;
    const limit = CHAT_LIST_DEFAULT_SIZE;

    const filterWhere = { type: CHAT_TYPE.SUPPORT };
    if (filter === 'closed') {
        filterWhere.status = CHAT_STATUS.CLOSED;
    } else if (filter === 'mine') {
        filterWhere.status = CHAT_STATUS.OPEN;
        filterWhere.assignedTo = user.id;
    } else if (filter === 'open') {
        filterWhere.status = CHAT_STATUS.OPEN;
    } else {
        filterWhere.status = CHAT_STATUS.OPEN;
        filterWhere.assignedTo = null;
    }

    const where = buildCursorWhere(cursorLastSent, cursorId, filterWhere);

    const [chats, unassignedCount, mineCount, openCount, closedCount] = await Promise.all([
        Chat.findAll({
            where,
            include: [
                {
                    model: ChatParticipant,
                    as: 'Participants',
                    attributes: ['userId', 'role', 'unreadMessage'],
                },
            ],
            order: [
                ['lastSent', 'DESC'],
                ['id', 'DESC'],
            ],
            limit: limit + 1,
        }),
        Chat.count({ where: { type: CHAT_TYPE.SUPPORT, status: CHAT_STATUS.OPEN, assignedTo: null } }),
        Chat.count({ where: { type: CHAT_TYPE.SUPPORT, status: CHAT_STATUS.OPEN, assignedTo: user.id } }),
        Chat.count({ where: { type: CHAT_TYPE.SUPPORT, status: CHAT_STATUS.OPEN } }),
        Chat.count({ where: { type: CHAT_TYPE.SUPPORT, status: CHAT_STATUS.CLOSED } }),
    ]);

    const hasMore = chats.length > limit;
    const pageChats = hasMore ? chats.slice(0, limit) : chats;
    const usersMap = await UserService.getUsersBatch(collectChatHydrationUserIds(pageChats), token);

    const formattedChats = pageChats.map((chat) => formatChatListDetails(chat, user.id, usersMap));
    const nextCursor = hasMore && pageChats.length ? pageChats[pageChats.length - 1].id : null;

    return {
        chats: formattedChats,
        counts: {
            unassigned: unassignedCount,
            mine: mineCount,
            open: openCount,
            closed: closedCount,
        },
        pagination: {
            hasMore,
            nextCursor,
            limit,
        },
    };
};

const claimSupportChat = async (chatId, adminUser, token = null) => {
    if (!isAdminUser(adminUser)) {
        throw new RuntimeError(403, 'Only administrators can claim support conversations.');
    }

    const t = await sequelize.transaction();
    let createdBy = null;
    let alreadyClaimed = false;

    try {
        const chat = await Chat.findByPk(chatId, {
            transaction: t,
            ...(t?.LOCK?.UPDATE ? { lock: t.LOCK.UPDATE } : {}),
        });
        if (!chat || chat.type !== CHAT_TYPE.SUPPORT) {
            throw new RuntimeError(404, 'Support conversation not found.');
        }
        if (chat.status !== CHAT_STATUS.OPEN) {
            throw new RuntimeError(409, 'Closed support conversations must be reopened before claiming.');
        }

        createdBy = chat.createdBy;

        if (chat.assignedTo && String(chat.assignedTo) === String(adminUser.id)) {
            alreadyClaimed = true;
        } else {
            const [affected] = await Chat.update(
                { assignedTo: adminUser.id },
                {
                    where: {
                        id: chatId,
                        type: CHAT_TYPE.SUPPORT,
                        status: CHAT_STATUS.OPEN,
                        assignedTo: null,
                    },
                    transaction: t,
                }
            );

            if (affected === 0) {
                throw new RuntimeError(409, 'This support conversation has already been claimed by another agent.');
            }
        }

        const [participant] = await ChatParticipant.findOrCreate({
            where: { chatId, userId: adminUser.id },
            defaults: {
                id: generateUuidV7(),
                chatId,
                userId: adminUser.id,
                role: CHAT_MEMBER_TYPE.ADMIN,
            },
            transaction: t,
        });

        if (participant.role !== CHAT_MEMBER_TYPE.ADMIN) {
            await participant.update({ role: CHAT_MEMBER_TYPE.ADMIN }, { transaction: t });
        }

        if (!alreadyClaimed) {
            await appendConversationEvent(
                chatId,
                CONVERSATION_EVENT_TYPE.SUPPORT_CLAIMED,
                { actorId: adminUser.id, targetId: adminUser.id },
                t
            );
        }

        await t.commit();
    } catch (err) {
        await t.rollback();
        throw err;
    }

    RealtimeService.notifySupportQueueUpdated({
        action: 'claimed',
        chatId,
        assignedTo: adminUser.id,
    });
    RealtimeService.notifyChatLifecycleUpdated(
        chatId,
        { status: CHAT_STATUS.OPEN, assignedTo: adminUser.id },
        [createdBy, adminUser.id]
    );

    return await findDetailsChatById(chatId, {}, adminUser.id, token, adminUser);
};

const reassignSupportChat = async (chatId, assigneeId, adminUser, token = null) => {
    if (!isAdminUser(adminUser)) {
        throw new RuntimeError(403, 'Only administrators can reassign support conversations.');
    }
    if (!assigneeId || !isValidUuid(assigneeId)) {
        throw new RuntimeError(400, 'Valid assigneeId is required.');
    }

    const assigneeAccess = await MainServerClient.fetchUserAccess(assigneeId);
    const assigneePerms = Array.isArray(assigneeAccess?.permissions) ? assigneeAccess.permissions : [];
    const assigneeIsStaff =
        Boolean(assigneeAccess?.active) &&
        (assigneePerms.includes(Permission.ADMIN_ACCESS) || assigneePerms.includes(Permission.SUPER_ADMIN_ACCESS));

    if (!assigneeIsStaff) {
        throw new RuntimeError(400, 'Assignee must be an active administrator.');
    }

    const t = await sequelize.transaction();
    let previousAssigneeId = null;
    let createdBy = null;
    let unchangedAssignee = false;

    try {
        const chat = await Chat.findByPk(chatId, {
            transaction: t,
            ...(t?.LOCK?.UPDATE ? { lock: t.LOCK.UPDATE } : {}),
        });
        if (!chat || chat.type !== CHAT_TYPE.SUPPORT) {
            throw new RuntimeError(404, 'Support conversation not found.');
        }
        if (chat.status !== CHAT_STATUS.OPEN) {
            throw new RuntimeError(409, 'Cannot reassign a closed support conversation.');
        }
        if (!chat.assignedTo) {
            throw new RuntimeError(409, 'Claim this support conversation before reassigning.');
        }

        previousAssigneeId = chat.assignedTo;
        createdBy = chat.createdBy;

        if (String(previousAssigneeId) === String(assigneeId)) {
            unchangedAssignee = true;
        } else {
            if (
                previousAssigneeId &&
                String(previousAssigneeId) !== String(createdBy)
            ) {
                await ChatParticipant.destroy({
                    where: { chatId, userId: previousAssigneeId },
                    transaction: t,
                });
            }

            const [assigneeParticipant] = await ChatParticipant.findOrCreate({
                where: { chatId, userId: assigneeId },
                defaults: {
                    id: generateUuidV7(),
                    chatId,
                    userId: assigneeId,
                    role: CHAT_MEMBER_TYPE.ADMIN,
                },
                transaction: t,
            });

            if (assigneeParticipant.role !== CHAT_MEMBER_TYPE.ADMIN) {
                await assigneeParticipant.update({ role: CHAT_MEMBER_TYPE.ADMIN }, { transaction: t });
            }

            await chat.update({ assignedTo: assigneeId }, { transaction: t });
            await appendConversationEvent(
                chatId,
                CONVERSATION_EVENT_TYPE.SUPPORT_REASSIGNED,
                {
                    actorId: adminUser.id,
                    targetId: assigneeId,
                    metadata: { from: previousAssigneeId, to: assigneeId },
                },
                t
            );
        }

        await t.commit();
    } catch (err) {
        await t.rollback();
        throw err;
    }

    if (unchangedAssignee) {
        return await findDetailsChatById(chatId, {}, adminUser.id, token, adminUser);
    }

    if (
        previousAssigneeId &&
        String(previousAssigneeId) !== String(assigneeId) &&
        String(previousAssigneeId) !== String(createdBy) &&
        String(previousAssigneeId) !== String(adminUser.id)
    ) {
        RealtimeService.revokeChatAccess(chatId, previousAssigneeId, 'support_reassigned');
    }

    RealtimeService.notifySupportQueueUpdated({
        action: 'reassigned',
        chatId,
        assignedTo: assigneeId,
        previousAssigneeId,
    });
    RealtimeService.notifyChatLifecycleUpdated(
        chatId,
        { status: CHAT_STATUS.OPEN, assignedTo: assigneeId },
        [createdBy, assigneeId]
    );

    return await findDetailsChatById(chatId, {}, adminUser.id, token, adminUser);
};

const closeSupportChat = async (chatId, actorUser, token = null) => {
    const t = await sequelize.transaction();
    let participantIds = [];
    let assignedTo = null;

    try {
        const chat = await Chat.findByPk(chatId, {
            transaction: t,
            ...(t?.LOCK?.UPDATE ? { lock: t.LOCK.UPDATE } : {}),
        });
        if (!chat || chat.type !== CHAT_TYPE.SUPPORT) {
            throw new RuntimeError(404, 'Support conversation not found.');
        }

        const isRequester = chat.createdBy && String(chat.createdBy) === String(actorUser.id);
        if (!isAdminUser(actorUser) && !isRequester) {
            throw new RuntimeError(403, 'You are not allowed to close this support conversation.');
        }

        assignedTo = chat.assignedTo;
        const participants = await findChatParticipantsByChatId(chatId, t);
        participantIds = participants.map((p) => p.userId);
        if (chat.createdBy) participantIds.push(chat.createdBy);

        if (chat.status === CHAT_STATUS.CLOSED) {
            throw new RuntimeError(409, 'Support conversation is already closed.');
        }

        await chat.update(
            {
                status: CHAT_STATUS.CLOSED,
                closedAt: new Date(),
                closedBy: actorUser.id,
            },
            { transaction: t }
        );
        await appendConversationEvent(
            chatId,
            CONVERSATION_EVENT_TYPE.SUPPORT_CLOSED,
            { actorId: actorUser.id },
            t
        );

        await t.commit();
    } catch (err) {
        await t.rollback();
        throw err;
    }

    RealtimeService.notifySupportQueueUpdated({
        action: 'closed',
        chatId,
        assignedTo,
    });
    RealtimeService.notifyChatLifecycleUpdated(
        chatId,
        { status: CHAT_STATUS.CLOSED, assignedTo },
        participantIds
    );

    return await findDetailsChatById(chatId, {}, actorUser.id, token, actorUser);
};

const reopenSupportChat = async (chatId, adminUser, token = null) => {
    if (!isAdminUser(adminUser)) {
        throw new RuntimeError(403, 'Only administrators can reopen support conversations.');
    }

    const t = await sequelize.transaction();
    let participantIds = [];
    let assignedTo = null;

    try {
        const chat = await Chat.findByPk(chatId, {
            transaction: t,
            ...(t?.LOCK?.UPDATE ? { lock: t.LOCK.UPDATE } : {}),
        });
        if (!chat || chat.type !== CHAT_TYPE.SUPPORT) {
            throw new RuntimeError(404, 'Support conversation not found.');
        }

        if (chat.status === CHAT_STATUS.OPEN) {
            throw new RuntimeError(409, 'Support conversation is already open.');
        }

        let assigneeCandidate = chat.assignedTo;
        if (assigneeCandidate && String(assigneeCandidate) !== String(adminUser.id)) {
            try {
                const prevAccess = await MainServerClient.fetchUserAccess(assigneeCandidate);
                const prevPerms = Array.isArray(prevAccess?.permissions) ? prevAccess.permissions : [];
                const prevStillAdmin =
                    Boolean(prevAccess?.active) &&
                    (prevPerms.includes(Permission.ADMIN_ACCESS) || prevPerms.includes(Permission.SUPER_ADMIN_ACCESS));
                if (!prevStillAdmin) {
                    assigneeCandidate = adminUser.id;
                }
            } catch {
                assigneeCandidate = adminUser.id;
            }
        }
        assignedTo = assigneeCandidate || adminUser.id;

        if (
            chat.assignedTo &&
            String(chat.assignedTo) !== String(assignedTo) &&
            String(chat.assignedTo) !== String(chat.createdBy)
        ) {
            await ChatParticipant.destroy({
                where: { chatId, userId: chat.assignedTo },
                transaction: t,
            });
        }

        try {
            await chat.update(
                {
                    status: CHAT_STATUS.OPEN,
                    closedAt: null,
                    closedBy: null,
                    assignedTo,
                },
                { transaction: t }
            );
        } catch (err) {
            if (isUniqueConstraintError(err)) {
                throw new RuntimeError(409, 'Customer already has an active open support conversation.');
            }
            throw err;
        }

        await ChatParticipant.findOrCreate({
            where: { chatId, userId: assignedTo },
            defaults: {
                id: generateUuidV7(),
                chatId,
                userId: assignedTo,
                role: CHAT_MEMBER_TYPE.ADMIN,
            },
            transaction: t,
        });

        await appendConversationEvent(
            chatId,
            CONVERSATION_EVENT_TYPE.SUPPORT_REOPENED,
            { actorId: adminUser.id, targetId: assignedTo },
            t
        );

        const participants = await findChatParticipantsByChatId(chatId, t);
        participantIds = participants.map((p) => p.userId);
        await t.commit();
    } catch (err) {
        await t.rollback();
        throw err;
    }

    RealtimeService.notifySupportQueueUpdated({
        action: 'reopened',
        chatId,
        assignedTo,
    });
    RealtimeService.notifyChatLifecycleUpdated(
        chatId,
        { status: CHAT_STATUS.OPEN, assignedTo },
        participantIds
    );

    return await findDetailsChatById(chatId, {}, adminUser.id, token, adminUser);
};

/* =========================
   ORDER DELIVERY CHAT (STAGE 2)
========================= */

const sanitizePlainLabel = (value) =>
    typeof value === 'string'
        ? value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()
        : '';

const appendSystemMessageInTx = async (
    chat,
    content,
    participantIds = [],
    { incrementUnread = true, tx } = {}
) => {
    const sanitizedContent = String(content || '').trim();
    if (!sanitizedContent || !chat?.id) {
        return null;
    }

    const now = new Date();
    const message = await Message.create(
        {
            id: generateUuidV7(),
            chatId: chat.id,
            senderId: null,
            content: sanitizedContent,
            contentType: CONTENT_TYPE.SYSTEM,
            clientId: null,
        },
        { transaction: tx }
    );

    await chat.update(
        {
            lastSent: now,
            lastMessage: sanitizedContent,
            lastSenderId: null,
        },
        { transaction: tx }
    );

    const uniqueParticipantIds = Array.from(
        new Set((participantIds || []).filter(Boolean).map(String))
    );

    if (uniqueParticipantIds.length > 0 && MessageReceipt && typeof MessageReceipt.bulkCreate === 'function') {
        const receipts = uniqueParticipantIds.map((uid) => ({
            id: generateUuidV7(),
            messageId: message.id,
            userId: uid,
            deliveredAt: now,
            readAt: null,
        }));
        await MessageReceipt.bulkCreate(receipts, {
            ignoreDuplicates: true,
            transaction: tx,
        });
    }

    if (incrementUnread && uniqueParticipantIds.length > 0 && ChatParticipant && typeof ChatParticipant.increment === 'function') {
        await ChatParticipant.increment(
            { unreadMessage: 1 },
            {
                where: {
                    chatId: chat.id,
                    userId: { [Op.in]: uniqueParticipantIds },
                },
                transaction: tx,
            }
        );
    }

    const plainMessage = typeof message.toJSON === 'function' ? message.toJSON() : { ...message };
    return {
        messageData: {
            ...plainMessage,
            createdAt: plainMessage.createdAt || now,
        },
        participantIds: uniqueParticipantIds,
    };
};

const reconcileExistingDeliveryChatInTx = async (
    chat,
    { orderId = null, customerId = null, deliveryManId = null, deliveryManName = null, previousDeliveryManId = null, closed = false, actorId = null },
    tx
) => {
    const resolvedOrderId = orderId || chat.orderId;
    const ownerId = customerId || chat.createdBy;
    const prevAssigned = previousDeliveryManId || chat.assignedTo;
    const finalAssignedTo = deliveryManId || chat.assignedTo;

    const existingParticipants = await findChatParticipantsByChatId(chat.id, tx);
    if (chat.status === CHAT_STATUS.CLOSED) {
        if (closed && !chat.closedBy && actorId) {
            await chat.update({ closedBy: actorId }, { transaction: tx });
        }
        const notifyUserIds = [
            ownerId,
            chat.assignedTo,
            ...existingParticipants.map((p) => p.userId),
        ].filter(Boolean);
        return {
            revokedUserIds: [],
            notifyUserIds: Array.from(new Set(notifyUserIds.map(String))),
            finalStatus: CHAT_STATUS.CLOSED,
            finalAssignedTo: chat.assignedTo,
            systemMessages: [],
        };
    }

    const keepIds = new Set([ownerId, finalAssignedTo].filter(Boolean).map(String));

    const revokedUserIds = existingParticipants
        .map((p) => p.userId)
        .filter((uid) => uid && !keepIds.has(String(uid)));

    if (
        prevAssigned &&
        finalAssignedTo &&
        String(prevAssigned) !== String(finalAssignedTo) &&
        String(prevAssigned) !== String(ownerId)
    ) {
        if (!revokedUserIds.some((uid) => String(uid) === String(prevAssigned))) {
            revokedUserIds.push(prevAssigned);
        }
    }

    if (revokedUserIds.length > 0) {
        await ChatParticipant.destroy({
            where: {
                chatId: chat.id,
                userId: { [Op.in]: revokedUserIds },
            },
            transaction: tx,
        });
    }

    if (ownerId) {
        await ChatParticipant.findOrCreate({
            where: { chatId: chat.id, userId: ownerId },
            defaults: { id: generateUuidV7(), chatId: chat.id, userId: ownerId, role: CHAT_MEMBER_TYPE.MEMBER },
            transaction: tx,
        });
    }

    if (finalAssignedTo) {
        await ChatParticipant.findOrCreate({
            where: { chatId: chat.id, userId: finalAssignedTo },
            defaults: { id: generateUuidV7(), chatId: chat.id, userId: finalAssignedTo, role: CHAT_MEMBER_TYPE.MEMBER },
            transaction: tx,
        });
    }

    const previousAssignedTo = chat.assignedTo;
    const wasAlreadyClosed = chat.status === CHAT_STATUS.CLOSED;
    const prevCourierChanged =
        deliveryManId &&
        previousAssignedTo &&
        String(previousAssignedTo) !== String(deliveryManId);

    const updates = { assignedTo: finalAssignedTo };
    if (closed) {
        updates.status = CHAT_STATUS.CLOSED;
        if (!chat.closedAt) {
            updates.closedAt = new Date();
        }
    }
    if ((closed || wasAlreadyClosed) && !chat.closedBy && actorId) {
        updates.closedBy = actorId;
    }

    await chat.update(updates, { transaction: tx });

    const finalStatus = updates.status || chat.status;
    const notifyUserIds = [ownerId, finalAssignedTo].filter(Boolean);
    const courierLabel = sanitizePlainLabel(deliveryManName) || 'A delivery partner';
    const orderLink = `/orders/${resolvedOrderId}`;
    const systemMessages = [];

    if (prevCourierChanged) {
        await appendConversationEvent(
            chat.id,
            CONVERSATION_EVENT_TYPE.DELIVERY_REASSIGNED,
            {
                actorId,
                targetId: deliveryManId,
                metadata: { from: previousAssignedTo, to: deliveryManId, orderId: resolvedOrderId },
            },
            tx
        );
        const reassignedMsg = await appendSystemMessageInTx(
            chat,
            `Order delivery reassigned to ${courierLabel}. View order details at ${orderLink}`,
            notifyUserIds,
            { incrementUnread: !closed, tx }
        );
        if (reassignedMsg) systemMessages.push(reassignedMsg);
    } else if (!previousAssignedTo && finalAssignedTo && !closed && !wasAlreadyClosed) {
        const assignedMsg = await appendSystemMessageInTx(
            chat,
            `${courierLabel} has been assigned to deliver your order. View order details at ${orderLink}`,
            notifyUserIds,
            { incrementUnread: true, tx }
        );
        if (assignedMsg) systemMessages.push(assignedMsg);
    }

    if (closed && !wasAlreadyClosed) {
        await appendConversationEvent(
            chat.id,
            CONVERSATION_EVENT_TYPE.DELIVERY_CLOSED,
            { actorId, metadata: { orderId: resolvedOrderId } },
            tx
        );
        const closedMsg = await appendSystemMessageInTx(
            chat,
            `Order delivery chat closed. View your order details at ${orderLink}`,
            notifyUserIds,
            { incrementUnread: false, tx }
        );
        if (closedMsg) systemMessages.push(closedMsg);
    }

    return {
        revokedUserIds,
        notifyUserIds,
        finalStatus,
        finalAssignedTo,
        systemMessages,
    };
};

const syncDeliveryChat = async ({
    orderId,
    customerId = null,
    deliveryManId = null,
    deliveryManName = null,
    previousDeliveryManId = null,
    closed = false,
    actorId = null,
}) => {
    if (!orderId || !isValidUuid(orderId)) {
        throw new RuntimeError(400, 'Valid orderId is required.');
    }

    let resolvedDeliveryManName = sanitizePlainLabel(deliveryManName);
    if (deliveryManId && !closed && !resolvedDeliveryManName) {
        try {
            const usersMap = await UserService.getUsersBatch([deliveryManId]);
            const hydratedName = new Map(Object.entries(usersMap || {})).get(String(deliveryManId))?.name;
            if (hydratedName && hydratedName !== 'User') {
                resolvedDeliveryManName = sanitizePlainLabel(hydratedName);
            }
        } catch {
            // Best-effort lookup; fall back to generic label
        }
    }

    const t = await sequelize.transaction();
    let activeTx = t;
    let committed = false;
    let rolledBack = false;
    let chat;
    let revokedUserIds = [];
    let notifyUserIds = [];
    let finalStatus = closed ? CHAT_STATUS.CLOSED : CHAT_STATUS.OPEN;
    let finalAssignedTo = deliveryManId || null;
    let systemMessages = [];

    try {
        chat = await Chat.findOne({
            where: { type: CHAT_TYPE.DELIVERY, orderId },
            transaction: t,
            ...(t?.LOCK?.UPDATE ? { lock: t.LOCK.UPDATE } : {}),
        });

        if (!chat) {
            if (!customerId || !deliveryManId || closed) {
                await t.commit();
                committed = true;
                return { synced: false, skipped: true, orderId };
            }

            try {
                chat = await Chat.create(
                    {
                        id: generateUuidV7(),
                        type: CHAT_TYPE.DELIVERY,
                        status: CHAT_STATUS.OPEN,
                        orderId,
                        createdBy: customerId,
                        assignedTo: deliveryManId,
                        name: `Order #${String(orderId).slice(0, 8)} Delivery`,
                    },
                    { transaction: t }
                );

                await ChatParticipant.bulkCreate(
                    [
                        { id: generateUuidV7(), chatId: chat.id, userId: customerId, role: CHAT_MEMBER_TYPE.MEMBER },
                        { id: generateUuidV7(), chatId: chat.id, userId: deliveryManId, role: CHAT_MEMBER_TYPE.MEMBER },
                    ],
                    { ignoreDuplicates: true, transaction: t }
                );

                await appendConversationEvent(
                    chat.id,
                    CONVERSATION_EVENT_TYPE.DELIVERY_ASSIGNED,
                    { actorId, targetId: deliveryManId, metadata: { orderId } },
                    t
                );
                notifyUserIds = [customerId, deliveryManId];
                const courierLabel = resolvedDeliveryManName || 'A delivery partner';
                const assignedMsg = await appendSystemMessageInTx(
                    chat,
                    `${courierLabel} has been assigned to deliver your order. View order details at /orders/${orderId}`,
                    notifyUserIds,
                    { incrementUnread: true, tx: t }
                );
                if (assignedMsg) systemMessages.push(assignedMsg);
            } catch (err) {
                if (!isUniqueConstraintError(err)) {
                    throw err;
                }
                await t.rollback();
                rolledBack = true;

                const retryTx = await sequelize.transaction();
                activeTx = retryTx;
                rolledBack = false;
                systemMessages = [];

                chat = await Chat.findOne({
                    where: { type: CHAT_TYPE.DELIVERY, orderId },
                    transaction: retryTx,
                    ...(retryTx?.LOCK?.UPDATE ? { lock: retryTx.LOCK.UPDATE } : {}),
                });
                if (!chat) {
                    throw err;
                }

                ({
                    revokedUserIds,
                    notifyUserIds,
                    finalStatus,
                    finalAssignedTo,
                    systemMessages,
                } = await reconcileExistingDeliveryChatInTx(
                    chat,
                    {
                        orderId,
                        customerId,
                        deliveryManId,
                        deliveryManName: resolvedDeliveryManName,
                        previousDeliveryManId,
                        closed,
                        actorId,
                    },
                    retryTx
                ));
            }
        } else {
            ({
                revokedUserIds,
                notifyUserIds,
                finalStatus,
                finalAssignedTo,
                systemMessages,
            } = await reconcileExistingDeliveryChatInTx(
                chat,
                {
                    orderId,
                    customerId,
                    deliveryManId,
                    deliveryManName: resolvedDeliveryManName,
                    previousDeliveryManId,
                    closed,
                    actorId,
                },
                t
            ));
        }

        await activeTx.commit();
        committed = true;
    } catch (err) {
        if (!committed && !rolledBack && activeTx) {
            await activeTx.rollback();
        }
        throw err;
    }

    for (const revokedId of revokedUserIds) {
        RealtimeService.revokeChatAccess(chat.id, revokedId, 'delivery_reassigned');
        RealtimeService.revokeOrderTrackingAccess(orderId, revokedId, 'delivery_reassigned');
    }

    RealtimeService.notifyChatLifecycleUpdated(
        chat.id,
        { status: finalStatus, assignedTo: finalAssignedTo, orderId },
        notifyUserIds
    );

    for (const item of systemMessages) {
        if (item?.messageData) {
            RealtimeService.notifyMessageSent(
                chat.id,
                item.messageData,
                (item.participantIds || notifyUserIds).map((uid) => ({ userId: uid }))
            );
        }
    }

    return {
        synced: true,
        chatId: chat.id,
        orderId,
        status: finalStatus,
        assignedTo: finalAssignedTo,
        revokedUserIds,
    };
};

const openOrSyncDeliveryChatForOrder = async (orderId, actorUser, token = null) => {
    if (!orderId || !isValidUuid(orderId)) {
        throw new RuntimeError(400, 'Invalid orderId format');
    }

    const orderInfo = await MainServerClient.fetchOrderDeliveryParticipants(orderId);
    if (!orderInfo) {
        throw new RuntimeError(404, 'Order delivery information could not be found.');
    }

    const callerId = String(actorUser?.id || '');
    const isCustomer = orderInfo.customerId && String(orderInfo.customerId) === callerId;
    const isAssignedCourier = orderInfo.deliveryManId && String(orderInfo.deliveryManId) === callerId;
    if (!isCustomer && !isAssignedCourier) {
        throw new RuntimeError(403, 'You are not authorized to access delivery chat for this order.');
    }

    if (!orderInfo.deliveryManId) {
        throw new RuntimeError(400, 'No delivery courier has been assigned to this order yet.');
    }

    const syncResult = await syncDeliveryChat({
        orderId: orderInfo.orderId || orderId,
        customerId: orderInfo.customerId,
        deliveryManId: orderInfo.deliveryManId,
        deliveryManName: orderInfo.deliveryManName || null,
        closed: Boolean(orderInfo.deliveryChatClosed),
        actorId: actorUser.id,
    });

    if (!syncResult?.chatId) {
        throw new RuntimeError(400, 'Delivery chat is unavailable for this order state.');
    }

    return await findDetailsChatById(syncResult.chatId, {}, actorUser.id, token, actorUser);
};

const closeDeliveryChatByOrderId = async (orderId, status = null) => {
    if (!orderId || !isValidUuid(orderId)) return null;
    if (status && !TERMINAL_ORDER_STATUSES.has(String(status).toUpperCase())) {
        return null;
    }

    const existing = await Chat.findOne({
        where: { type: CHAT_TYPE.DELIVERY, orderId },
        attributes: ['id', 'status', 'createdBy', 'assignedTo'],
        raw: true,
    });
    if (!existing || existing.status === CHAT_STATUS.CLOSED) {
        return existing;
    }

    return await syncDeliveryChat({
        orderId,
        customerId: existing.createdBy,
        deliveryManId: existing.assignedTo,
        closed: true,
    });
};

const leaveOrDeleteChat = async (chatId, userId) => {
    const t = await sequelize.transaction();
    try {
        await checkChatParticipant(chatId, userId, t);

        const chat = await Chat.findByPk(chatId, {
            attributes: ['id', 'type'],
            transaction: t,
        });
        if (chat && (chat.type === CHAT_TYPE.SUPPORT || chat.type === CHAT_TYPE.DELIVERY)) {
            throw new RuntimeError(403, 'Support and delivery conversations cannot be deleted.');
        }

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
        RealtimeService.revokeChatAccess(chatId, userId, 'left_chat');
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
    checkChatRoomAccess,
    findChatByChatIdAndUserId,
    findOrCreateDirectChat,
    findChatParticipantsByChatId,
    findAllChatParticipantsByUserId,
    getChatType,
    getChatMetadata,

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
    isValidIsoTimestamp,
    buildCursorWhere,

    // Support queue (Stage 1)
    reconcileSupportChatInTx,
    openOrReuseSupportChat,
    openDirectOrSupportTarget,
    findSupportInbox,
    claimSupportChat,
    reassignSupportChat,
    closeSupportChat,
    reopenSupportChat,

    // Delivery chat (Stage 2)
    reconcileExistingDeliveryChatInTx,
    syncDeliveryChat,
    openOrSyncDeliveryChatForOrder,
    closeDeliveryChatByOrderId,
};
