'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { RTC_CONFIG } from '@/lib/webrtc/peerConnection';

interface UseWebRTCProps {
  socket: Socket | null;
  roomId: string;
  isGameActive: boolean;
}

export const useWebRTC = ({ socket, roomId, isGameActive }: UseWebRTCProps) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isPeerConnected, setIsPeerConnected] = useState(false);
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const [remoteAudioActive, setRemoteAudioActive] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize or get PeerConnection
  const getOrCreatePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    // Send ICE candidate to peer
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
          roomId,
          candidate: event.candidate,
        });
      }
    };

    // Receive remote audio track
    pc.ontrack = (event) => {
      console.log('[WebRTC] Received remote audio track');
      if (remoteAudioRef.current && event.streams[0]) {
        remoteAudioRef.current.srcObject = event.streams[0];
        remoteAudioRef.current.play().catch((err) => console.warn('Audio auto-play blocked:', err));
        setRemoteAudioActive(true);
      }
    };

    pc.onconnectionstatechange = () => {
      console.log('[WebRTC] Connection state:', pc.connectionState);
      if (pc.connectionState === 'connected') {
        setIsPeerConnected(true);
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        setIsPeerConnected(false);
        setRemoteAudioActive(false);
      }
    };

    return pc;
  }, [socket, roomId]);

  // Request Microphone and Add Tracks
  const startVoice = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;
      setHasMicPermission(true);

      const pc = getOrCreatePeerConnection();
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // Create and send SDP Offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket?.emit(SOCKET_EVENTS.WEBRTC_OFFER, {
        roomId,
        offer,
      });

      console.log('[WebRTC] Voice started and offer sent');
    } catch (err) {
      console.warn('[WebRTC] Microphone permission denied or unavailable:', err);
      setHasMicPermission(false);
    }
  }, [getOrCreatePeerConnection, socket, roomId]);

  // Mute / Unmute Microphone
  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        const newMuteState = !audioTrack.enabled;
        setIsMuted(newMuteState);

        socket?.emit(SOCKET_EVENTS.VOICE_STATUS, {
          roomId,
          isMuted: newMuteState,
        });
      }
    }
  }, [socket, roomId]);

  // Listen to signaling events from socket
  useEffect(() => {
    if (!socket || !roomId) return;

    // Handle incoming SDP Offer
    const handleOffer = async ({ offer }: { offer: RTCSessionDescriptionInit }) => {
      console.log('[WebRTC] Received SDP Offer from opponent');
      try {
        const pc = getOrCreatePeerConnection();

        // Get local mic if not yet attached
        if (!localStreamRef.current) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            localStreamRef.current = stream;
            setHasMicPermission(true);
            stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          } catch (e) {
            console.warn('[WebRTC] Listening only (mic not available):', e);
          }
        }

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
          roomId,
          answer,
        });
      } catch (err) {
        console.error('[WebRTC] Error handling offer:', err);
      }
    };

    // Handle incoming SDP Answer
    const handleAnswer = async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      console.log('[WebRTC] Received SDP Answer');
      try {
        const pc = getOrCreatePeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      } catch (err) {
        console.error('[WebRTC] Error setting remote description:', err);
      }
    };

    // Handle ICE Candidate
    const handleCandidate = async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      try {
        const pc = getOrCreatePeerConnection();
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error('[WebRTC] Error adding ICE candidate:', err);
      }
    };

    socket.on(SOCKET_EVENTS.WEBRTC_OFFER, handleOffer);
    socket.on(SOCKET_EVENTS.WEBRTC_ANSWER, handleAnswer);
    socket.on(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, handleCandidate);

    return () => {
      socket.off(SOCKET_EVENTS.WEBRTC_OFFER, handleOffer);
      socket.off(SOCKET_EVENTS.WEBRTC_ANSWER, handleAnswer);
      socket.off(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, handleCandidate);
    };
  }, [socket, roomId, getOrCreatePeerConnection]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
      pcRef.current = null;
    };
  }, []);

  return {
    isMuted,
    isPeerConnected,
    hasMicPermission,
    remoteAudioActive,
    remoteAudioRef,
    startVoice,
    toggleMute,
  };
};
