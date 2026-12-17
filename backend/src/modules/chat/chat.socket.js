import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { RoomService } from '../rooms/room.service.js';

const resolveRoomSender = (room, socketId) => {
  const role = RoomService.getParticipantRole(room, socketId);
  if (!role) return null;

  if (role === 'w') {
    return { senderColor: 'w', sender: room.white?.username || 'White' };
  }
  if (role === 'b') {
    return { senderColor: 'b', sender: room.black?.username || 'Black' };
  }

  const spectator = room.spectators?.find((s) => s.socketId === socketId);
  return { senderColor: 'spectator', sender: spectator?.username || 'Spectator' };
};

export const registerChatHandlers = (io, socket) => {
  // Text Chat
  socket.on(
    SOCKET_EVENTS.CHAT_MESSAGE,
    safeSocketHandler(({ roomId, text }) => {
      if (typeof roomId !== 'string' || typeof text !== 'string') return;

      const cleanText = text.trim().slice(0, 200);
      if (!cleanText) return;

      const room = RoomService.getRoom(roomId);
      const participant = resolveRoomSender(room, socket.id);
      if (!participant) return;

      io.to(roomId).emit(SOCKET_EVENTS.CHAT_MESSAGE, {
        id: Date.now().toString(),
        text: cleanText,
        sender: participant.sender,
        senderColor: participant.senderColor,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    })
  );

  // Emotes (crying king, fire, GG, etc.) — supports targeted spectator reactions ('w' | 'b' | 'both')
  socket.on(
    SOCKET_EVENTS.CHAT_EMOTE,
    safeSocketHandler(({ roomId, emoteId, targetColor }) => {
      if (typeof roomId !== 'string' || typeof emoteId !== 'string') return;

      const cleanEmoteId = emoteId.trim().slice(0, 32);
      if (!cleanEmoteId) return;

      const room = RoomService.getRoom(roomId);
      const participant = resolveRoomSender(room, socket.id);
      if (!participant) return;

      let resolvedTarget = participant.senderColor;
      if (participant.senderColor === 'spectator') {
        resolvedTarget =
          targetColor === 'w' || targetColor === 'b' || targetColor === 'both'
            ? targetColor
            : 'both';
      }

      io.to(roomId).emit(SOCKET_EVENTS.CHAT_EMOTE, {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        emoteId: cleanEmoteId,
        sender: participant.sender,
        senderColor: participant.senderColor,
        targetColor: resolvedTarget,
        timestamp: Date.now(),
      });
    })
  );
};
