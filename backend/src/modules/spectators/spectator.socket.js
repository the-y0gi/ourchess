import { RoomService } from '../rooms/room.service.js';
import { buildSocketParticipant } from '../auth/auth.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { formatRoomData } from '../rooms/room.socket.js';

export const registerSpectatorHandlers = (io, socket) => {
  socket.on(
    SOCKET_EVENTS.SPECTATOR_JOIN,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room) {
        return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found for spectating' });
      }

      const participant = buildSocketParticipant(socket);
      if (!participant) return;

      const existingRole = RoomService.getParticipantRole(room, socket.id);
      if (existingRole === 'w' || existingRole === 'b') {
        return;
      }

      // Join socket room
      socket.join(roomId);

      // Add to spectators array using server-verified user identity
      const safeName = participant.username || `Spectator_${room.spectators.length + 1}`;
      const existing = room.spectators.find(
        (s) => s.socketId === socket.id || (participant.id && s.id === participant.id)
      );
      if (!existing) {
        room.spectators.push({
          id: participant.id,
          username: safeName,
          socketId: socket.id,
        });
      } else {
        existing.socketId = socket.id;
        existing.username = safeName;
      }

      // Send full current room state to the spectator
      socket.emit(SOCKET_EVENTS.ROOM_JOINED, {
        roomId,
        role: 'spectator',
        room: formatRoomData(room),
      });

      // Broadcast updated spectator count
      io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
        count: room.spectators.length,
      });

      console.log(`[Spectator] ${safeName} started watching game ${roomId}`);
    })
  );

  socket.on(
    SOCKET_EVENTS.SPECTATOR_LEAVE,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room) return;

      room.spectators = room.spectators.filter((s) => s.socketId !== socket.id);
      socket.leave(roomId);

      io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
        count: room.spectators.length,
      });
    })
  );
};
