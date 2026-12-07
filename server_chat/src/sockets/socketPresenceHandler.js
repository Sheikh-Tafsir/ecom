const PresenceService = require('../service/PresenceService');
const RealtimeService = require('../service/RealtimeService');
const { PRESENCE_QUERY_EVENT } = require('./socketEvents');
const { findContactUserIds } = require('../service/ChatService');
const { isValidUuid } = require('../utils/UuidUtils');
const { logger } = require('../config/logger');

/**
 * Track user coming online.
 * Delegates presence storage to PresenceService.
 * If user just came online, broadcasts presence to active contacts via RealtimeService.
 */
const trackConnect = async (io, socket) => {
    const userId = socket.user?.id;
    const socketId = socket.id;

    const { isNewlyOnline } = await PresenceService.addConnection(userId, socketId);
    if (isNewlyOnline) {
        // User just came online — broadcast to contacts
        const contactIds = await findContactUserIds(userId);
        RealtimeService.notifyPresence(contactIds, userId, true);
    }
};

/**
 * Track user going offline.
 * Delegates presence removal to PresenceService.
 * If user went fully offline (no other active sockets), broadcasts offline event with lastSeen.
 */
const trackDisconnect = async (io, socket) => {
    const userId = socket.user?.id;
    const socketId = socket.id;

    const { isNowOffline, lastSeen } = await PresenceService.removeConnection(userId, socketId);
    if (isNowOffline) {
        const contactIds = await findContactUserIds(userId);
        RealtimeService.notifyPresence(contactIds, userId, false, lastSeen);
    }
};

/**
 * Register presence-query event handler on a socket.
 * Client sends an array of userIds, server responds with bulk presence.
 */
const setupPresenceHandler = (io, socket) => {
    socket.on(PRESENCE_QUERY_EVENT, async (data, ack) => {
        const safeAck = typeof ack === 'function' ? ack : () => {};
        try {
            const payload = data && typeof data === 'object' ? data : {};
            const { userIds } = payload;
            if (!Array.isArray(userIds) || userIds.length === 0) {
                return safeAck({});
            }

            // Cap at 500 to prevent abuse, and filter to valid UUIDs only
            const validUserIds = Array.from(new Set(
                userIds.slice(0, 500).filter((uid) => isValidUuid(uid))
            ));
            if (validUserIds.length === 0) {
                return safeAck({});
            }

            const presenceMap = await PresenceService.getUsersPresence(validUserIds);
            safeAck(presenceMap);
        } catch (err) {
            logger.error(`Presence query failed for ${socket.user?.id}:`, err.message);
            safeAck({});
        }
    });
};

/**
 * Heartbeat: refresh TTL for all connected sockets' users.
 * Runs every 60s. Prevents zombie presence entries if EXPIRE was missed.
 */
const startPresenceHeartbeat = (io) => {
    const interval = setInterval(async () => {
        try {
            const activeUserIds = await RealtimeService.getConnectedUserIds();

            if (activeUserIds.length > 0) {
                await PresenceService.refreshHeartbeat(activeUserIds);
                logger.info(`Presence heartbeat: refreshed TTL for ${activeUserIds.length} users`);
            }
        } catch (err) {
            logger.error('Presence heartbeat failed:', err.message);
        }
    }, 60_000);

    // Allow process to exit cleanly
    interval.unref();

    return interval;
};

module.exports = {
    trackConnect,
    trackDisconnect,
    setupPresenceHandler,
    startPresenceHeartbeat,
};
