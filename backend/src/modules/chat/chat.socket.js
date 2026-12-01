import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { RoomService } from '../rooms/room.service.js';

export const registerChatHandlers = (io, socket) => {
  // Text Chat
  socket.on(SOCKET_EVENTS.CHAT_MESSAGE, ({ roomId, text, sender }) => {
    if (!text || !roomId) return;

    io.to(roomId).emit(SOCKET_EVENTS.CHAT_MESSAGE, {
      id: Date.now().toString(),
      text: text.slice(0, 200), // Max 200 chars limit
      sender: sender || 'Player',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  });

  // Emotes (crying king, fire, GG, etc.)
  socket.on(SOCKET_EVENTS.CHAT_EMOTE, ({ roomId, emoteId, sender, senderColor }) => {
    if (!emoteId || !roomId) return;

    const room = RoomService.getRoom(roomId);
    const resolvedColor =
      room?.white?.socketId === socket.id
        ? 'w'
        : room?.black?.socketId === socket.id
        ? 'b'
        : senderColor || 'spectator';

    io.to(roomId).emit(SOCKET_EVENTS.CHAT_EMOTE, {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      emoteId,
      sender: sender || 'Player',
      senderColor: resolvedColor,
      timestamp: Date.now(),
    });
  });
};
