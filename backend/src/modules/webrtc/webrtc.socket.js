import { SOCKET_EVENTS } from '../../shared/constants/events.js';

/**
 * WebRTC Signaling Gateway for Peer-to-Peer Voice Call
 */
export const registerWebRTCHandlers = (io, socket) => {
  // Relay SDP Offer
  socket.on(SOCKET_EVENTS.WEBRTC_OFFER, ({ roomId, offer }) => {
    socket.to(roomId).emit(SOCKET_EVENTS.WEBRTC_OFFER, {
      offer,
      senderSocketId: socket.id,
    });
  });

  // Relay SDP Answer
  socket.on(SOCKET_EVENTS.WEBRTC_ANSWER, ({ roomId, answer }) => {
    socket.to(roomId).emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
      answer,
      senderSocketId: socket.id,
    });
  });

  // Relay ICE Candidate
  socket.on(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, ({ roomId, candidate }) => {
    socket.to(roomId).emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
      candidate,
      senderSocketId: socket.id,
    });
  });

  // Voice status change (Muted / Unmuted / Speaking)
  socket.on(SOCKET_EVENTS.VOICE_STATUS, ({ roomId, isMuted, isSpeaking }) => {
    socket.to(roomId).emit(SOCKET_EVENTS.VOICE_STATUS, {
      socketId: socket.id,
      isMuted,
      isSpeaking,
    });
  });
};
