import { RoomService } from '../rooms/room.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { formatRoomData } from '../rooms/room.socket.js';

export const registerSpectatorHandlers = (io, socket) => {
  socket.on(
    SOCKET_EVENTS.SPECTATOR_JOIN,
    safeSocketHandler(({ roomId, user }) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room) {
        return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found for spectating' });
      }

      // Join socket room
      socket.join(roomId);

      // Add to spectators array
      const rawName = typeof user?.username === 'string' ? user.username.trim().slice(0, 24) : '';
      const safeName = rawName || `Spectator_${room.spectators.length + 1}`;
      const existing = room.spectators.find((s) => s.socketId === socket.id);
      if (!existing) {
        room.spectators.push({
          id: typeof user?.id === 'string' ? user.id : socket.id,
          username: safeName,
          socketId: socket.id,
        });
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
