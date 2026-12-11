'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import {
  RTC_CONFIG,
  hasTurnServerConfig,
  resolveRtcConfiguration,
  warmupRtcConfiguration,
} from '@/lib/webrtc/peerConnection';
import { createStreamAudioMonitor } from '@/lib/webrtc/audioLevelMonitor';

interface UseWebRTCProps {
  socket: Socket | null;
  roomId: string;
  playerColor: 'w' | 'b' | 'spectator';
  isJoined?: boolean;
  isOpponentConnected?: boolean;
  opponentSocketId?: string | null;
}

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

const DISCONNECT_RESTART_DELAY_MS = 2500;
const MAX_AUTO_ICE_RESTARTS = 2;

export const useWebRTC = ({
  socket,
  roomId,
  playerColor,
  isJoined = true,
  isOpponentConnected = false,
  opponentSocketId = null,
}: UseWebRTCProps) => {
  const [isMuted, setIsMuted] = useState(true);
  const [isPeerConnected, setIsPeerConnected] = useState(false);
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const [remoteAudioActive, setRemoteAudioActive] = useState(false);
  const [isAudioBlocked, setIsAudioBlocked] = useState(false);
  const [isVoiceFailed, setIsVoiceFailed] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);
  const [localVoiceLevel, setLocalVoiceLevel] = useState(0);
  const [isRemoteSpeaking, setIsRemoteSpeaking] = useState(false);
  const [remoteVoiceLevel, setRemoteVoiceLevel] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pcCreatePromiseRef = useRef<Promise<RTCPeerConnection> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localMonitorCleanupRef = useRef<(() => void) | null>(null);
  const remoteMonitorCleanupRef = useRef<(() => void) | null>(null);
  const statsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingPreJoinOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const pendingNegotiationRef = useRef(false);
  const pendingIceRestartRef = useRef(false);
  const iceRestartCountRef = useRef(0);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasTurnServerRef = useRef(hasTurnServerConfig(RTC_CONFIG.iceServers || []));
  const lastOpponentSocketIdRef = useRef<string | null>(null);
  const unmountedRef = useRef(false);

  const playerColorRef = useRef(playerColor);
  const isJoinedRef = useRef(isJoined);

  const isSpectator = playerColor === 'spectator';
  // Deterministic Perfect Negotiation: Black acts as polite peer to resolve simultaneous offers cleanly
  const isPolite = playerColor === 'b';
  const isPoliteRef = useRef(isPolite);

  useEffect(() => {
    playerColorRef.current = playerColor;
    isPoliteRef.current = playerColor === 'b';
  }, [playerColor]);

  useEffect(() => {
    isJoinedRef.current = isJoined;
  }, [isJoined]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  // Pre-warm runtime STUN/TURN configuration immediately upon entering room
  useEffect(() => {
    if (!isJoined || isSpectator) return;
    warmupRtcConfiguration(socket);
  }, [socket, isJoined, isSpectator]);

  const clearDisconnectTimer = useCallback(() => {
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }
  }, []);

  const stopRemoteMonitor = useCallback(() => {
    remoteMonitorCleanupRef.current?.();
    remoteMonitorCleanupRef.current = null;
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }
    setIsRemoteSpeaking(false);
    setRemoteVoiceLevel(0);
  }, []);

  const stopLocalMonitor = useCallback(() => {
    localMonitorCleanupRef.current?.();
    localMonitorCleanupRef.current = null;
    setIsLocalSpeaking(false);
    setLocalVoiceLevel(0);
  }, []);

  const closePeerOnly = useCallback(() => {
    clearDisconnectTimer();
    pendingCandidatesRef.current = [];
    pendingNegotiationRef.current = false;
    pendingIceRestartRef.current = false;
    makingOfferRef.current = false;
    ignoreOfferRef.current = false;
    pcCreatePromiseRef.current = null;
    remoteStreamRef.current = null;

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.onsignalingstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
  }, [clearDisconnectTimer]);

  const resetPeerConnection = useCallback(() => {
    closePeerOnly();
    stopRemoteMonitor();
    setIsPeerConnected(false);
    setRemoteAudioActive(false);
    setIsAudioBlocked(false);
  }, [closePeerOnly, stopRemoteMonitor]);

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

  /**
   * Reuse existing audio transceiver (`replaceTrack` + `direction = 'sendrecv'`) when present
   * so late mic activation upgrades a `recvonly` call cleanly without adding duplicate m-lines.
   */
  const ensureAudioTrackOnPeer = useCallback(
    async (pc: RTCPeerConnection, stream: MediaStream) => {
      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) return;

      const audioTransceiver = pc
        .getTransceivers()
        .find(
          (t) =>
            t.direction !== 'stopped' &&
            t.currentDirection !== 'stopped' &&
            (t.sender.track?.kind === 'audio' || t.receiver.track?.kind === 'audio')
        );

      if (audioTransceiver) {
        if (audioTransceiver.sender.track !== audioTrack) {
          await audioTransceiver.sender.replaceTrack(audioTrack);
        }
        if (audioTransceiver.direction !== 'sendrecv') {
          audioTransceiver.direction = 'sendrecv';
        }
        return;
      }

      const attachedTrackIds = new Set(
        pc.getSenders().map((sender) => sender.track?.id).filter(Boolean)
      );
      if (!attachedTrackIds.has(audioTrack.id)) {
        pc.addTrack(audioTrack, stream);
      }
    },
    []
  );

  const sendOffer = useCallback(
    async (pc: RTCPeerConnection, { iceRestart = false }: { iceRestart?: boolean } = {}) => {
      if (!socket || !isJoinedRef.current || playerColorRef.current === 'spectator') return;
      if (pc.signalingState === 'closed') return;

      if (makingOfferRef.current || pc.signalingState !== 'stable') {
        pendingNegotiationRef.current = true;
        if (iceRestart) pendingIceRestartRef.current = true;
        return;
      }

      pendingNegotiationRef.current = false;
      pendingIceRestartRef.current = false;

      try {
        makingOfferRef.current = true;
        const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
        if (pc.signalingState !== 'stable') {
          pendingNegotiationRef.current = true;
          if (iceRestart) pendingIceRestartRef.current = true;
          return;
        }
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

  const sendOfferRef = useRef(sendOffer);
  useEffect(() => {
    sendOfferRef.current = sendOffer;
  }, [sendOffer]);

  const resumeRemoteAudio = useCallback(async () => {
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return false;
    if (!audioEl.srcObject && remoteStreamRef.current) {
      audioEl.srcObject = remoteStreamRef.current;
    }
    if (!audioEl.srcObject) return false;

    audioEl.muted = false;
    audioEl.volume = 1;
    try {
      await audioEl.play();
      setIsAudioBlocked(false);
      setRemoteAudioActive(true);
      return true;
    } catch {
      setIsAudioBlocked(true);
      return false;
    }
  }, []);

  const attachRemoteStreamMonitor = useCallback(
    (pc: RTCPeerConnection, remoteStream: MediaStream) => {
      stopRemoteMonitor();

      let analyserSpokeRecently = false;
      remoteMonitorCleanupRef.current = createStreamAudioMonitor(
        remoteStream,
        ({ level, isSpeaking }) => {
          if (isSpeaking) analyserSpokeRecently = true;
          setRemoteVoiceLevel(level);
          setIsRemoteSpeaking(isSpeaking);
        }
      );

      // Backup inbound-rtp audioLevel monitor for iOS/Safari when Web Audio AnalyserNode stays suspended
      statsIntervalRef.current = setInterval(async () => {
        if (pc.signalingState === 'closed') return;
        try {
          const stats = await pc.getStats();
          let inboundLevel = 0;
          stats.forEach((report) => {
            if (report.type === 'inbound-rtp' && report.kind === 'audio') {
              const lvl =
                typeof report.audioLevel === 'number' ? report.audioLevel : 0;
              if (lvl > inboundLevel) inboundLevel = lvl;
            }
          });
          if (!analyserSpokeRecently && inboundLevel > 0.015) {
            const normalized = Math.min(1, (inboundLevel - 0.015) / 0.14);
            setIsRemoteSpeaking(true);
            setRemoteVoiceLevel(Math.max(0.18, Math.round(normalized * 20) / 20));
          }
          analyserSpokeRecently = false;
        } catch {
          // Ignore getStats failures during teardown
        }
      }, 240);
    },
    [stopRemoteMonitor]
  );

  const ensurePeerConnection = useCallback(
    async ({ forceRefreshIce = false }: { forceRefreshIce?: boolean } = {}) => {
      if (pcRef.current && pcRef.current.signalingState !== 'closed' && !forceRefreshIce) {
        return pcRef.current;
      }

      if (pcCreatePromiseRef.current && !forceRefreshIce) {
        return pcCreatePromiseRef.current;
      }

      const promise = (async () => {
        const { config, hasTurnServer } = await resolveRtcConfiguration(
          socket,
          forceRefreshIce
        );
        hasTurnServerRef.current = hasTurnServer;

        if (
          unmountedRef.current ||
          !isJoinedRef.current ||
          playerColorRef.current === 'spectator'
        ) {
          throw new Error('Peer connection cancelled');
        }

        if (pcRef.current && pcRef.current.signalingState !== 'closed') {
          return pcRef.current;
        }

        const pc = new RTCPeerConnection(config);
        pcRef.current = pc;

        if (localStreamRef.current) {
          await ensureAudioTrackOnPeer(pc, localStreamRef.current);
        }

        pc.onicecandidate = (event) => {
          if (
            event.candidate &&
            socket &&
            isJoinedRef.current &&
            playerColorRef.current !== 'spectator'
          ) {
            socket.emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
              roomId,
              candidate: event.candidate,
            });
          }
        };

        pc.ontrack = (event) => {
          const remoteStream =
            event.streams?.[0] || (event.track ? new MediaStream([event.track]) : null);
          if (!remoteStream) return;

          remoteStreamRef.current = remoteStream;
          const audioEl = remoteAudioRef.current;
          if (audioEl) {
            audioEl.srcObject = remoteStream;
            audioEl.muted = false;
            audioEl.volume = 1;
            audioEl
              .play()
              .then(() => {
                setIsAudioBlocked(false);
                setRemoteAudioActive(true);
              })
              .catch(() => {
                setIsAudioBlocked(true);
                setRemoteAudioActive(false);
              });
          }

          attachRemoteStreamMonitor(pc, remoteStream);
        };

        pc.onsignalingstatechange = () => {
          if (pc.signalingState === 'stable') {
            ignoreOfferRef.current = false;
            if (pendingNegotiationRef.current) {
              const needsIceRestart = pendingIceRestartRef.current;
              void sendOfferRef.current(pc, { iceRestart: needsIceRestart });
            }
          }
        };

        const syncConnectionState = () => {
          if (pcRef.current !== pc) return;
          const connState = pc.connectionState;
          const iceState = pc.iceConnectionState;

          if (
            connState === 'connected' ||
            iceState === 'connected' ||
            iceState === 'completed'
          ) {
            clearDisconnectTimer();
            iceRestartCountRef.current = 0;
            setIsPeerConnected(true);
            setIsVoiceFailed(false);
            setVoiceError(null);
            return;
          }

          if (connState === 'failed' || iceState === 'failed') {
            clearDisconnectTimer();
            setIsPeerConnected(false);

            if (iceRestartCountRef.current < MAX_AUTO_ICE_RESTARTS) {
              iceRestartCountRef.current += 1;
              void sendOfferRef.current(pc, { iceRestart: true });
              return;
            }

            setIsVoiceFailed(true);
            setRemoteAudioActive(false);
            setVoiceError(
              hasTurnServerRef.current
                ? 'Voice connection lost — tap Retry.'
                : 'Network blocked direct P2P — tap Retry (TURN needed).'
            );
            closePeerOnly();
            stopRemoteMonitor();
            return;
          }

          if (connState === 'disconnected' || iceState === 'disconnected') {
            setIsPeerConnected(false);
            if (!disconnectTimerRef.current) {
              disconnectTimerRef.current = setTimeout(() => {
                disconnectTimerRef.current = null;
                if (pcRef.current !== pc || pc.signalingState === 'closed') return;
                const stillDown =
                  pc.iceConnectionState === 'disconnected' ||
                  pc.connectionState === 'disconnected';
                if (stillDown && iceRestartCountRef.current < MAX_AUTO_ICE_RESTARTS) {
                  iceRestartCountRef.current += 1;
                  void sendOfferRef.current(pc, { iceRestart: true });
                }
              }, DISCONNECT_RESTART_DELAY_MS);
            }
            return;
          }

          if (connState === 'closed' || iceState === 'closed') {
            clearDisconnectTimer();
            setIsPeerConnected(false);
            setRemoteAudioActive(false);
          }
        };

        pc.onconnectionstatechange = syncConnectionState;
        pc.oniceconnectionstatechange = syncConnectionState;

        return pc;
      })();

      pcCreatePromiseRef.current = promise;
      try {
        return await promise;
      } finally {
        if (pcCreatePromiseRef.current === promise) {
          pcCreatePromiseRef.current = null;
        }
      }
    },
    [
      socket,
      roomId,
      ensureAudioTrackOnPeer,
      attachRemoteStreamMonitor,
      clearDisconnectTimer,
      closePeerOnly,
      stopRemoteMonitor,
    ]
  );

  // Automatically unlock blocked remote <audio> on the player's next tap/key interaction
  useEffect(() => {
    if (!isAudioBlocked) return;

    const unlock = () => {
      void resumeRemoteAudio();
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isAudioBlocked, resumeRemoteAudio]);

  // Process an incoming SDP offer (both live and buffered pre-join offers)
  const processIncomingOffer = useCallback(
    async (offer: RTCSessionDescriptionInit) => {
      if (!socket || !isJoinedRef.current || playerColorRef.current === 'spectator') return;

      const pc = await ensurePeerConnection();
      const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
      const ignore = !isPoliteRef.current && offerCollision;
      ignoreOfferRef.current = ignore;
      if (ignore) {
        return;
      }

      if (isPoliteRef.current && pc.signalingState !== 'stable') {
        await pc.setLocalDescription({ type: 'rollback' });
      }

      if (localStreamRef.current) {
        await ensureAudioTrackOnPeer(pc, localStreamRef.current);
      }

      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await flushPendingCandidates(pc);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
        roomId,
        answer: pc.localDescription || answer,
      });

      if (pendingNegotiationRef.current && pc.signalingState === 'stable') {
        const needsIceRestart = pendingIceRestartRef.current;
        void sendOfferRef.current(pc, { iceRestart: needsIceRestart });
      }
    },
    [socket, roomId, ensurePeerConnection, ensureAudioTrackOnPeer, flushPendingCandidates]
  );

  // Request Microphone, Attach Audio Track & Initiate Negotiation
  const startVoice = useCallback(async () => {
    if (playerColorRef.current === 'spectator' || !socket) return;

    await resumeRemoteAudio();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone is unavailable in this browser (HTTPS required).');
      return;
    }

    try {
      setVoiceError(null);
      setIsVoiceFailed(false);
      iceRestartCountRef.current = 0;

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

      const pc = await ensurePeerConnection();
      await ensureAudioTrackOnPeer(pc, stream);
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
      setHasMicPermission(false);
      setIsMuted(true);
    }
  }, [socket, roomId, resumeRemoteAudio, ensurePeerConnection, ensureAudioTrackOnPeer, sendOffer]);

  // Recover from failed P2P / ICE disconnects without locking user behind dead Mute button
  const retryVoice = useCallback(async () => {
    if (playerColorRef.current === 'spectator' || !socket) return;

    iceRestartCountRef.current = 0;
    setIsVoiceFailed(false);
    setVoiceError(null);
    closePeerOnly();
    stopRemoteMonitor();
    setIsPeerConnected(false);
    setRemoteAudioActive(false);

    if (localStreamRef.current && localStreamRef.current.getAudioTracks().some((t) => t.readyState !== 'ended')) {
      try {
        const pc = await ensurePeerConnection({ forceRefreshIce: true });
        await ensureAudioTrackOnPeer(pc, localStreamRef.current);
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        socket.emit(SOCKET_EVENTS.VOICE_STATUS, {
          roomId,
          isMuted: audioTrack ? !audioTrack.enabled : true,
          hasVoice: true,
        });
        await sendOffer(pc);
        return;
      } catch {
        setIsVoiceFailed(true);
        setVoiceError('Could not reconnect voice — tap Retry.');
        return;
      }
    }

    await startVoice();
  }, [
    socket,
    roomId,
    closePeerOnly,
    stopRemoteMonitor,
    ensurePeerConnection,
    ensureAudioTrackOnPeer,
    sendOffer,
    startVoice,
  ]);

  // Mute / Unmute Microphone
  const toggleMute = useCallback(() => {
    if (!localStreamRef.current || isSpectator) return;

    void resumeRemoteAudio();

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
  }, [socket, roomId, isSpectator, resumeRemoteAudio]);

  // Attach WebRTC signaling listeners from initial socket mount so early offers arriving
  // concurrently with ROOM_JOINED are buffered cleanly instead of silently dropped.
  useEffect(() => {
    if (!socket || !roomId) {
      closePeerOnly();
      return;
    }

    const handleOffer = async ({ offer }: { offer: RTCSessionDescriptionInit }) => {
      try {
        if (!isJoinedRef.current) {
          pendingPreJoinOfferRef.current = offer;
          return;
        }
        if (playerColorRef.current === 'spectator') return;
        await processIncomingOffer(offer);
      } catch (err) {
        console.error('[WebRTC] Error handling offer:', err);
      }
    };

    const handleAnswer = async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      try {
        if (!isJoinedRef.current || playerColorRef.current === 'spectator') return;
        // Clear any prior collision ignore state once our valid offer receives an answer
        ignoreOfferRef.current = false;
        const pc = await ensurePeerConnection();
        if (pc.signalingState === 'stable') return;
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingCandidates(pc);

        if (
          pendingNegotiationRef.current &&
          (pc.signalingState as RTCSignalingState) === 'stable'
        ) {
          const needsIceRestart = pendingIceRestartRef.current;
          void sendOfferRef.current(pc, { iceRestart: needsIceRestart });
        }
      } catch (err) {
        console.error('[WebRTC] Error handling answer:', err);
      }
    };

    const handleCandidate = async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      try {
        if (ignoreOfferRef.current) return;
        if (!isJoinedRef.current) {
          pendingCandidatesRef.current.push(candidate);
          return;
        }
        if (playerColorRef.current === 'spectator') return;

        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) {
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
        lastOpponentSocketIdRef.current = null;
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
    closePeerOnly,
    processIncomingOffer,
    ensurePeerConnection,
    flushPendingCandidates,
    resetPeerConnection,
  ]);

  // Flush any offer buffered before ROOM_JOINED resolved, or tear down cleanly if Spectator
  useEffect(() => {
    if (!isJoined) return;

    if (isSpectator) {
      pendingPreJoinOfferRef.current = null;
      closePeerOnly();
      return;
    }

    const bufferedOffer = pendingPreJoinOfferRef.current;
    if (bufferedOffer) {
      pendingPreJoinOfferRef.current = null;
      void processIncomingOffer(bufferedOffer);
    }
  }, [isJoined, isSpectator, processIncomingOffer, closePeerOnly]);

  // Re-establish peer link cleanly when opponent joins, reloads, or reconnects on a new socketId
  useEffect(() => {
    if (!isJoined || isSpectator || !isOpponentConnected || !socket) return;

    const prevOppSocketId = lastOpponentSocketIdRef.current;
    const opponentChanged =
      Boolean(opponentSocketId) &&
      prevOppSocketId !== null &&
      prevOppSocketId !== opponentSocketId;

    if (opponentSocketId) {
      lastOpponentSocketIdRef.current = opponentSocketId;
    }

    if (opponentChanged) {
      iceRestartCountRef.current = 0;
      closePeerOnly();
      Promise.resolve().then(() => {
        if (unmountedRef.current) return;
        stopRemoteMonitor();
        setIsPeerConnected(false);
        setRemoteAudioActive(false);
        setIsAudioBlocked(false);
        setIsVoiceFailed(false);
        setVoiceError(null);
      });
    }

    if (!localStreamRef.current) return;

    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    socket.emit(SOCKET_EVENTS.VOICE_STATUS, {
      roomId,
      isMuted: audioTrack ? !audioTrack.enabled : true,
      hasVoice: true,
    });

    const existingState = pcRef.current?.connectionState;
    if (!opponentChanged && (existingState === 'connected' || existingState === 'connecting')) {
      return;
    }

    void (async () => {
      try {
        const pc = await ensurePeerConnection();
        if (localStreamRef.current) {
          await ensureAudioTrackOnPeer(pc, localStreamRef.current);
        }
        await sendOffer(pc);
      } catch (err) {
        console.error('[WebRTC] Failed to re-establish peer voice:', err);
      }
    })();
  }, [
    isJoined,
    isSpectator,
    isOpponentConnected,
    opponentSocketId,
    socket,
    roomId,
    closePeerOnly,
    stopRemoteMonitor,
    ensurePeerConnection,
    ensureAudioTrackOnPeer,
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
    isAudioBlocked: isSpectator ? false : isAudioBlocked,
    isVoiceFailed: isSpectator ? false : isVoiceFailed,
    isLocalSpeaking: isSpectator || isMuted ? false : isLocalSpeaking,
    localVoiceLevel: isSpectator || isMuted ? 0 : localVoiceLevel,
    isRemoteSpeaking: isSpectator ? false : isRemoteSpeaking,
    remoteVoiceLevel: isSpectator ? 0 : remoteVoiceLevel,
    voiceError,
    remoteAudioRef,
    startVoice,
    retryVoice,
    resumeRemoteAudio,
    toggleMute,
  };
};
