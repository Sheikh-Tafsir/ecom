const { logger } = require('../config/logger');
const { chatRoom, orderRoom, userRoom, permRoom, ADMIN_ROOM } = require('../constants/room.constants');
const {
    MESSAGE_RECEIVE_EVENT,
    CHAT_UPDATED_EVENT,
    MESSAGES_SEEN_EVENT,
    USER_BLOCKED_EVENT,
    USER_PRESENCE_EVENT,
    SUPPORT_QUEUE_UPDATED_EVENT,
    CHAT_ACCESS_REVOKED_EVENT,
    CHAT_LIFECYCLE_UPDATED_EVENT,
    ORDER_STATUS_UPDATED_EVENT,
} = require('../sockets/socketEvents');
const ApiResponse = require('../common/ApiResponse');
const { RECEIVED } = require('../utils/Messages');

/**
 * RealtimeService — Real-time Event Fan-out & Socket.IO Transport Abstraction
 *
 * Centralizes WebSocket broadcasting, room addressing, and active socket queries,
 * completely shielding controllers and domain services from Socket.IO dependencies.
 */
class RealtimeService {
    constructor() {
        this._io = null;
    }

    /**
     * Bind or update the active Socket.IO server instance.
     * @param {import('socket.io').Server} io
     */
    init(io) {
        this._io = io;
        logger.info('RealtimeService initialized with Socket.IO server instance.');
    }

    /**
     * Get the active Socket.IO server instance.
     * @returns {import('socket.io').Server | null}
     */
    getIo() {
        return this._io;
    }

    /* =========================================================================
     * LOW-LEVEL ROOM EMITTERS
     * ========================================================================= */

    /**
     * Emit an event to a specific chat room.
     * @param {string} chatId - Target chat ID
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToChat(chatId, event, payload) {
        if (!this._io) return false;
        this._io.to(chatRoom(chatId)).emit(event, payload);
        return true;
    }

    /**
     * Emit an event to a specific order tracking room.
     * @param {string} orderId - Target order ID
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToOrder(orderId, event, payload) {
        if (!this._io || !orderId) return false;
        this._io.to(orderRoom(orderId)).emit(event, payload);
        return true;
    }

    /**
     * Emit an event to a single user's personal room (all connected devices).
     * @param {string} userId - Target user UUID
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToUser(userId, event, payload) {
        if (!this._io) return false;
        this._io.to(userRoom(userId)).emit(event, payload);
        return true;
    }

    /**
     * Emit an event to multiple users' personal rooms.
     * @param {string[]} userIds - Array of target user UUIDs
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToUsers(userIds, event, payload) {
        if (!this._io || !Array.isArray(userIds) || userIds.length === 0) return false;
        for (const userId of userIds) {
            this._io.to(userRoom(userId)).emit(event, payload);
        }
        return true;
    }

    /**
     * Emit an event to all users possessing a specific permission.
     * @param {string} permission - Permission name/value
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToPermission(permission, event, payload) {
        if (!this._io) return false;
        this._io.to(permRoom(permission)).emit(event, payload);
        return true;
    }

    /**
     * Emit an event once per unique connected socket across multiple permission rooms.
     * @param {string[]} permissions - Permission names/values
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable or rooms empty
     */
    emitToPermissions(permissions, event, payload) {
        if (!this._io || !Array.isArray(permissions) || permissions.length === 0) return false;
        const rooms = Array.from(new Set(permissions.filter(Boolean).map((p) => permRoom(p))));
        if (rooms.length === 0) return false;
        this._io.to(rooms).emit(event, payload);
        return true;
    }

    /**
     * Emit an event to all administrators.
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToAdmins(event, payload) {
        if (!this._io) return false;
        this._io.to(ADMIN_ROOM).emit(event, payload);
        return true;
    }

    /**
     * Emit an event to all connected sockets globally.
     * @param {string} event - Event name
     * @param {any} payload - Event data payload
     * @returns {boolean} True if emitted, false if io is unavailable
     */
    emitToAll(event, payload) {
        if (!this._io) return false;
        this._io.emit(event, payload);
        return true;
    }

    /* =========================================================================
     * HIGH-LEVEL DOMAIN BROADCASTS
     * ========================================================================= */

    /**
     * Broadcast newly sent message to active chat room and participant sidebars.
     * @param {string} chatId
     * @param {object} messageData - Serialized message object
     * @param {Array<{userId: string}|string>} participants - Chat participants
     */
    notifyMessageSent(chatId, messageData, participants = []) {
        if (!this._io) return;

        // 1. Broadcast to active chat room subscribers
        this.emitToChat(chatId, MESSAGE_RECEIVE_EVENT, ApiResponse({
            message: RECEIVED,
            data: messageData,
        }));

        // 2. Broadcast sidebar preview updates to participant personal rooms
        const chatUpdate = {
            chatId,
            lastMessage: messageData.content,
            lastSenderId: messageData.senderId,
            lastSent: messageData.createdAt,
            lastSentId: messageData.id,
            contentType: messageData.contentType,
            ...(messageData.tempId ? { tempId: messageData.tempId } : {}),
        };

        const updateResponse = ApiResponse({
            message: RECEIVED,
            data: chatUpdate,
        });

        for (const p of participants) {
            const userId = typeof p === 'object' && p !== null ? p.userId : p;
            if (userId) {
                this.emitToUser(userId, CHAT_UPDATED_EVENT, updateResponse);
            }
        }
    }

    /**
     * Broadcast read receipts / messages seen state to a chat room.
     * @param {string} chatId
     * @param {string} userId
     * @param {string} lastSeen - ISO timestamp
     */
    notifyMessagesSeen(chatId, userId, lastSeen) {
        this.emitToChat(chatId, MESSAGES_SEEN_EVENT, {
            chatId,
            userId,
            lastSeen,
        });
    }

    /**
     * Broadcast block/unblock state updates to both involved parties.
     * @param {string} userId1
     * @param {string} userId2
     * @param {boolean} blocked
     */
    notifyUserBlocked(userId1, userId2, blocked) {
        const payload = { userId: userId1, blocked };
        this.emitToUser(userId1, USER_BLOCKED_EVENT, payload);
        this.emitToUser(userId2, USER_BLOCKED_EVENT, payload);
    }

    /**
     * Broadcast presence changes (online / offline + lastSeen) to target contact IDs.
     * @param {string[]} contactIds
     * @param {string} userId
     * @param {boolean} online
     * @param {string|null} [lastSeen]
     */
    notifyPresence(contactIds, userId, online, lastSeen = null) {
        const payload = {
            userId,
            online,
            ...(lastSeen ? { lastSeen } : {}),
        };
        this.emitToUsers(contactIds, USER_PRESENCE_EVENT, payload);
    }

    /**
     * Broadcast group event to all specified user personal rooms.
     * @param {string} chatId
     * @param {string} eventName
     * @param {string[]} userIds - Pre-fetched participant user IDs
     */
    notifyGroupEvent(chatId, eventName, userIds = []) {
        if (!chatId || !eventName || userIds.length === 0) return;
        this.emitToUsers(userIds, eventName, ApiResponse({
            message: "Group event",
            data: chatId,
        }));
    }

    /**
     * Notify connected administrators that the support queue changed (opened/claimed/reassigned/closed/new message).
     * @param {object} payload
     */
    notifySupportQueueUpdated(payload = {}) {
        return this.emitToAdmins(SUPPORT_QUEUE_UPDATED_EVENT, ApiResponse({
            message: 'Support queue updated',
            data: payload,
        }));
    }

    /**
     * Broadcast lifecycle state change (claimed, reassigned, closed, reopened) to active room viewers and participants.
     * @param {string} chatId
     * @param {object} payload
     * @param {string[]} userIds
     */
    notifyChatLifecycleUpdated(chatId, payload = {}, userIds = []) {
        if (!this._io || !chatId) return;
        const wrapped = ApiResponse({
            message: 'Chat lifecycle updated',
            data: { chatId, ...payload },
        });
        this.emitToChat(chatId, CHAT_LIFECYCLE_UPDATED_EVENT, wrapped);

        const uniqueUsers = Array.from(new Set((userIds || []).filter(Boolean).map(String)));
        if (uniqueUsers.length > 0) {
            this.emitToUsers(uniqueUsers, CHAT_LIFECYCLE_UPDATED_EVENT, wrapped);
        }
    }

    /**
     * Revoke a user's access to a chat: evict all of their sockets from the chat room and notify personal tabs.
     * Works across cluster instances when the Socket.IO Redis adapter is active.
     * @param {string} chatId
     * @param {string} userId
     * @param {string} [reason]
     * @returns {boolean}
     */
    revokeChatAccess(chatId, userId, reason = 'access_revoked') {
        if (!this._io || !chatId || !userId) return false;
        let success = true;
        try {
            this._io.in(userRoom(userId)).socketsLeave(chatRoom(chatId));
        } catch (err) {
            success = false;
            logger.warn(`RealtimeService: Failed to evict sockets for user ${userId} from chat ${chatId}:`, err.message);
        }
        try {
            this.emitToUser(userId, CHAT_ACCESS_REVOKED_EVENT, ApiResponse({
                message: 'Chat access revoked',
                data: { chatId, reason },
            }));
        } catch (err) {
            success = false;
            logger.warn(`RealtimeService: Failed to notify chat access revocation to user ${userId}:`, err.message);
        }
        return success;
    }

    /**
     * Revoke a user's access to an order tracking room and notify their personal room.
     * @param {string} orderId
     * @param {string} userId
     * @param {string} [reason]
     * @returns {boolean}
     */
    revokeOrderTrackingAccess(orderId, userId, reason = 'delivery_reassigned') {
        if (!this._io || !orderId || !userId) return false;
        let success = true;
        try {
            this._io.in(userRoom(userId)).socketsLeave(orderRoom(orderId));
        } catch (err) {
            success = false;
            logger.warn(`RealtimeService: Failed to evict sockets for user ${userId} from order ${orderId}:`, err.message);
        }
        try {
            this.emitToUser(userId, ORDER_STATUS_UPDATED_EVENT, {
                eventType: 'ACCESS_REVOKED',
                orderId,
                reason,
            });
        } catch (err) {
            success = false;
            logger.warn(`RealtimeService: Failed to notify order tracking revocation to user ${userId}:`, err.message);
        }
        return success;
    }

    /* =========================================================================
     * SOCKET ROOM MANAGEMENT
     * ========================================================================= */

    /**
     * Join a socket to a chat room.
     * @param {import('socket.io').Socket} socket
     * @param {string} chatId
     */
    joinChatRoom(socket, chatId) {
        if (!socket || !chatId) return;
        socket.join(chatRoom(chatId));
    }

    /**
     * Remove a socket from a chat room.
     * @param {import('socket.io').Socket} socket
     * @param {string} chatId
     */
    leaveChatRoom(socket, chatId) {
        if (!socket || !chatId) return;
        socket.leave(chatRoom(chatId));
    }

    /**
     * Join a socket to an order tracking room.
     * @param {import('socket.io').Socket} socket
     * @param {string} orderId
     */
    joinOrderRoom(socket, orderId) {
        if (!socket || !orderId) return;
        socket.join(orderRoom(orderId));
    }

    /**
     * Remove a socket from an order tracking room.
     * @param {import('socket.io').Socket} socket
     * @param {string} orderId
     */
    leaveOrderRoom(socket, orderId) {
        if (!socket || !orderId) return;
        socket.leave(orderRoom(orderId));
    }

    /**
     * Check if a socket has joined a chat room.
     * @param {import('socket.io').Socket} socket
     * @param {string} chatId
     * @returns {boolean}
     */
    isSocketInChatRoom(socket, chatId) {
        if (!socket || !socket.rooms || !chatId) return false;
        return socket.rooms.has(chatRoom(chatId));
    }

    /**
     * Broadcast an event to a chat room excluding the sender socket.
     * @param {import('socket.io').Socket} socket
     * @param {string} chatId
     * @param {string} event
     * @param {any} payload
     */
    broadcastToChatExcept(socket, chatId, event, payload) {
        if (!socket || !chatId) return;
        socket.to(chatRoom(chatId)).emit(event, payload);
    }

    /* =========================================================================
     * CONNECTION & SOCKET QUERIES
     * ========================================================================= */

    /**
     * Forcefully disconnect all active sockets belonging to a user (e.g. on ban or role change).
     * @param {string} userId
     * @returns {boolean} True if disconnect was dispatched, false if io or userId unavailable
     */
    disconnectUser(userId) {
        if (!this._io || !userId) return false;
        try {
            this._io.in(userRoom(userId)).disconnectSockets(true);
            return true;
        } catch (err) {
            logger.warn(`RealtimeService: Failed to disconnect sockets for user ${userId}:`, err.message);
            return false;
        }
    }

    /**
     * Fetch distinct user IDs currently connected to this server/cluster.
     * @returns {Promise<string[]>}
     */
    async getConnectedUserIds() {
        if (!this._io) return [];
        try {
            const sockets = await this._io.fetchSockets();
            const userIds = new Set();
            for (const s of sockets) {
                if (s.user?.id) {
                    userIds.add(s.user.id);
                }
            }
            return Array.from(userIds);
        } catch (err) {
            logger.error('RealtimeService: Failed to fetch connected sockets:', err.message);
            return [];
        }
    }
}

module.exports = new RealtimeService();
