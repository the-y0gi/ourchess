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
import { createPeerStatsAudioMonitor } from '@/lib/webrtc/audioLevelMonitor';

interface UseWebRTCProps {
  socket: Socket | null;
  roomId: string;
  playerColor: 'w' | 'b' | 'spectator';
  isJoined?: boolean;
  isVoiceEnabled?: boolean;
  isOpponentConnected?: boolean;
  opponentSocketId?: string | null;
  opponentJoinSeq?: number;
  selfJoinSeq?: number;
}

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

const DISCONNECT_RESTART_DELAY_MS = 2500;
const GLARE_RECOVERY_TIMEOUT_MS = 1800;
const ICE_RESTART_COOLDOWN_MS = 2000;
const MAX_AUTO_ICE_RESTARTS = 2;
const MAX_IGNORED_OFFER_CANDIDATES = 50;

const extractSdpSessionId = (sdp?: string): string | null => {
  if (typeof sdp !== 'string') return null;
  const match = /^o=\S+\s+(\S+)\s+/m.exec(sdp);
  return match?.[1] || null;
};

export const useWebRTC = ({
  socket,
  roomId,
  playerColor,
  isJoined = true,
  isVoiceEnabled = true,
  isOpponentConnected = false,
  opponentSocketId = null,
  opponentJoinSeq = 0,
  selfJoinSeq = 0,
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
  const pcGenerationRef = useRef(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const peerStatsCleanupRef = useRef<(() => void) | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingPreJoinOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const pendingNegotiationRef = useRef(false);
  const pendingIceRestartRef = useRef(false);
  const iceRestartCountRef = useRef(0);
  const lastIceRestartAtRef = useRef(0);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const glareWatchdogTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remoteSdpSessionIdRef = useRef<string | null>(null);
  const ignoredOfferSessionIdRef = useRef<string | null>(null);
  const lastIgnoredOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const ignoredOfferCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const offerQueueRef = useRef<Promise<void>>(Promise.resolve());
  const hasTurnServerRef = useRef(hasTurnServerConfig(RTC_CONFIG.iceServers || []));
  const lastOpponentSocketIdRef = useRef<string | null>(null);
  const lastHandledOpponentJoinSeqRef = useRef(opponentJoinSeq);
  const lastHandledSelfJoinSeqRef = useRef(selfJoinSeq);
  const unmountedRef = useRef(false);

  const playerColorRef = useRef(playerColor);
  const isJoinedRef = useRef(isJoined);
  const isVoiceEnabledRef = useRef(isVoiceEnabled);
  const isOpponentConnectedRef = useRef(isOpponentConnected);
  const isMutedRef = useRef(isMuted);

  const isSpectator = playerColor === 'spectator';
  const isSpectatorRef = useRef(isSpectator);
  // Deterministic Perfect Negotiation: Black acts as polite peer to resolve simultaneous offers cleanly
  const isPolite = playerColor === 'b';
  const isPoliteRef = useRef(isPolite);

  useEffect(() => {
    playerColorRef.current = playerColor;
    isSpectatorRef.current = playerColor === 'spectator';
    isPoliteRef.current = playerColor === 'b';
  }, [playerColor]);

  useEffect(() => {
    isJoinedRef.current = isJoined;
  }, [isJoined]);

  useEffect(() => {
    isVoiceEnabledRef.current = isVoiceEnabled;
  }, [isVoiceEnabled]);

  useEffect(() => {
    isOpponentConnectedRef.current = isOpponentConnected;
  }, [isOpponentConnected]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  // Pre-warm runtime STUN/TURN configuration immediately upon entering an active room
  useEffect(() => {
    if (!isJoined || isSpectator || !isVoiceEnabled) return;
    warmupRtcConfiguration(socket);
  }, [socket, isJoined, isSpectator, isVoiceEnabled]);

  const clearDisconnectTimer = useCallback(() => {
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }
  }, []);

  const clearGlareWatchdog = useCallback(() => {
    if (glareWatchdogTimerRef.current) {
      clearTimeout(glareWatchdogTimerRef.current);
      glareWatchdogTimerRef.current = null;
    }
  }, []);

  const stopPeerStatsMonitor = useCallback(() => {
    peerStatsCleanupRef.current?.();
    peerStatsCleanupRef.current = null;
  }, []);

  const closePeerOnly = useCallback(() => {
    pcGenerationRef.current += 1;
    clearDisconnectTimer();
    clearGlareWatchdog();
    stopPeerStatsMonitor();
    pendingCandidatesRef.current = [];
    pendingNegotiationRef.current = false;
    pendingIceRestartRef.current = false;
    makingOfferRef.current = false;
    ignoreOfferRef.current = false;
    iceRestartCountRef.current = 0;
    lastIceRestartAtRef.current = 0;
    pcCreatePromiseRef.current = null;
    remoteStreamRef.current = null;
    remoteSdpSessionIdRef.current = null;
    ignoredOfferSessionIdRef.current = null;
    lastIgnoredOfferRef.current = null;
    ignoredOfferCandidatesRef.current = [];

    if (remoteAudioRef.current) {
      remoteAudioRef.current.onplaying = null;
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
  }, [clearDisconnectTimer, clearGlareWatchdog, stopPeerStatsMonitor]);

  const resetPeerUiState = useCallback(() => {
    setIsPeerConnected(false);
    setRemoteAudioActive(false);
    setIsAudioBlocked(false);
    setIsLocalSpeaking(false);
    setLocalVoiceLevel(0);
    setIsRemoteSpeaking(false);
    setRemoteVoiceLevel(0);
  }, []);

  const resetPeerConnection = useCallback(() => {
    closePeerOnly();
    resetPeerUiState();
  }, [closePeerOnly, resetPeerUiState]);

  const teardownVoiceResources = useCallback(() => {
    pendingPreJoinOfferRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    closePeerOnly();
  }, [closePeerOnly]);

  const resetAllVoiceUiState = useCallback(() => {
    resetPeerUiState();
    setHasMicPermission(false);
    setIsMuted(true);
    setIsVoiceFailed(false);
    setVoiceError(null);
  }, [resetPeerUiState]);

  const stopVoice = useCallback(
    (notifyServer = true) => {
      teardownVoiceResources();
      resetAllVoiceUiState();
      if (
        notifyServer &&
        socket &&
        isJoinedRef.current &&
        isVoiceEnabledRef.current &&
        playerColorRef.current !== 'spectator'
      ) {
        socket.emit(SOCKET_EVENTS.VOICE_STATUS, {
          roomId,
          isMuted: true,
          hasVoice: false,
        });
      }
    },
    [socket, roomId, teardownVoiceResources, resetAllVoiceUiState]
  );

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
      if (
        !socket ||
        !isJoinedRef.current ||
        !isVoiceEnabledRef.current ||
        playerColorRef.current === 'spectator'
      ) {
        return;
      }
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
    if (!audioEl.paused) {
      setIsAudioBlocked(false);
      setRemoteAudioActive(true);
      return true;
    }
    try {
      await audioEl.play();
      setIsAudioBlocked(false);
      setRemoteAudioActive(true);
      return true;
    } catch (err) {
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError') {
        setIsAudioBlocked(true);
      } else if (errName === 'AbortError' && !audioEl.paused) {
        setIsAudioBlocked(false);
        setRemoteAudioActive(true);
        return true;
      }
      return false;
    }
  }, []);

  const ensurePeerConnection = useCallback(
    async ({ forceRefreshIce = false }: { forceRefreshIce?: boolean } = {}) => {
      if (pcRef.current && pcRef.current.signalingState !== 'closed' && !forceRefreshIce) {
        return pcRef.current;
      }

      if (pcCreatePromiseRef.current && !forceRefreshIce) {
        return pcCreatePromiseRef.current;
      }

      if (forceRefreshIce) {
        pcGenerationRef.current += 1;
      }
      const targetGen = pcGenerationRef.current;

      const promise = (async () => {
        const { config, hasTurnServer } = await resolveRtcConfiguration(
          socket,
          forceRefreshIce
        );
        hasTurnServerRef.current = hasTurnServer;

        if (
          unmountedRef.current ||
          !isJoinedRef.current ||
          !isVoiceEnabledRef.current ||
          playerColorRef.current === 'spectator' ||
          targetGen !== pcGenerationRef.current
        ) {
          throw new Error('Peer connection cancelled');
        }

        if (pcRef.current && pcRef.current.signalingState !== 'closed') {
          return pcRef.current;
        }

        const pc = new RTCPeerConnection(config);
        pcRef.current = pc;

        // Monitor live local & remote voice levels purely via WebRTC getStats()
        // without routing MediaStreams through AudioContext (prevents silent audio dropouts).
        stopPeerStatsMonitor();
        peerStatsCleanupRef.current = createPeerStatsAudioMonitor(pc, {
          isLocalActive: () =>
            Boolean(
              localStreamRef.current
                ?.getAudioTracks()
                .some((t) => t.readyState !== 'ended' && t.enabled)
            ) && !isMutedRef.current,
          onLocalSample: ({ level, isSpeaking }) => {
            setLocalVoiceLevel(level);
            setIsLocalSpeaking(isSpeaking);
          },
          onRemoteSample: ({ level, isSpeaking }) => {
            setRemoteVoiceLevel(level);
            setIsRemoteSpeaking(isSpeaking);
          },
        });

        if (localStreamRef.current) {
          await ensureAudioTrackOnPeer(pc, localStreamRef.current);
        }

        pc.onicecandidate = (event) => {
          if (
            event.candidate &&
            socket &&
            isJoinedRef.current &&
            isVoiceEnabledRef.current &&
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
            if (audioEl.srcObject !== remoteStream) {
              audioEl.srcObject = remoteStream;
            }
            audioEl.muted = false;
            audioEl.volume = 1;
            audioEl.onplaying = () => {
              setIsAudioBlocked(false);
              setRemoteAudioActive(true);
            };
            if (!audioEl.paused) {
              setIsAudioBlocked(false);
              setRemoteAudioActive(true);
              return;
            }
            audioEl
              .play()
              .then(() => {
                setIsAudioBlocked(false);
                setRemoteAudioActive(true);
              })
              .catch((err) => {
                const errName = err instanceof DOMException ? err.name : '';
                if (errName === 'NotAllowedError') {
                  setIsAudioBlocked(true);
                  setRemoteAudioActive(false);
                } else if (errName === 'AbortError' && !audioEl.paused) {
                  setIsAudioBlocked(false);
                  setRemoteAudioActive(true);
                }
              });
          }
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

          if (connState === 'closed' || iceState === 'closed') {
            clearDisconnectTimer();
            setIsPeerConnected(false);
            setRemoteAudioActive(false);
            return;
          }

          if (connState === 'failed' || iceState === 'failed') {
            clearDisconnectTimer();
            setIsPeerConnected(false);

            const now = Date.now();
            if (
              lastIceRestartAtRef.current > 0 &&
              now - lastIceRestartAtRef.current < ICE_RESTART_COOLDOWN_MS
            ) {
              return;
            }

            if (iceRestartCountRef.current < MAX_AUTO_ICE_RESTARTS) {
              iceRestartCountRef.current += 1;
              lastIceRestartAtRef.current = now;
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
                  lastIceRestartAtRef.current = Date.now();
                  void sendOfferRef.current(pc, { iceRestart: true });
                }
              }, DISCONNECT_RESTART_DELAY_MS);
            }
            return;
          }

          if (
            connState === 'connected' ||
            (connState !== 'connecting' &&
              (iceState === 'connected' || iceState === 'completed'))
          ) {
            clearDisconnectTimer();
            iceRestartCountRef.current = 0;
            lastIceRestartAtRef.current = 0;
            setIsPeerConnected(true);
            setIsVoiceFailed(false);
            setVoiceError(null);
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
      stopPeerStatsMonitor,
      ensureAudioTrackOnPeer,
      clearDisconnectTimer,
      closePeerOnly,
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

  const enqueueIncomingOfferRef = useRef<
    ((offer: RTCSessionDescriptionInit) => Promise<void>) | null
  >(null);

  // Process an incoming SDP offer (serialized to prevent concurrent ICE/SDP races)
  const processIncomingOfferCore = useCallback(
    async (offer: RTCSessionDescriptionInit) => {
      if (
        !socket ||
        !isJoinedRef.current ||
        !isVoiceEnabledRef.current ||
        playerColorRef.current === 'spectator'
      ) {
        return;
      }

      const incomingSessionId = extractSdpSessionId(offer.sdp);
      const existingPc = pcRef.current;

      // Reset cleanly whenever the opponent starts a brand-new RTCPeerConnection
      // (Retry, reconnect, reload, or post-glare restart) so DTLS fingerprints stay valid.
      const remotePeerRestarted = Boolean(
        existingPc &&
          existingPc.signalingState !== 'closed' &&
          incomingSessionId &&
          ((remoteSdpSessionIdRef.current &&
            incomingSessionId !== remoteSdpSessionIdRef.current) ||
            (ignoredOfferSessionIdRef.current &&
              incomingSessionId !== ignoredOfferSessionIdRef.current))
      );

      if (remotePeerRestarted) {
        closePeerOnly();
      }

      const pc = await ensurePeerConnection();
      const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
      const ignore = !isPoliteRef.current && offerCollision;
      ignoreOfferRef.current = ignore;
      if (ignore) {
        ignoredOfferSessionIdRef.current = incomingSessionId;
        lastIgnoredOfferRef.current = offer;
        clearGlareWatchdog();
        glareWatchdogTimerRef.current = setTimeout(() => {
          glareWatchdogTimerRef.current = null;
          const pendingOffer = lastIgnoredOfferRef.current;
          const currentPc = pcRef.current;
          if (
            !pendingOffer ||
            !currentPc ||
            currentPc.signalingState !== 'have-local-offer' ||
            unmountedRef.current ||
            !isJoinedRef.current ||
            !isVoiceEnabledRef.current ||
            playerColorRef.current === 'spectator'
          ) {
            return;
          }
          const recoveredCandidates = [...ignoredOfferCandidatesRef.current];
          closePeerOnly();
          if (recoveredCandidates.length > 0) {
            pendingCandidatesRef.current = recoveredCandidates;
          }
          void enqueueIncomingOfferRef.current?.(pendingOffer);
        }, GLARE_RECOVERY_TIMEOUT_MS);
        return;
      }

      clearGlareWatchdog();
      ignoredOfferSessionIdRef.current = null;
      lastIgnoredOfferRef.current = null;
      ignoredOfferCandidatesRef.current = [];
      if (incomingSessionId) {
        remoteSdpSessionIdRef.current = incomingSessionId;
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

      if (
        pendingNegotiationRef.current &&
        (pc.signalingState as RTCSignalingState) === 'stable'
      ) {
        const needsIceRestart = pendingIceRestartRef.current;
        void sendOfferRef.current(pc, { iceRestart: needsIceRestart });
      }
    },
    [
      socket,
      roomId,
      closePeerOnly,
      clearGlareWatchdog,
      ensurePeerConnection,
      ensureAudioTrackOnPeer,
      flushPendingCandidates,
    ]
  );

  const processIncomingOffer = useCallback(
    (offer: RTCSessionDescriptionInit) => {
      const next = offerQueueRef.current
        .catch(() => {})
        .then(() => processIncomingOfferCore(offer));
      offerQueueRef.current = next;
      return next;
    },
    [processIncomingOfferCore]
  );

  useEffect(() => {
    enqueueIncomingOfferRef.current = processIncomingOffer;
  }, [processIncomingOffer]);

  // Request Microphone, Attach Audio Track & Initiate Negotiation once opponent is present
  const startVoice = useCallback(async () => {
    if (
      playerColorRef.current === 'spectator' ||
      !socket ||
      !isVoiceEnabledRef.current
    ) {
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      void resumeRemoteAudio();
      setVoiceError('Microphone is unavailable in this browser (HTTPS required).');
      return;
    }

    try {
      setVoiceError(null);
      setIsVoiceFailed(false);
      iceRestartCountRef.current = 0;

      let stream = localStreamRef.current;
      if (!stream || stream.getAudioTracks().every((t) => t.readyState === 'ended')) {
        const grantedStream = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_CONSTRAINTS,
          video: false,
        });
        if (
          unmountedRef.current ||
          !isVoiceEnabledRef.current ||
          isSpectatorRef.current
        ) {
          grantedStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = grantedStream;
        localStreamRef.current = stream;
      }

      void resumeRemoteAudio();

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

      // Defer SDP offer until opponent is seated so PeerConnection never stalls in have-local-offer
      if (!isOpponentConnectedRef.current && !pcRef.current) {
        return;
      }

      const pc = await ensurePeerConnection();
      await ensureAudioTrackOnPeer(pc, stream);
      await sendOffer(pc);
    } catch (err) {
      const errorName = err instanceof DOMException ? err.name : '';
      if ((err as Error)?.message === 'Peer connection cancelled') return;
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
    if (
      playerColorRef.current === 'spectator' ||
      !socket ||
      !isVoiceEnabledRef.current
    ) {
      return;
    }

    iceRestartCountRef.current = 0;
    setIsVoiceFailed(false);
    setVoiceError(null);
    closePeerOnly();
    setIsPeerConnected(false);
    setRemoteAudioActive(false);

    if (
      localStreamRef.current &&
      localStreamRef.current.getAudioTracks().some((t) => t.readyState !== 'ended')
    ) {
      try {
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        socket.emit(SOCKET_EVENTS.VOICE_STATUS, {
          roomId,
          isMuted: audioTrack ? !audioTrack.enabled : true,
          hasVoice: true,
        });
        if (!isOpponentConnectedRef.current) return;

        const pc = await ensurePeerConnection({ forceRefreshIce: true });
        await ensureAudioTrackOnPeer(pc, localStreamRef.current);
        await sendOffer(pc);
        return;
      } catch (err) {
        if ((err as Error)?.message === 'Peer connection cancelled') return;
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
    ensurePeerConnection,
    ensureAudioTrackOnPeer,
    sendOffer,
    startVoice,
  ]);

  // Mute / Unmute Microphone
  const toggleMute = useCallback(() => {
    if (!localStreamRef.current || isSpectator || !isVoiceEnabledRef.current) return;

    void resumeRemoteAudio();

    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;
    const newMuteState = !audioTrack.enabled;
    setIsMuted(newMuteState);

    if (newMuteState) {
      setIsLocalSpeaking(false);
      setLocalVoiceLevel(0);
    }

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
        if (!isVoiceEnabledRef.current) return;
        if (!isJoinedRef.current) {
          pendingPreJoinOfferRef.current = offer;
          return;
        }
        if (playerColorRef.current === 'spectator') return;
        await processIncomingOffer(offer);
      } catch (err) {
        if ((err as Error)?.message !== 'Peer connection cancelled') {
          console.error('[WebRTC] Error handling offer:', err);
        }
      }
    };

    const handleAnswer = async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      try {
        if (
          !isJoinedRef.current ||
          !isVoiceEnabledRef.current ||
          playerColorRef.current === 'spectator'
        ) {
          return;
        }
        clearGlareWatchdog();
        ignoreOfferRef.current = false;
        ignoredOfferSessionIdRef.current = null;
        lastIgnoredOfferRef.current = null;
        ignoredOfferCandidatesRef.current = [];

        const answerSessionId = extractSdpSessionId(answer?.sdp);
        if (answerSessionId) {
          remoteSdpSessionIdRef.current = answerSessionId;
        }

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
        if ((err as Error)?.message !== 'Peer connection cancelled') {
          console.error('[WebRTC] Error handling answer:', err);
        }
      }
    };

    const handleCandidate = async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      try {
        if (!isVoiceEnabledRef.current) return;
        if (ignoreOfferRef.current) {
          if (
            lastIgnoredOfferRef.current &&
            ignoredOfferCandidatesRef.current.length < MAX_IGNORED_OFFER_CANDIDATES
          ) {
            ignoredOfferCandidatesRef.current.push(candidate);
          }
          return;
        }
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
    clearGlareWatchdog,
    processIncomingOffer,
    ensurePeerConnection,
    flushPendingCandidates,
    resetPeerConnection,
  ]);

  // Automatically release microphone & peer connection when match ends or pauses
  useEffect(() => {
    if (isVoiceEnabled) return;
    teardownVoiceResources();
    Promise.resolve().then(() => {
      if (unmountedRef.current) return;
      resetAllVoiceUiState();
    });
  }, [isVoiceEnabled, teardownVoiceResources, resetAllVoiceUiState]);

  // Flush any offer buffered before ROOM_JOINED resolved, or tear down cleanly if Spectator
  useEffect(() => {
    if (!isJoined) return;

    if (isSpectator || !isVoiceEnabled) {
      pendingPreJoinOfferRef.current = null;
      closePeerOnly();
      return;
    }

    const bufferedOffer = pendingPreJoinOfferRef.current;
    if (bufferedOffer) {
      pendingPreJoinOfferRef.current = null;
      void processIncomingOffer(bufferedOffer);
    }
  }, [isJoined, isSpectator, isVoiceEnabled, processIncomingOffer, closePeerOnly]);

  // Re-establish peer link cleanly when opponent joins, reloads, or reconnects on a new socketId
  useEffect(() => {
    if (!isJoined || isSpectator || !isVoiceEnabled || !isOpponentConnected || !socket) return;

    const prevOppSocketId = lastOpponentSocketIdRef.current;
    const opponentChanged =
      Boolean(opponentSocketId) &&
      prevOppSocketId !== null &&
      prevOppSocketId !== opponentSocketId;
    const oppJoinedAnew = opponentJoinSeq !== lastHandledOpponentJoinSeqRef.current;
    const selfRejoined = selfJoinSeq !== lastHandledSelfJoinSeqRef.current && selfJoinSeq > 1;

    lastHandledOpponentJoinSeqRef.current = opponentJoinSeq;
    lastHandledSelfJoinSeqRef.current = selfJoinSeq;

    const stalePreOpponentOffer =
      Boolean(opponentSocketId) &&
      prevOppSocketId === null &&
      pcRef.current?.signalingState === 'have-local-offer';

    if (opponentSocketId) {
      lastOpponentSocketIdRef.current = opponentSocketId;
    }

    const existingState = pcRef.current?.connectionState;
    const shouldResetExistingPeer =
      opponentChanged ||
      stalePreOpponentOffer ||
      (selfRejoined && Boolean(pcRef.current)) ||
      (oppJoinedAnew && Boolean(pcRef.current) && existingState !== 'connected');

    if (shouldResetExistingPeer) {
      closePeerOnly();
      Promise.resolve().then(() => {
        if (unmountedRef.current) return;
        resetPeerUiState();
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

    if (
      !shouldResetExistingPeer &&
      (existingState === 'connected' || existingState === 'connecting')
    ) {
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
        if ((err as Error)?.message !== 'Peer connection cancelled') {
          console.error('[WebRTC] Failed to re-establish peer voice:', err);
        }
      }
    })();
  }, [
    isJoined,
    isSpectator,
    isVoiceEnabled,
    isOpponentConnected,
    opponentSocketId,
    opponentJoinSeq,
    selfJoinSeq,
    socket,
    roomId,
    closePeerOnly,
    resetPeerUiState,
    ensurePeerConnection,
    ensureAudioTrackOnPeer,
    sendOffer,
  ]);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      teardownVoiceResources();
    };
  }, [teardownVoiceResources]);

  return {
    isMuted,
    isPeerConnected: isSpectator || !isVoiceEnabled ? false : isPeerConnected,
    hasMicPermission: isSpectator || !isVoiceEnabled ? false : hasMicPermission,
    remoteAudioActive: isSpectator || !isVoiceEnabled ? false : remoteAudioActive,
    isAudioBlocked: isSpectator || !isVoiceEnabled ? false : isAudioBlocked,
    isVoiceFailed: isSpectator || !isVoiceEnabled ? false : isVoiceFailed,
    isLocalSpeaking: isSpectator || !isVoiceEnabled || isMuted ? false : isLocalSpeaking,
    localVoiceLevel: isSpectator || !isVoiceEnabled || isMuted ? 0 : localVoiceLevel,
    isRemoteSpeaking: isSpectator || !isVoiceEnabled ? false : isRemoteSpeaking,
    remoteVoiceLevel: isSpectator || !isVoiceEnabled ? 0 : remoteVoiceLevel,
    voiceError: isSpectator || !isVoiceEnabled ? null : voiceError,
    remoteAudioRef,
    startVoice,
    stopVoice,
    retryVoice,
    resumeRemoteAudio,
    toggleMute,
  };
};
