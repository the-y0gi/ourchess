import {
  LIVE_ROOMS_LOBBY,
  RoomService,
  formatRoomData,
  isValidRoomId,
  notifyLiveRoomsWatchers,
  publicPlayerView,
  publicSpectatorsView,
} from './room.service.js';
import { buildSocketParticipant } from '../auth/auth.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { TimerService } from '../timer/timer.service.js';
import { BotService } from '../bot/bot.service.js';
import { executeMoveAndBroadcast } from '../game/game.socket.js';
import { notifyRoomPlayersPresence } from '../friends/friend.socket.js';

export { formatRoomData };

export const leaveActiveSocketRoom = (io, socket, targetRoomId = null) => {
  const currentRoom = RoomService.getRoomBySocketId(socket.id);
  if (!currentRoom) return;
  if (targetRoomId && currentRoom.id === targetRoomId) return;

  const result = RoomService.leaveRoom(socket.id);
  if (!result) return;

  const { room, leftRole, roomId } = result;
  if (roomId) {
    socket.leave(roomId);
  }
  if (room) {
    socket.to(roomId).emit(SOCKET_EVENTS.ROOM_USER_LEFT, {
      leftRole,
      socketId: socket.id,
    });
    if (leftRole === 'spectator') {
      io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
        count: room.spectators.length,
        spectators: publicSpectatorsView(room),
      });
    }
    if (leftRole === 'w' || leftRole === 'b') {
      notifyRoomPlayersPresence(io, room, socket.data?.user?.id);
    }
    notifyLiveRoomsWatchers(io);
  }
  if (!room && (leftRole === 'w' || leftRole === 'b')) {
    notifyRoomPlayersPresence(io, null, socket.data?.user?.id);
  }
};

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

        // Prevent one socket from spawning orphaned zombie rooms in RAM
        leaveActiveSocketRoom(io, socket);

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
        notifyRoomPlayersPresence(io, room);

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
        if (!isValidRoomId(roomId)) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Room not found' });
        }
        const participant = buildSocketParticipant(socket);
        if (!participant) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'Authentication required' });
        }

        // Cleanly vacate any previous room before joining another room
        leaveActiveSocketRoom(io, socket, roomId);

        const result = RoomService.joinRoom(roomId, participant);
        if (result.error) {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
        }

        const { room, role, alreadyInSeat } = result;
        socket.join(roomId);

        socket.emit(SOCKET_EVENTS.ROOM_JOINED, {
          roomId: room.id,
          role,
          room: formatRoomData(room, { includeVoice: role !== 'spectator' }),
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
            room: formatRoomData(room, { includeVoice: role !== 'spectator' }),
          });
          if (role === 'w' || role === 'b') {
            notifyRoomPlayersPresence(io, room);
          }

          if (role === 'spectator') {
            io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
              count: room.spectators.length,
              spectators: publicSpectatorsView(room),
            });
            notifyLiveRoomsWatchers(io);
          }
        }

        // If both players are connected & match is active, start timer and game!
        if (
          room.white?.connected &&
          room.black?.connected &&
          room.status === 'IN_PROGRESS' &&
          !room.timers.timerInterval
        ) {
          TimerService.startTimer(io, room);
          io.to(roomId).emit(SOCKET_EVENTS.GAME_START, {
            room: formatRoomData(room),
          });
          notifyLiveRoomsWatchers(io);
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
    if (roomId) {
      socket.leave(roomId);
    }
    if (room) {
      socket.to(roomId).emit(SOCKET_EVENTS.ROOM_USER_LEFT, {
        leftRole,
        socketId: socket.id,
      });
      if (leftRole === 'spectator') {
        io.to(roomId).emit(SOCKET_EVENTS.SPECTATOR_COUNT, {
          count: room.spectators.length,
          spectators: publicSpectatorsView(room),
        });
      }
      if (leftRole === 'w' || leftRole === 'b') {
        notifyRoomPlayersPresence(io, room, socket.data?.user?.id);
      }
      notifyLiveRoomsWatchers(io);
    }
    if (!room && (leftRole === 'w' || leftRole === 'b')) {
      notifyRoomPlayersPresence(io, null, socket.data?.user?.id);
    }
  };

  socket.on(
    SOCKET_EVENTS.LIVE_ROOMS_SUBSCRIBE,
    safeSocketHandler(() => {
      socket.join(LIVE_ROOMS_LOBBY);
      socket.emit(SOCKET_EVENTS.LIVE_ROOMS_UPDATE, {
        rooms: RoomService.getAllRooms(),
      });
    })
  );

  socket.on(
    SOCKET_EVENTS.LIVE_ROOMS_UNSUBSCRIBE,
    safeSocketHandler(() => {
      socket.leave(LIVE_ROOMS_LOBBY);
    })
  );

  socket.on(SOCKET_EVENTS.ROOM_LEAVE, handleLeave);
  socket.on('disconnect', handleLeave);
};
