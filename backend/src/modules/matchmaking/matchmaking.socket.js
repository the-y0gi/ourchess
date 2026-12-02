import { RoomService } from '../rooms/room.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { TIME_CONTROLS } from '../../shared/constants/game.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { TimerService } from '../timer/timer.service.js';
import { formatRoomData } from '../rooms/room.socket.js';

// Queues keyed by timeControlKey: e.g. { RAPID_10: [ { socketId, user } ] }
const queues = new Map();

export const registerMatchmakingHandlers = (io, socket) => {
  socket.on(
    SOCKET_EVENTS.MATCHMAKING_JOIN,
    safeSocketHandler(({ timeControlKey = 'RAPID_10', user }) => {
      const validKey =
        typeof timeControlKey === 'string' && Object.hasOwn(TIME_CONTROLS, timeControlKey)
          ? timeControlKey
          : 'RAPID_10';
      const safeUser = user && typeof user === 'object' ? user : {};

      if (!queues.has(validKey)) {
        queues.set(validKey, []);
      }

      const queue = queues.get(validKey);

      // Remove if already in queue
      const filtered = queue.filter((p) => p.socketId !== socket.id);
      queues.set(validKey, filtered);

      // Check if another player is waiting in this queue
      if (filtered.length > 0) {
        const opponent = filtered.shift(); // Dequeue opponent
        const player1Socket = io.sockets.sockets.get(opponent.socketId);
        const player2Socket = socket;

        if (!player1Socket) {
          // Opponent disconnected, put current player in queue
          filtered.push({ socketId: socket.id, user: safeUser });
          return;
        }

        // Randomly assign colors
        const isPlayer1White = Math.random() < 0.5;
        const whiteUser = isPlayer1White ? opponent.user : safeUser;
        const whiteSocket = isPlayer1White ? player1Socket : player2Socket;

        const blackUser = isPlayer1White ? safeUser : opponent.user;
        const blackSocket = isPlayer1White ? player2Socket : player1Socket;

        // Create new Room
        const room = RoomService.createRoom({
          timeControlKey: validKey,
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

        console.log(
          `[Matchmaking] Match created: ${room.id} (${whiteUser?.username || 'Player 1'} vs ${blackUser?.username || 'Player 2'})`
        );
      } else {
        // Put player in waiting queue
        filtered.push({ socketId: socket.id, user: safeUser });
        console.log(`[Matchmaking] ${safeUser?.username || 'Player'} queued for ${validKey}`);
      }
    })
  );

  socket.on(
    SOCKET_EVENTS.MATCHMAKING_LEAVE,
    safeSocketHandler(({ timeControlKey }) => {
      if (typeof timeControlKey === 'string' && queues.has(timeControlKey)) {
        const q = queues.get(timeControlKey).filter((p) => p.socketId !== socket.id);
        queues.set(timeControlKey, q);
      }
    })
  );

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
