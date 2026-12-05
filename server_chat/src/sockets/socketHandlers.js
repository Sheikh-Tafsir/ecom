const socketIO = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const PubSubService = require('../service/PubSubService');

const { logger } = require('../config/logger');
const { websocketConnectionsActive, socketEventsTotal } = require('../config/metrics');
const RealtimeService = require('../service/RealtimeService');
const socketAuthMiddleware = require('./socketAuthMiddleware');
const socketConnectionHandler = require('./socketConnectionHandler');
const socketChatRoomHandlers = require('./socketChatRoomHandlers');
const {setupPresenceHandler, startPresenceHeartbeat} = require('./socketPresenceHandler');
const setupTypingHandler = require('./socketTypingHandler');
const { initNotificationSubscriber } = require('./socketNotificationHandler');
const { initUserUpdateSubscriber } = require('./socketUserUpdateHandler');
const { setupOrderTrackingHandlers, initOrderTrackingSubscriber } = require('./socketOrderTrackingHandler');

module.exports = (server) => {
    const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS;
    const socketOptions = allowedOrigins
        ? {cors: {origin: allowedOrigins.split(',').map(o => o.trim()), credentials: true}}
        : {};

    const io = socketIO(server, socketOptions);
    RealtimeService.init(io);

    // Setup Redis Adapter for horizontal scaling
    const { pubClient, subClient } = PubSubService.createAdapterClients();
    io.adapter(createAdapter(pubClient, subClient));

    // Start presence heartbeat to refresh TTLs
    startPresenceHeartbeat(io);

    // Initialize notification subscriber for cross-service events
    initNotificationSubscriber(io);

    // Initialize user-update subscriber for chat user cache eviction
    initUserUpdateSubscriber();

    // Initialize live order tracking subscriber (status & courier location updates)
    initOrderTrackingSubscriber(io);

    // Auth middleware
    io.use(socketAuthMiddleware);

    io.on('connection', async (socket) => {
        websocketConnectionsActive.inc();
        socketEventsTotal.inc({ event: 'connection' });
        socket.once('disconnect', () => {
            websocketConnectionsActive.dec();
            socketEventsTotal.inc({ event: 'disconnect' });
        });

        try {
            // Register synchronous socket event listeners before async connect hooks
            // so client emits immediately after 'connect' are never missed.
            socketChatRoomHandlers(io, socket);
            setupPresenceHandler(io, socket);
            setupTypingHandler(io, socket);
            setupOrderTrackingHandlers(io, socket);

            // Connection handling (room joins, presence TTL, user cache warmup)
            await socketConnectionHandler(io, socket);
        } catch (err) {
            logger.error(`Socket connection setup failed for ${socket?.id}:`, err.message);
        }
    });

    return io;
};
