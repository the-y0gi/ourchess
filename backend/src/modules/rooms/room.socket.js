import { RoomService } from './room.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { TimerService } from '../timer/timer.service.js';

export const registerRoomHandlers = (io, socket) => {
  // Create Room
  socket.on(
    SOCKET_EVENTS.ROOM_CREATE,
    safeSocketHandler(({ timeControlKey, user }) => {
      try {
        const room = RoomService.createRoom({
          timeControlKey,
          creator: { ...(user && typeof user === 'object' ? user : {}), socketId: socket.id },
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
    safeSocketHandler(({ roomId, user }) => {
      try {
        if (typeof roomId !== 'string' || !roomId) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found' });
        }
        const result = RoomService.joinRoom(roomId, {
          ...(user && typeof user === 'object' ? user : {}),
          socketId: socket.id,
        });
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
              ? room.white
              : role === 'b'
              ? room.black
              : { ...(user && typeof user === 'object' ? user : {}), socketId: socket.id };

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

        if (!alreadyInSeat) {
          console.log(`[User Joined] ${user?.username || 'User'} joined ${roomId} as ${role}`);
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

export const formatRoomData = (room) => {
  return {
    id: room.id,
    status: room.status,
    timeControl: room.timeControl,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    turn: room.chess.turn(),
    isCheck: room.chess.isCheck(),
    white: room.white,
    black: room.black,
    spectatorCount: room.spectators.length,
    timers: {
      whiteTime: room.timers.whiteTime,
      blackTime: room.timers.blackTime,
      activePlayer: room.timers.activePlayer,
      isPaused: TimerService.isPaused(room),
      moveCount: room.moves.length,
    },
    capturedPieces: room.capturedPieces,
    moves: room.moves,
  };
};
