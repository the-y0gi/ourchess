import { RoomService } from '../rooms/room.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { TimerService } from '../timer/timer.service.js';
import { formatRoomData } from '../rooms/room.socket.js';

// Queues keyed by timeControlKey: e.g. { RAPID_10: [ { socketId, user } ] }
const queues = new Map();

export const registerMatchmakingHandlers = (io, socket) => {
  socket.on(SOCKET_EVENTS.MATCHMAKING_JOIN, ({ timeControlKey = 'RAPID_10', user }) => {
    if (!queues.has(timeControlKey)) {
      queues.set(timeControlKey, []);
    }

    const queue = queues.get(timeControlKey);

    // Remove if already in queue
    const filtered = queue.filter((p) => p.socketId !== socket.id);
    queues.set(timeControlKey, filtered);

    // Check if another player is waiting in this queue
    if (filtered.length > 0) {
      const opponent = filtered.shift(); // Dequeue opponent
      const player1Socket = io.sockets.sockets.get(opponent.socketId);
      const player2Socket = socket;

      if (!player1Socket) {
        // Opponent disconnected, put current player in queue
        filtered.push({ socketId: socket.id, user });
        return;
      }

      // Randomly assign colors
      const isPlayer1White = Math.random() < 0.5;
      const whiteUser = isPlayer1White ? opponent.user : user;
      const whiteSocket = isPlayer1White ? player1Socket : player2Socket;

      const blackUser = isPlayer1White ? user : opponent.user;
      const blackSocket = isPlayer1White ? player2Socket : player1Socket;

      // Create new Room
      const room = RoomService.createRoom({
        timeControlKey,
        creator: { ...whiteUser, socketId: whiteSocket.id },
      });

      // Join black
      RoomService.joinRoom(room.id, { ...blackUser, socketId: blackSocket.id });

      // Join sockets to room
      whiteSocket.join(room.id);
      blackSocket.join(room.id);

      // Start Timers
      TimerService.startTimer(io, room);

      // Emit MATCHMAKING_FOUND to both
      whiteSocket.emit(SOCKET_EVENTS.MATCHMAKING_FOUND, {
        roomId: room.id,
        role: 'w',
        room: formatRoomData(room),
      });

      blackSocket.emit(SOCKET_EVENTS.MATCHMAKING_FOUND, {
        roomId: room.id,
        role: 'b',
        room: formatRoomData(room),
      });

      io.to(room.id).emit(SOCKET_EVENTS.GAME_START, {
        room: formatRoomData(room),
      });

      console.log(`[Matchmaking] Match created: ${room.id} (${whiteUser.username} vs ${blackUser.username})`);
    } else {
      // Put player in waiting queue
      filtered.push({ socketId: socket.id, user });
      console.log(`[Matchmaking] ${user?.username || 'Player'} queued for ${timeControlKey}`);
    }
  });

  socket.on(SOCKET_EVENTS.MATCHMAKING_LEAVE, ({ timeControlKey }) => {
    if (queues.has(timeControlKey)) {
      const q = queues.get(timeControlKey).filter((p) => p.socketId !== socket.id);
      queues.set(timeControlKey, q);
    }
  });

  socket.on('disconnect', () => {
    // Clean up queues on disconnect
    for (const [key, q] of queues.entries()) {
      queues.set(
        key,
        q.filter((p) => p.socketId !== socket.id)
      );
    }
  });
};
