import { useNotificationStore } from '@/store/useNotificationStore';
import { NOTIFICATION_EVENT } from '@/services/realtime/socketEvents';

export const registerNotificationListeners = (socket, onNotification) => {
  if (!socket) return () => {};

  const handleNotification = (data) => {
    if (data && data.message) {
      useNotificationStore.getState().addAlert({
        id: data.id || null,
        type: data.type,
        message: data.message,
        link: data.link || null,
      });
    }
    if (data && typeof onNotification === 'function') {
      onNotification(data);
    }
  };

  socket.on(NOTIFICATION_EVENT, handleNotification);

  return () => {
    socket.off(NOTIFICATION_EVENT, handleNotification);
  };
};
