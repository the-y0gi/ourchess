'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { RTC_CONFIG } from '@/lib/webrtc/peerConnection';
import { createStreamAudioMonitor } from '@/lib/webrtc/audioLevelMonitor';

interface UseWebRTCProps {
  socket: Socket | null;
  roomId: string;
  playerColor: 'w' | 'b' | 'spectator';
  isOpponentConnected?: boolean;
}

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

export const useWebRTC = ({
  socket,
  roomId,
  playerColor,
  isOpponentConnected = false,
}: UseWebRTCProps) => {
  const [isMuted, setIsMuted] = useState(true);
  const [isPeerConnected, setIsPeerConnected] = useState(false);
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const [remoteAudioActive, setRemoteAudioActive] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);
  const [localVoiceLevel, setLocalVoiceLevel] = useState(0);
  const [isRemoteSpeaking, setIsRemoteSpeaking] = useState(false);
  const [remoteVoiceLevel, setRemoteVoiceLevel] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localMonitorCleanupRef = useRef<(() => void) | null>(null);
  const remoteMonitorCleanupRef = useRef<(() => void) | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const playerColorRef = useRef(playerColor);

  const isSpectator = playerColor === 'spectator';
  // Deterministic Perfect Negotiation: Black acts as polite peer to resolve simultaneous offers cleanly
  const isPolite = playerColor === 'b';

  useEffect(() => {
    playerColorRef.current = playerColor;
  }, [playerColor]);

  const flushPendingCandidates = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription || pendingCandidatesRef.current.length === 0) return;

    const queued = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        if (!ignoreOfferRef.current) {
          console.error('[WebRTC] Failed to flush queued ICE candidate:', err);
        }
      }
    }
  }, []);

  const attachLocalTracks = useCallback((pc: RTCPeerConnection, stream: MediaStream) => {
    const attachedTrackIds = new Set(
      pc.getSenders().map((sender) => sender.track?.id).filter(Boolean)
    );
    stream.getTracks().forEach((track) => {
      if (!attachedTrackIds.has(track.id)) {
        pc.addTrack(track, stream);
      }
    });
  }, []);

  const closePeerOnly = useCallback(() => {
    pendingCandidatesRef.current = [];
    makingOfferRef.current = false;
    ignoreOfferRef.current = false;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
  }, []);

  const stopRemoteMonitor = useCallback(() => {
    remoteMonitorCleanupRef.current?.();
    remoteMonitorCleanupRef.current = null;
    setIsRemoteSpeaking(false);
    setRemoteVoiceLevel(0);
  }, []);

  const stopLocalMonitor = useCallback(() => {
    localMonitorCleanupRef.current?.();
    localMonitorCleanupRef.current = null;
    setIsLocalSpeaking(false);
    setLocalVoiceLevel(0);
  }, []);

  const resetPeerConnection = useCallback(() => {
    closePeerOnly();
    stopRemoteMonitor();
    setIsPeerConnected(false);
    setRemoteAudioActive(false);
  }, [closePeerOnly, stopRemoteMonitor]);

  const getOrCreatePeerConnection = useCallback(() => {
    if (pcRef.current && pcRef.current.signalingState !== 'closed') {
      return pcRef.current;
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    if (localStreamRef.current) {
      attachLocalTracks(pc, localStreamRef.current);
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socket && playerColorRef.current !== 'spectator') {
        socket.emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
          roomId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const audioEl = remoteAudioRef.current;
      const remoteStream = event.streams[0];
      if (audioEl && remoteStream) {
        audioEl.srcObject = remoteStream;
        audioEl.play().catch(() => {
          // Will resume once the user interacts or unmutes
        });
        setRemoteAudioActive(true);
        stopRemoteMonitor();
        remoteMonitorCleanupRef.current = createStreamAudioMonitor(
          remoteStream,
          ({ level, isSpeaking }) => {
            setRemoteVoiceLevel(level);
            setIsRemoteSpeaking(isSpeaking);
          }
        );
      }
    };

    const syncConnectionState = () => {
      const state = pc.connectionState || pc.iceConnectionState;
      if (state === 'connected') {
        setIsPeerConnected(true);
      } else if (state === 'disconnected') {
        setIsPeerConnected(false);
        setRemoteAudioActive(false);
      } else if (state === 'failed' || state === 'closed') {
        resetPeerConnection();
      }
    };

    pc.onconnectionstatechange = syncConnectionState;
    pc.oniceconnectionstatechange = syncConnectionState;

    return pc;
  }, [socket, roomId, attachLocalTracks, resetPeerConnection, stopRemoteMonitor]);

  const sendOffer = useCallback(
    async (pc: RTCPeerConnection) => {
      if (!socket || playerColorRef.current === 'spectator') return;
      try {
        makingOfferRef.current = true;
        const offer = await pc.createOffer();
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        socket.emit(SOCKET_EVENTS.WEBRTC_OFFER, {
          roomId,
          offer: pc.localDescription || offer,
        });
      } catch (err) {
        console.error('[WebRTC] Failed to create/send offer:', err);
      } finally {
        makingOfferRef.current = false;
      }
    },
    [socket, roomId]
  );

  // Request Microphone, Attach Audio Track & Initiate Negotiation
  const startVoice = useCallback(async () => {
    if (isSpectator || !socket) return;

    // Resume remote audio playback on user gesture if autoplay was deferred
    if (remoteAudioRef.current?.srcObject && remoteAudioRef.current.paused) {
      remoteAudioRef.current.play().catch(() => {});
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone is unavailable in this browser (HTTPS required).');
      setTimeout(() => setVoiceError(null), 4000);
      return;
    }

    try {
      setVoiceError(null);
      let stream = localStreamRef.current;
      if (!stream || stream.getAudioTracks().every((t) => t.readyState === 'ended')) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_CONSTRAINTS,
          video: false,
        });
        localStreamRef.current = stream;
      }

      stream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      setHasMicPermission(true);
      setIsMuted(false);

      socket.emit(SOCKET_EVENTS.VOICE_STATUS, {
        roomId,
        isMuted: false,
        hasVoice: true,
      });

      const pc = getOrCreatePeerConnection();
      attachLocalTracks(pc, stream);
      await sendOffer(pc);
    } catch (err) {
      const errorName = err instanceof DOMException ? err.name : '';
      const message =
        errorName === 'NotAllowedError'
          ? 'Microphone permission denied.'
          : errorName === 'NotFoundError'
          ? 'No microphone device found.'
          : 'Could not start voice audio.';
      setVoiceError(message);
      setTimeout(() => setVoiceError(null), 4000);
      setHasMicPermission(false);
      setIsMuted(true);
    }
  }, [isSpectator, socket, roomId, getOrCreatePeerConnection, attachLocalTracks, sendOffer]);

  // Mute / Unmute Microphone
  const toggleMute = useCallback(() => {
    if (!localStreamRef.current || isSpectator) return;

    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;
    const newMuteState = !audioTrack.enabled;
    setIsMuted(newMuteState);

    socket?.emit(SOCKET_EVENTS.VOICE_STATUS, {
      roomId,
      isMuted: newMuteState,
      hasVoice: true,
    });
  }, [socket, roomId, isSpectator]);

  // Listen to player-only WebRTC signaling events
  useEffect(() => {
    if (!socket || !roomId || isSpectator) {
      closePeerOnly();
      return;
    }

    const handleOffer = async ({ offer }: { offer: RTCSessionDescriptionInit }) => {
      try {
        const pc = getOrCreatePeerConnection();
        const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
        ignoreOfferRef.current = !isPolite && offerCollision;
        if (ignoreOfferRef.current) {
          return;
        }

        // Only attach mic if user already enabled mic; otherwise stay listen-only without unexpected popup
        if (localStreamRef.current) {
          attachLocalTracks(pc, localStreamRef.current);
        }

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await flushPendingCandidates(pc);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
          roomId,
          answer: pc.localDescription || answer,
        });
      } catch (err) {
        console.error('[WebRTC] Error handling offer:', err);
      }
    };

    const handleAnswer = async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      try {
        const pc = getOrCreatePeerConnection();
        if (pc.signalingState === 'stable') return;
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingCandidates(pc);
      } catch (err) {
        console.error('[WebRTC] Error handling answer:', err);
      }
    };

    const handleCandidate = async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      try {
        if (ignoreOfferRef.current) return;
        const pc = getOrCreatePeerConnection();
        if (!pc.remoteDescription) {
          pendingCandidatesRef.current.push(candidate);
          return;
        }
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        if (!ignoreOfferRef.current) {
          console.error('[WebRTC] Error adding ICE candidate:', err);
        }
      }
    };

    const handleUserLeft = ({ leftRole }: { leftRole?: string }) => {
      if (leftRole === 'w' || leftRole === 'b') {
        resetPeerConnection();
      }
    };

    socket.on(SOCKET_EVENTS.WEBRTC_OFFER, handleOffer);
    socket.on(SOCKET_EVENTS.WEBRTC_ANSWER, handleAnswer);
    socket.on(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, handleCandidate);
    socket.on(SOCKET_EVENTS.ROOM_USER_LEFT, handleUserLeft);

    return () => {
      socket.off(SOCKET_EVENTS.WEBRTC_OFFER, handleOffer);
      socket.off(SOCKET_EVENTS.WEBRTC_ANSWER, handleAnswer);
      socket.off(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, handleCandidate);
      socket.off(SOCKET_EVENTS.ROOM_USER_LEFT, handleUserLeft);
    };
  }, [
    socket,
    roomId,
    isSpectator,
    isPolite,
    closePeerOnly,
    getOrCreatePeerConnection,
    attachLocalTracks,
    flushPendingCandidates,
    resetPeerConnection,
  ]);

  // If voice is already enabled locally when opponent joins or reconnects, re-establish peer link cleanly
  useEffect(() => {
    if (isSpectator || !isOpponentConnected || !localStreamRef.current || !socket) return;

    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    socket.emit(SOCKET_EVENTS.VOICE_STATUS, {
      roomId,
      isMuted: audioTrack ? !audioTrack.enabled : true,
      hasVoice: true,
    });

    const existingState = pcRef.current?.connectionState;
    if (existingState === 'connected' || existingState === 'connecting') return;

    const pc = getOrCreatePeerConnection();
    attachLocalTracks(pc, localStreamRef.current);
    sendOffer(pc);
  }, [
    isSpectator,
    isOpponentConnected,
    socket,
    roomId,
    getOrCreatePeerConnection,
    attachLocalTracks,
    sendOffer,
  ]);

  // Monitor local mic stream volume while unmuted so UI waves react cleanly to live speech
  useEffect(() => {
    if (isSpectator || !hasMicPermission || isMuted || !localStreamRef.current) {
      stopLocalMonitor();
      return;
    }

    stopLocalMonitor();
    localMonitorCleanupRef.current = createStreamAudioMonitor(
      localStreamRef.current,
      ({ level, isSpeaking }) => {
        setLocalVoiceLevel(level);
        setIsLocalSpeaking(isSpeaking);
      }
    );

    return () => {
      stopLocalMonitor();
    };
  }, [isSpectator, hasMicPermission, isMuted, stopLocalMonitor]);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      stopLocalMonitor();
      stopRemoteMonitor();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      closePeerOnly();
    };
  }, [closePeerOnly, stopLocalMonitor, stopRemoteMonitor]);

  return {
    isMuted,
    isPeerConnected: isSpectator ? false : isPeerConnected,
    hasMicPermission,
    remoteAudioActive: isSpectator ? false : remoteAudioActive,
    isLocalSpeaking: isSpectator || isMuted ? false : isLocalSpeaking,
    localVoiceLevel: isSpectator || isMuted ? 0 : localVoiceLevel,
    isRemoteSpeaking: isSpectator ? false : isRemoteSpeaking,
    remoteVoiceLevel: isSpectator ? 0 : remoteVoiceLevel,
    voiceError,
    remoteAudioRef,
    startVoice,
    toggleMute,
  };
};
