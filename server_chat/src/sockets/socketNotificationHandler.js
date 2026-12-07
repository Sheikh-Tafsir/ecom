const PubSubService = require('../service/PubSubService');
const { logger } = require('../config/logger');
const RealtimeService = require('../service/RealtimeService');
const { NOTIFICATION_EVENT } = require('./socketEvents');
const { NOTIFICATION_CHANNEL } = require('../constants/redis.constants');

const handleNotificationMessage = (message) => {
    try {
        const payload = typeof message === 'string' ? JSON.parse(message) : message;
        const { id, recipientType, recipientId, targetPermissions, type, message: notifMessage, link, createdAt } = payload || {};

        const notificationData = {
            id: id || null,
            type,
            message: notifMessage,
            link: link || null,
            createdAt: createdAt || new Date().toISOString()
        };

        let handled = false;

        // 1. Direct to user
        if (recipientId) {
            RealtimeService.emitToUser(recipientId, NOTIFICATION_EVENT, notificationData);
            handled = true;
        }

        // 2. Broadcast once across all target permission rooms (Socket.IO deduplicates per socket)
        if (Array.isArray(targetPermissions) && targetPermissions.length > 0) {
            const permStrings = targetPermissions
                .map((perm) => (typeof perm === 'object' && perm ? (perm.value || perm.name || String(perm)) : String(perm)))
                .filter(Boolean);
            if (permStrings.length > 0) {
                RealtimeService.emitToPermissions(permStrings, NOTIFICATION_EVENT, notificationData);
                handled = true;
            }
        }

        // 3. Backward compatibility for legacy recipientType if not yet handled
        if (!handled && recipientType) {
            const normalizedRecipientType = String(recipientType).toUpperCase();
            if (normalizedRecipientType === 'USER' && recipientId) {
                RealtimeService.emitToUser(recipientId, NOTIFICATION_EVENT, notificationData);
                handled = true;
            } else if (normalizedRecipientType === 'ADMIN') {
                RealtimeService.emitToAdmins(NOTIFICATION_EVENT, notificationData);
                handled = true;
            }
        }

        if (!handled) {
            logger.warn(`[Notification] Unhandled notification payload: ${JSON.stringify(payload)}`);
        }
    } catch (err) {
        logger.error('❌ Failed to process notification message from Redis:', err.message);
    }
};

const initNotificationSubscriber = (io) => {
    if (io) {
        RealtimeService.init(io);
    }
    return PubSubService.subscribe(NOTIFICATION_CHANNEL, handleNotificationMessage);
};

const closeNotificationSubscriber = async () => {
    PubSubService.unsubscribe(NOTIFICATION_CHANNEL, handleNotificationMessage);
};

module.exports = {
    initNotificationSubscriber,
    closeNotificationSubscriber,
    NOTIFICATION_CHANNEL
};
