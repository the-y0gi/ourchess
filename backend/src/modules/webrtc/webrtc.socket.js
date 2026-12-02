import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { RoomService } from '../rooms/room.service.js';

/**
 * Resolve player color and active opponent socketId for a room.
 * Returns null if the sender is not seated as White or Black (blocks spectators from signaling).
 */
const getPlayerRelayContext = (roomId, senderSocketId) => {
  const room = RoomService.getRoom(roomId);
  if (!room) return null;

  const senderColor =
    room.white?.socketId === senderSocketId
      ? 'w'
      : room.black?.socketId === senderSocketId
      ? 'b'
      : null;

  if (!senderColor) return null;

  const opponent = senderColor === 'w' ? room.black : room.white;
  const targetSocketId =
    opponent?.connected && opponent?.socketId ? opponent.socketId : null;

  return { senderColor, targetSocketId };
};

/**
 * WebRTC Signaling Gateway for Peer-to-Peer Player Voice Call
 */
export const registerWebRTCHandlers = (io, socket) => {
  // Relay SDP Offer strictly to opponent player
  socket.on(
    SOCKET_EVENTS.WEBRTC_OFFER,
    safeSocketHandler(({ roomId, offer }) => {
      if (typeof roomId !== 'string') return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx?.targetSocketId || !offer) return;

      io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.WEBRTC_OFFER, {
        offer,
        senderColor: ctx.senderColor,
        senderSocketId: socket.id,
      });
    })
  );

  // Relay SDP Answer strictly to opponent player
  socket.on(
    SOCKET_EVENTS.WEBRTC_ANSWER,
    safeSocketHandler(({ roomId, answer }) => {
      if (typeof roomId !== 'string') return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx?.targetSocketId || !answer) return;

      io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
        answer,
        senderColor: ctx.senderColor,
        senderSocketId: socket.id,
      });
    })
  );

  // Relay ICE Candidate strictly to opponent player
  socket.on(
    SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE,
    safeSocketHandler(({ roomId, candidate }) => {
      if (typeof roomId !== 'string') return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx?.targetSocketId || !candidate) return;

      io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
        candidate,
        senderColor: ctx.senderColor,
        senderSocketId: socket.id,
      });
    })
  );

  // Broadcast player's live mic/voice state (Muted / Unmuted / Active)
  socket.on(
    SOCKET_EVENTS.VOICE_STATUS,
    safeSocketHandler(({ roomId, isMuted, isSpeaking, hasVoice }) => {
      if (typeof roomId !== 'string') return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx) return;

      socket.to(roomId).emit(SOCKET_EVENTS.VOICE_STATUS, {
        socketId: socket.id,
        color: ctx.senderColor,
        isMuted: Boolean(isMuted),
        isSpeaking: Boolean(isSpeaking),
        hasVoice: Boolean(hasVoice),
      });
    })
  );
};
