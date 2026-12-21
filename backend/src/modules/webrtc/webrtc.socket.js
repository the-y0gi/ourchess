import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { GAME_STATUS } from '../../shared/constants/game.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { RoomService } from '../rooms/room.service.js';
import { resolveIceServers } from './iceServers.service.js';

/**
 * Resolve player color and active opponent socketId for a room.
 * Returns null if the sender is not seated as White or Black (blocks spectators from signaling)
 * or if the match has already ended / paused.
 */
const getPlayerRelayContext = (roomId, senderSocketId) => {
  const room = RoomService.getRoom(roomId);
  if (!room) return null;
  if (room.status !== GAME_STATUS.WAITING && room.status !== GAME_STATUS.IN_PROGRESS) {
    return null;
  }

  const senderColor =
    room.white?.socketId === senderSocketId
      ? 'w'
      : room.black?.socketId === senderSocketId
      ? 'b'
      : null;

  if (!senderColor) return null;

  const opponent = senderColor === 'w' ? room.black : room.white;
  const targetSocketId =
    opponent?.connected &&
    !opponent?.isBot &&
    !opponent?.awaitingRoomJoin &&
    opponent?.socketId
      ? opponent.socketId
      : null;

  return { room, senderColor, targetSocketId };
};

const MAX_SDP_LENGTH = 24_000;
const MAX_CANDIDATE_LENGTH = 2_048;

const isValidSdpPayload = (sdpObj) =>
  Boolean(
    sdpObj &&
      typeof sdpObj === 'object' &&
      !Array.isArray(sdpObj) &&
      typeof sdpObj.type === 'string' &&
      sdpObj.type.length <= 32 &&
      typeof sdpObj.sdp === 'string' &&
      sdpObj.sdp.length > 0 &&
      sdpObj.sdp.length <= MAX_SDP_LENGTH
  );

const isValidCandidatePayload = (candObj) =>
  Boolean(
    candObj &&
      typeof candObj === 'object' &&
      !Array.isArray(candObj) &&
      typeof candObj.candidate === 'string' &&
      candObj.candidate.length <= MAX_CANDIDATE_LENGTH
  );

/**
 * WebRTC Signaling Gateway for Peer-to-Peer Player Voice Call
 */
export const registerWebRTCHandlers = (io, socket) => {
  // Resolve STUN/TURN ICE server list over Socket.IO (bypasses HTTP cold-start/CORS edge cases)
  socket.on(SOCKET_EVENTS.WEBRTC_ICE_SERVERS, async (payload, callback) => {
    const ack = typeof payload === 'function' ? payload : callback;
    if (typeof ack !== 'function') return;
    try {
      const forceRefresh = Boolean(
        payload && typeof payload === 'object' && payload.refresh
      );
      const result = await resolveIceServers({ forceRefresh });
      ack({ ok: true, ...result });
    } catch (error) {
      ack({ ok: false, error: error?.message || 'ICE resolution failed' });
    }
  });

  // Relay SDP Offer strictly to opponent player
  socket.on(
    SOCKET_EVENTS.WEBRTC_OFFER,
    safeSocketHandler(({ roomId, offer }) => {
      if (typeof roomId !== 'string' || !isValidSdpPayload(offer)) return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx?.targetSocketId) return;

      io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.WEBRTC_OFFER, {
        offer: { type: offer.type, sdp: offer.sdp },
        senderColor: ctx.senderColor,
        senderSocketId: socket.id,
      });
    })
  );

  // Relay SDP Answer strictly to opponent player
  socket.on(
    SOCKET_EVENTS.WEBRTC_ANSWER,
    safeSocketHandler(({ roomId, answer }) => {
      if (typeof roomId !== 'string' || !isValidSdpPayload(answer)) return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx?.targetSocketId) return;

      io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
        answer: { type: answer.type, sdp: answer.sdp },
        senderColor: ctx.senderColor,
        senderSocketId: socket.id,
      });
    })
  );

  // Relay ICE Candidate strictly to opponent player
  socket.on(
    SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE,
    safeSocketHandler(({ roomId, candidate }) => {
      if (typeof roomId !== 'string' || !isValidCandidatePayload(candidate)) return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx?.targetSocketId) return;

      io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
        candidate: {
          candidate: candidate.candidate,
          sdpMid: typeof candidate.sdpMid === 'string' ? candidate.sdpMid.slice(0, 32) : undefined,
          sdpMLineIndex:
            typeof candidate.sdpMLineIndex === 'number' ? candidate.sdpMLineIndex : undefined,
          usernameFragment:
            typeof candidate.usernameFragment === 'string'
              ? candidate.usernameFragment.slice(0, 128)
              : undefined,
        },
        senderColor: ctx.senderColor,
        senderSocketId: socket.id,
      });
    })
  );

  // Broadcast & persist player's live mic/voice state (Muted / Unmuted / Active)
  socket.on(
    SOCKET_EVENTS.VOICE_STATUS,
    safeSocketHandler(({ roomId, isMuted, isSpeaking, hasVoice }) => {
      if (typeof roomId !== 'string') return;
      const ctx = getPlayerRelayContext(roomId, socket.id);
      if (!ctx) return;

      const nextState = {
        hasVoice: Boolean(hasVoice),
        isMuted: Boolean(isMuted),
      };
      if (!ctx.room.voiceState) {
        ctx.room.voiceState = {
          w: { hasVoice: false, isMuted: true },
          b: { hasVoice: false, isMuted: true },
        };
      }
      ctx.room.voiceState[ctx.senderColor] = nextState;

      // Deliver voice status strictly to the opponent player — never broadcast to spectators
      if (ctx.targetSocketId) {
        io.to(ctx.targetSocketId).emit(SOCKET_EVENTS.VOICE_STATUS, {
          socketId: socket.id,
          color: ctx.senderColor,
          isMuted: nextState.isMuted,
          isSpeaking: Boolean(isSpeaking),
          hasVoice: nextState.hasVoice,
        });
      }
    })
  );
};
