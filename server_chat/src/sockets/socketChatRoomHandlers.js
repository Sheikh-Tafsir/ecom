const ChatService = require('../service/ChatService');
const PresenceService = require('../service/PresenceService');
const RealtimeService = require('../service/RealtimeService');
const {JOIN_CHAT_EVENT, LEAVE_CHAT_EVENT} = require('./socketEvents');
const {buildErrorResponse, buildSafeErrorResponse} = require('../utils/ResponseUtils');
const {isValidUuid} = require('../utils/UuidUtils');
const {logger} = require('../config/logger');

const setupChatRoomHandlers = (io, socket) => {
    if (io) {
        RealtimeService.init(io);
    }
    const user = socket.user;

    /**
     * Client emits 'join-chat' when opening a conversation.
     * Server verifies the user is a participant before joining the room.
     */
    socket.on(JOIN_CHAT_EVENT, async (data, ack) => {
        const safeAck = typeof ack === 'function' ? ack : () => {};
        const payload = data && typeof data === 'object' ? data : {};
        const { chatId } = payload;

        try {
            if (!chatId || !isValidUuid(chatId)) {
                return safeAck(buildErrorResponse('Invalid chat ID'));
            }

            // Verify user is authorized to access this chat (participant, or admin inspecting a support ticket)
            if (typeof ChatService.checkChatRoomAccess === 'function') {
                await ChatService.checkChatRoomAccess(chatId, user);
            } else {
                await ChatService.checkChatParticipant(chatId, user.id);
            }

            RealtimeService.joinChatRoom(socket, chatId);
            logger.info(`${user.name} joined chat ${chatId}`);

            // Fetch presence for chat participants to include in the ack
            const participants = await ChatService.findChatParticipantsByChatId(chatId);
            const participantUserIds = participants.map(p => p.userId).filter(uid => uid !== user.id);
            const presence = await PresenceService.getUsersPresence(participantUserIds);
            safeAck({success: true, presence});
        } catch (err) {
            logger.warn(`${user.name} failed to join chat ${chatId}: ${err.message}`);
            safeAck(buildSafeErrorResponse(err));
        }
    });

    /**
     * Client emits 'leave-chat' when switching away from or closing a conversation.
     * No authorization check needed — leaving a room you're not in is a no-op.
     */
    socket.on(LEAVE_CHAT_EVENT, (data, ack) => {
        const safeAck = typeof ack === 'function' ? ack : () => {};
        const payload = data && typeof data === 'object' ? data : {};
        const { chatId } = payload;

        try {
            if (!chatId) {
                return safeAck(buildErrorResponse('Chat ID required'));
            }

            RealtimeService.leaveChatRoom(socket, chatId);
            logger.info(`${user.name} left chat ${chatId}`);

            safeAck({success: true});
        } catch (err) {
            logger.warn(`${user.name} failed to leave chat ${chatId}: ${err.message}`);
            safeAck(buildSafeErrorResponse(err));
        }
    });
};

module.exports = setupChatRoomHandlers;
