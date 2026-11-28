import { RoomService } from '../rooms/room.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { formatRoomData } from '../rooms/room.socket.js';

export const registerSpectatorHandlers = (io, socket) => {
  socket.on(SOCKET_EVENTS.SPECTATOR_JOIN, ({ roomId, user }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) {
      return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found for spectating' });
    }

    // Join socket room
    socket.join(roomId);

    // Add to spectators array
    const existing = room.spectators.find((s) => s.socketId === socket.id);
    if (!existing) {
      room.spectators.push({
        id: user?.id || socket.id,
        username: user?.username || `Spectator_${room.spectators.length + 1}`,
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

    console.log(`[Spectator] ${user?.username || 'Guest'} started watching game ${roomId}`);
  });

  socket.on(SOCKET_EVENTS.SPECTATOR_LEAVE, ({ roomId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return;

    room.spectators = room.spectators.filter((s) => s.socketId !== socket.id);
    socket.leave(roomId);

    io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
      count: room.spectators.length,
    });
  });
};
