import {
  RoomService,
  isValidRoomId,
  notifyLiveRoomsWatchers,
  publicSpectatorsView,
} from '../rooms/room.service.js';
import { buildSocketParticipant } from '../auth/auth.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { formatRoomData, leaveActiveSocketRoom } from '../rooms/room.socket.js';

export const registerSpectatorHandlers = (io, socket) => {
  socket.on(
    SOCKET_EVENTS.SPECTATOR_JOIN,
    safeSocketHandler(({ roomId }) => {
      if (!isValidRoomId(roomId)) return;
      const room = RoomService.getRoom(roomId);
      if (!room) {
        return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found for spectating' });
      }

      const participant = buildSocketParticipant(socket);
      if (!participant) return;

      leaveActiveSocketRoom(io, socket, roomId);

      const result = RoomService.joinAsSpectator(roomId, participant);
      if (result.error) {
        return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
      }

      const { role, alreadyInSeat } = result;
      socket.join(roomId);

      // Strip live voice status from spectator payloads so player audio metadata stays private
      socket.emit(SOCKET_EVENTS.ROOM_JOINED, {
        roomId: room.id,
        role,
        room: formatRoomData(room, { includeVoice: role !== 'spectator' }),
      });

      io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
        count: room.spectators.length,
        spectators: publicSpectatorsView(room),
      });
      notifyLiveRoomsWatchers(io);

      if (!alreadyInSeat && role === 'spectator') {
        console.log(`[Spectator] ${participant.username || 'Spectator'} started watching ${roomId}`);
      }
    })
  );

  socket.on(
    SOCKET_EVENTS.SPECTATOR_LEAVE,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room) return;

      const left = RoomService.leaveRoom(socket.id);
      socket.leave(roomId);
      if (left?.room) {
        io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
          count: left.room.spectators.length,
          spectators: publicSpectatorsView(left.room),
        });
        notifyLiveRoomsWatchers(io);
        return;
      }

      room.spectators = room.spectators.filter((s) => s.socketId !== socket.id);
      io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
        count: room.spectators.length,
        spectators: publicSpectatorsView(room),
      });
      notifyLiveRoomsWatchers(io);
    })
  );
};
