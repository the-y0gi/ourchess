import { RoomService, formatRoomData, publicPlayerView } from './room.service.js';
import { buildSocketParticipant } from '../auth/auth.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { TimerService } from '../timer/timer.service.js';
import { BotService } from '../bot/bot.service.js';
import { executeMoveAndBroadcast } from '../game/game.socket.js';

export { formatRoomData };

export const registerRoomHandlers = (io, socket) => {
  // Create Room
  socket.on(
    SOCKET_EVENTS.ROOM_CREATE,
    safeSocketHandler(({ timeControlKey }) => {
      try {
        const participant = buildSocketParticipant(socket);
        if (!participant) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Authentication required' });
        }

        const room = RoomService.createRoom({
          timeControlKey,
          creator: participant,
          matchType: 'private',
        });

        socket.join(room.id);
        socket.emit(SOCKET_EVENTS.ROOM_JOINED, {
          roomId: room.id,
          role: 'w',
          room: formatRoomData(room),
        });

        console.log(`[Room Created] ID: ${room.id} by ${room.white?.username || 'Guest'}`);
      } catch (error) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: error.message });
      }
    })
  );

  // Join Room
  socket.on(
    SOCKET_EVENTS.ROOM_JOIN,
    safeSocketHandler(({ roomId }) => {
      try {
        if (typeof roomId !== 'string' || !roomId) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found' });
        }
        const participant = buildSocketParticipant(socket);
        if (!participant) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Authentication required' });
        }

        const result = RoomService.joinRoom(roomId, participant);
        if (result.error) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
        }

        const { room, role, alreadyInSeat } = result;
        socket.join(roomId);

        socket.emit(SOCKET_EVENTS.ROOM_JOINED, {
          roomId: room.id,
          role,
          room: formatRoomData(room),
        });

        // Notify others only on genuine new join or reconnect using canonical room player record
        if (!alreadyInSeat) {
          const canonicalUser =
            role === 'w'
              ? publicPlayerView(room.white)
              : role === 'b'
              ? publicPlayerView(room.black)
              : { ...participant };

          socket.to(roomId).emit(SOCKET_EVENTS.ROOM_USER_JOINED, {
            role,
            user: canonicalUser,
            room: formatRoomData(room),
          });
        }

        // If both players joined, start timer and game!
        if (room.white && room.black && room.status === 'IN_PROGRESS' && !room.timers.timerInterval) {
          TimerService.startTimer(io, room);
          io.to(roomId).emit(SOCKET_EVENTS.GAME_START, {
            room: formatRoomData(room),
          });
        }

        // Start Bot's opening move right after the matched client renders the game room
        if (role === 'w' || role === 'b') {
          if (room.awaitingJoinTimeout) {
            clearTimeout(room.awaitingJoinTimeout);
            room.awaitingJoinTimeout = null;
          }
          BotService.handleHumanRoomJoined(io, room, executeMoveAndBroadcast);
        }

        if (!alreadyInSeat) {
          console.log(`[User Joined] ${participant.username} joined ${roomId} as ${role}`);
        }
      } catch (error) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: error.message });
      }
    })
  );

  // Leave Room / Disconnect
  const handleLeave = () => {
    const result = RoomService.leaveRoom(socket.id);
    if (!result) return;

    const { room, leftRole, roomId } = result;
    if (room) {
      socket.to(roomId).emit(SOCKET_EVENTS.ROOM_USER_LEFT, {
        leftRole,
        socketId: socket.id,
      });
    }
  };

  socket.on(SOCKET_EVENTS.ROOM_LEAVE, handleLeave);
  socket.on('disconnect', handleLeave);
};
