export interface AudioLevelSample {
  level: number;
  isSpeaking: boolean;
}

interface ChannelSmootherState {
  lastActiveMs: number;
  smoothedLevel: number;
  prevSpeaking: boolean;
  prevQuantizedLevel: number;
}

const createChannelState = (): ChannelSmootherState => ({
  lastActiveMs: 0,
  smoothedLevel: 0,
  prevSpeaking: false,
  prevQuantizedLevel: -1,
});

const NOISE_FLOOR = 0.015;
const HANGOVER_MS = 340;

const stepSmoother = (
  state: ChannelSmootherState,
  rawAmplitude: number,
  active: boolean,
  now: number,
  onSample: (sample: AudioLevelSample) => void
) => {
  if (!active) {
    if (state.prevSpeaking || state.prevQuantizedLevel !== 0) {
      state.prevSpeaking = false;
      state.prevQuantizedLevel = 0;
      state.smoothedLevel = 0;
      onSample({ level: 0, isSpeaking: false });
    }
    return;
  }

  const rawLevel =
    rawAmplitude <= NOISE_FLOOR ? 0 : Math.min(1, (rawAmplitude - NOISE_FLOOR) / 0.14);
  state.smoothedLevel = state.smoothedLevel * 0.42 + rawLevel * 0.58;

  if (rawLevel > 0.05) {
    state.lastActiveMs = now;
  }

  const speakingNow = now - state.lastActiveMs < HANGOVER_MS;
  const quantizedLevel = speakingNow
    ? Math.max(0.15, Math.round(state.smoothedLevel * 20) / 20)
    : 0;

  if (speakingNow !== state.prevSpeaking || quantizedLevel !== state.prevQuantizedLevel) {
    state.prevSpeaking = speakingNow;
    state.prevQuantizedLevel = quantizedLevel;
    onSample({
      level: quantizedLevel,
      isSpeaking: speakingNow,
    });
  }
};

/**
 * Monitors local & remote voice energy strictly via RTCPeerConnection.getStats()
 * so <audio> playback and microphone MediaStreams are never routed through Web Audio
 * or silenced by AudioContext graph/autoplay policies.
 */
export const createPeerStatsAudioMonitor = (
  pc: RTCPeerConnection,
  options: {
    isLocalActive: () => boolean;
    onLocalSample: (sample: AudioLevelSample) => void;
    onRemoteSample: (sample: AudioLevelSample) => void;
  }
): (() => void) => {
  let disposed = false;
  let polling = false;
  const localState = createChannelState();
  const remoteState = createChannelState();

  const timerId = setInterval(async () => {
    if (disposed || polling || pc.signalingState === 'closed') return;
    polling = true;

    try {
      const stats = await pc.getStats();
      if (disposed) return;

      let localLevel = 0;
      let remoteLevel = 0;
      let hasRemoteAudioTrack = false;

      stats.forEach((report) => {
        const rec = report as unknown as {
          type?: string;
          kind?: string;
          mediaType?: string;
          audioLevel?: number;
        };
        const isAudio = rec.kind === 'audio' || rec.mediaType === 'audio';
        if (!isAudio) return;

        if (rec.type === 'inbound-rtp') {
          hasRemoteAudioTrack = true;
          if (typeof rec.audioLevel === 'number' && rec.audioLevel > remoteLevel) {
            remoteLevel = rec.audioLevel;
          }
        } else if (rec.type === 'media-source') {
          if (typeof rec.audioLevel === 'number' && rec.audioLevel > localLevel) {
            localLevel = rec.audioLevel;
          }
        }
      });

      const now = Date.now();
      stepSmoother(
        localState,
        localLevel,
        options.isLocalActive(),
        now,
        options.onLocalSample
      );
      stepSmoother(
        remoteState,
        remoteLevel,
        hasRemoteAudioTrack,
        now,
        options.onRemoteSample
      );
    } catch {
      // Safe no-op during PeerConnection teardown
    } finally {
      polling = false;
    }
  }, 120);

  return () => {
    disposed = true;
    clearInterval(timerId);
    options.onLocalSample({ level: 0, isSpeaking: false });
    options.onRemoteSample({ level: 0, isSpeaking: false });
  };
};
