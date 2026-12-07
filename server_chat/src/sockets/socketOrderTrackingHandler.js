const MainServerClient = require('../service/MainServerClient');
const PubSubService = require('../service/PubSubService');
const RealtimeService = require('../service/RealtimeService');
const ChatService = require('../service/ChatService');
const {
    JOIN_ORDER_TRACKING_EVENT,
    LEAVE_ORDER_TRACKING_EVENT,
    ORDER_LOCATION_UPDATED_EVENT,
    ORDER_STATUS_UPDATED_EVENT,
} = require('./socketEvents');
const { ORDER_TRACKING_CHANNEL } = require('../constants/redis.constants');
const { buildErrorResponse, buildSafeErrorResponse } = require('../utils/ResponseUtils');
const { isValidUuid } = require('../utils/UuidUtils');
const { logger } = require('../config/logger');

const TERMINAL_ORDER_STATUSES = new Set([
    'DELIVERED',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'RETURNED',
    'REFUNDED',
    'LOST',
]);

const setupOrderTrackingHandlers = (io, socket) => {
    if (io) {
        RealtimeService.init(io);
    }
    const user = socket.user;

    socket.on(JOIN_ORDER_TRACKING_EVENT, async (data, ack) => {
        const safeAck = typeof ack === 'function' ? ack : () => {};
        const payload = data && typeof data === 'object' ? data : {};
        const { orderId } = payload;

        try {
            if (!orderId || !isValidUuid(orderId)) {
                return safeAck(buildErrorResponse('Invalid order ID'));
            }

            const allowed = await MainServerClient.checkOrderTrackingAccess(orderId, user?.id);
            if (!allowed) {
                return safeAck(buildErrorResponse('Access denied to order tracking'));
            }

            RealtimeService.joinOrderRoom(socket, orderId);
            logger.info(`${user?.name || user?.id} joined order tracking room ${orderId}`);
            safeAck({ success: true });
        } catch (err) {
            logger.warn(`Order tracking join failed for ${orderId}: ${err.message}`);
            safeAck(buildSafeErrorResponse(err));
        }
    });

    socket.on(LEAVE_ORDER_TRACKING_EVENT, (data, ack) => {
        const safeAck = typeof ack === 'function' ? ack : () => {};
        try {
            const payload = data && typeof data === 'object' ? data : {};
            const { orderId } = payload;

            if (!orderId) {
                return safeAck(buildErrorResponse('Order ID required'));
            }

            RealtimeService.leaveOrderRoom(socket, orderId);
            safeAck({ success: true });
        } catch (err) {
            logger.warn(`Order tracking leave failed: ${err.message}`);
            safeAck(buildSafeErrorResponse(err));
        }
    });
};

const handleOrderTrackingMessage = async (message) => {
    try {
        const payload = typeof message === 'string' ? JSON.parse(message) : message;
        if (!payload || !payload.orderId) return;

        if (payload.eventType === 'LOCATION_UPDATED' && payload.location) {
            RealtimeService.emitToOrder(payload.orderId, ORDER_LOCATION_UPDATED_EVENT, payload);
            return;
        }

        if (payload.eventType === 'STATUS_UPDATED') {
            if (
                payload.previousDeliveryManId &&
                String(payload.previousDeliveryManId) !== String(payload.deliveryManId || '')
            ) {
                RealtimeService.revokeOrderTrackingAccess(
                    payload.orderId,
                    payload.previousDeliveryManId,
                    'delivery_reassigned'
                );
            }

            const statusStr = String(payload.status || '').toUpperCase();
            RealtimeService.emitToOrder(payload.orderId, ORDER_STATUS_UPDATED_EVENT, payload);
            if (payload.customerId) {
                RealtimeService.emitToUser(payload.customerId, ORDER_STATUS_UPDATED_EVENT, payload);
            }
            if (payload.deliveryManId) {
                RealtimeService.emitToUser(payload.deliveryManId, ORDER_STATUS_UPDATED_EVENT, payload);
            } else if (statusStr === 'SHIPPED') {
                RealtimeService.emitToPermission('delivery_man:access', ORDER_STATUS_UPDATED_EVENT, payload);
            }
            RealtimeService.emitToPermission('admin:access', ORDER_STATUS_UPDATED_EVENT, payload);
            RealtimeService.emitToPermission('super_admin:access', ORDER_STATUS_UPDATED_EVENT, payload);

            if (TERMINAL_ORDER_STATUSES.has(statusStr) && typeof ChatService.closeDeliveryChatByOrderId === 'function') {
                try {
                    await ChatService.closeDeliveryChatByOrderId(payload.orderId, statusStr);
                } catch (closeErr) {
                    logger.warn(`Failed to auto-close delivery chat for order ${payload.orderId}: ${closeErr.message}`);
                }
            }
        }
    } catch (err) {
        logger.error('Failed to process order tracking Redis message:', err.message);
    }
};

const initOrderTrackingSubscriber = (io) => {
    if (io) {
        RealtimeService.init(io);
    }
    return PubSubService.subscribe(ORDER_TRACKING_CHANNEL, handleOrderTrackingMessage);
};

const closeOrderTrackingSubscriber = async () => {
    PubSubService.unsubscribe(ORDER_TRACKING_CHANNEL, handleOrderTrackingMessage);
};

module.exports = {
    setupOrderTrackingHandlers,
    handleOrderTrackingMessage,
    initOrderTrackingSubscriber,
    closeOrderTrackingSubscriber,
    ORDER_TRACKING_CHANNEL,
};
