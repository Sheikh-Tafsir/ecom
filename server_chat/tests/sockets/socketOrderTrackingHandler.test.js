const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const RedisConfig = require('../../src/config/RedisConfig');
const MainServerClient = require('../../src/service/MainServerClient');
const RealtimeService = require('../../src/service/RealtimeService');
const RuntimeError = require('../../src/common/RuntimeError');
const {
    setupOrderTrackingHandlers,
    handleOrderTrackingMessage,
} = require('../../src/sockets/socketOrderTrackingHandler');
const {
    JOIN_ORDER_TRACKING_EVENT,
    LEAVE_ORDER_TRACKING_EVENT,
    ORDER_LOCATION_UPDATED_EVENT,
    ORDER_STATUS_UPDATED_EVENT,
} = require('../../src/sockets/socketEvents');

test('setupOrderTrackingHandlers joins room when MainServerClient authorizes user', async () => {
    const orderId = 'a0000000-0000-0000-0000-000000000001';
    const joinedRooms = [];
    const socket = new EventEmitter();
    socket.user = { id: '10000000-0000-0000-0000-000000000001', name: 'Alice' };
    socket.join = (room) => joinedRooms.push(room);
    socket.leave = () => {};

    const origCheck = MainServerClient.checkOrderTrackingAccess;
    MainServerClient.checkOrderTrackingAccess = async (oid, uid) => oid === orderId && uid === socket.user.id;

    try {
        setupOrderTrackingHandlers(null, socket);
        const ack = await new Promise((resolve) => {
            socket.emit(JOIN_ORDER_TRACKING_EVENT, { orderId }, resolve);
        });
        assert.strictEqual(ack.success, true);
        assert.deepStrictEqual(joinedRooms, [`order_${orderId}`]);
    } finally {
        MainServerClient.checkOrderTrackingAccess = origCheck;
    }
});

test('setupOrderTrackingHandlers rejects invalid UUID or unauthorized access', async () => {
    const orderId = 'a0000000-0000-0000-0000-000000000001';
    const joinedRooms = [];
    const socket = new EventEmitter();
    socket.user = { id: '10000000-0000-0000-0000-000000000099', name: 'Stranger' };
    socket.join = (room) => joinedRooms.push(room);
    socket.leave = (room) => joinedRooms.push(`left:${room}`);

    const origCheck = MainServerClient.checkOrderTrackingAccess;
    MainServerClient.checkOrderTrackingAccess = async () => false;

    try {
        setupOrderTrackingHandlers(null, socket);

        const badIdAck = await new Promise((resolve) => {
            socket.emit(JOIN_ORDER_TRACKING_EVENT, { orderId: 'not-a-uuid' }, resolve);
        });
        assert.strictEqual(Boolean(badIdAck.success), false);
        assert.strictEqual(badIdAck.error?.global, 'Invalid order ID');

        const deniedAck = await new Promise((resolve) => {
            socket.emit(JOIN_ORDER_TRACKING_EVENT, { orderId }, resolve);
        });
        assert.strictEqual(Boolean(deniedAck.success), false);
        assert.strictEqual(deniedAck.error?.global, 'Access denied to order tracking');
        assert.strictEqual(joinedRooms.length, 0);

        const leaveAck = await new Promise((resolve) => {
            socket.emit(LEAVE_ORDER_TRACKING_EVENT, { orderId }, resolve);
        });
        assert.strictEqual(leaveAck.success, true);
        assert.deepStrictEqual(joinedRooms, [`left:order_${orderId}`]);
    } finally {
        MainServerClient.checkOrderTrackingAccess = origCheck;
    }
});

test('handleOrderTrackingMessage broadcasts location and status updates', () => {
    const emitted = [];
    const origEmitToOrder = RealtimeService.emitToOrder;
    const origEmitToUser = RealtimeService.emitToUser;
    const origEmitToPermission = RealtimeService.emitToPermission;

    RealtimeService.emitToOrder = (oid, event, payload) => {
        emitted.push({ target: `order:${oid}`, event, payload });
        return true;
    };
    RealtimeService.emitToUser = (uid, event, payload) => {
        emitted.push({ target: `user:${uid}`, event, payload });
        return true;
    };
    RealtimeService.emitToPermission = (perm, event, payload) => {
        emitted.push({ target: `perm:${perm}`, event, payload });
        return true;
    };

    try {
        handleOrderTrackingMessage(JSON.stringify({
            eventType: 'LOCATION_UPDATED',
            orderId: 'order-1',
            location: { lat: 23.75, lng: 90.38 },
        }));
        assert.strictEqual(emitted.length, 1);
        assert.strictEqual(emitted[0].target, 'order:order-1');
        assert.strictEqual(emitted[0].event, ORDER_LOCATION_UPDATED_EVENT);

        emitted.length = 0;
        handleOrderTrackingMessage(JSON.stringify({
            eventType: 'STATUS_UPDATED',
            orderId: 'order-1',
            customerId: 'user-1',
            status: 'SHIPPED',
        }));
        assert.strictEqual(emitted.some(e => e.target === 'order:order-1' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'user:user-1' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'perm:delivery_man:access' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
    } finally {
        RealtimeService.emitToOrder = origEmitToOrder;
        RealtimeService.emitToUser = origEmitToUser;
        RealtimeService.emitToPermission = origEmitToPermission;
    }
});

test('handleOrderTrackingMessage scopes STATUS_UPDATED strictly to deliveryManId and evicts previousDeliveryManId', async () => {
    const emitted = [];
    const revoked = [];
    const origEmitToOrder = RealtimeService.emitToOrder;
    const origEmitToUser = RealtimeService.emitToUser;
    const origEmitToPermission = RealtimeService.emitToPermission;
    const origRevokeOrder = RealtimeService.revokeOrderTrackingAccess;

    RealtimeService.emitToOrder = (oid, event, payload) => {
        emitted.push({ target: `order:${oid}`, event, payload });
        return true;
    };
    RealtimeService.emitToUser = (uid, event, payload) => {
        emitted.push({ target: `user:${uid}`, event, payload });
        return true;
    };
    RealtimeService.emitToPermission = (perm, event, payload) => {
        emitted.push({ target: `perm:${perm}`, event, payload });
        return true;
    };
    RealtimeService.revokeOrderTrackingAccess = (orderId, userId, reason) => {
        revoked.push({ orderId, userId, reason });
        return true;
    };

    try {
        // 1. Assigned courier + reassignment evicts previousDeliveryManId and does NOT broadcast to perm:delivery_man:access
        await handleOrderTrackingMessage(JSON.stringify({
            eventType: 'STATUS_UPDATED',
            orderId: 'order-2',
            customerId: 'cust-1',
            deliveryManId: 'courier-new',
            previousDeliveryManId: 'courier-old',
            status: 'SHIPPED',
        }));

        assert.deepStrictEqual(revoked, [{
            orderId: 'order-2',
            userId: 'courier-old',
            reason: 'delivery_reassigned',
        }]);
        assert.strictEqual(emitted.some(e => e.target === 'order:order-2' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'user:cust-1' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'user:courier-new' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'perm:admin:access' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'perm:super_admin:access' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'perm:delivery_man:access'), false);

        // 2. Same deliveryManId on previousDeliveryManId does NOT revoke tracking access
        emitted.length = 0;
        revoked.length = 0;
        await handleOrderTrackingMessage(JSON.stringify({
            eventType: 'STATUS_UPDATED',
            orderId: 'order-2',
            customerId: 'cust-1',
            deliveryManId: 'courier-new',
            previousDeliveryManId: 'courier-new',
            status: 'OUT_FOR_DELIVERY',
        }));
        assert.strictEqual(revoked.length, 0);
        assert.strictEqual(emitted.some(e => e.target === 'user:courier-new' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
        assert.strictEqual(emitted.some(e => e.target === 'perm:delivery_man:access'), false);

        // 3. Unassigned non-SHIPPED order (e.g. CONFIRMED) does NOT broadcast to perm:delivery_man:access
        emitted.length = 0;
        await handleOrderTrackingMessage(JSON.stringify({
            eventType: 'STATUS_UPDATED',
            orderId: 'order-3',
            customerId: 'cust-1',
            status: 'CONFIRMED',
        }));
        assert.strictEqual(emitted.some(e => e.target === 'perm:delivery_man:access'), false);
        assert.strictEqual(emitted.some(e => e.target === 'user:cust-1' && e.event === ORDER_STATUS_UPDATED_EVENT), true);
    } finally {
        RealtimeService.emitToOrder = origEmitToOrder;
        RealtimeService.emitToUser = origEmitToUser;
        RealtimeService.emitToPermission = origEmitToPermission;
        RealtimeService.revokeOrderTrackingAccess = origRevokeOrder;
    }
});

test('setupOrderTrackingHandlers sanitizes non-RuntimeError ack errors', async () => {
    const orderId = 'a0000000-0000-0000-0000-000000000001';
    const socket = new EventEmitter();
    socket.user = { id: '10000000-0000-0000-0000-000000000001', name: 'Alice' };
    socket.join = () => {};
    socket.leave = () => {};

    const origCheck = MainServerClient.checkOrderTrackingAccess;

    try {
        setupOrderTrackingHandlers(null, socket);

        MainServerClient.checkOrderTrackingAccess = async () => {
            throw new Error('ECONNREFUSED postgresql://internal:secret@db:5432');
        };
        const rawErrAck = await new Promise((resolve) => {
            socket.emit(JOIN_ORDER_TRACKING_EVENT, { orderId }, resolve);
        });
        assert.strictEqual(rawErrAck.error?.global, 'Internal server error');

        MainServerClient.checkOrderTrackingAccess = async () => {
            throw new RuntimeError(403, 'Order access disabled');
        };
        const runtimeErrAck = await new Promise((resolve) => {
            socket.emit(JOIN_ORDER_TRACKING_EVENT, { orderId }, resolve);
        });
        assert.strictEqual(runtimeErrAck.error?.global, 'Order access disabled');
    } finally {
        MainServerClient.checkOrderTrackingAccess = origCheck;
    }
});

test.after(async () => {
    try {
        RedisConfig.disconnect();
    } catch {
        // Ignore
    }
});
