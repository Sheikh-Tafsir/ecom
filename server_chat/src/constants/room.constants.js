// Socket.IO room name builders
const userRoom = (userId) => `user_${userId}`;
const chatRoom = (chatId) => `chat_${chatId}`;
const orderRoom = (orderId) => `order_${orderId}`;
const permRoom = (perm) => `perm_${perm}`;

const ADMIN_ROOM = 'admin_room';

module.exports = {
    userRoom,
    chatRoom,
    orderRoom,
    permRoom,
    ADMIN_ROOM,
};
