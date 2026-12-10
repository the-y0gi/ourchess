export interface AudioLevelSample {
  level: number;
  isSpeaking: boolean;
}

type AudioContextConstructor = typeof AudioContext;

let sharedAudioContext: AudioContext | null = null;

const getSharedAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;

  const AudioCtx = (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
  ) as AudioContextConstructor | undefined;
  if (!AudioCtx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
};

/**
 * Monitors a WebRTC MediaStream's real-time audio RMS amplitude via Web Audio AnalyserNode
 * without routing to speakers (zero mic echo feedback), applying noise gating & hangover smoothing.
 */
export const createStreamAudioMonitor = (
  stream: MediaStream,
  onSample: (sample: AudioLevelSample) => void
): (() => void) => {
  let disposed = false;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;

  try {
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      onSample({ level: 0, isSpeaking: false });
      return () => {};
    }

    const ctx = getSharedAudioContext();
    if (!ctx) {
      onSample({ level: 0, isSpeaking: false });
      return () => {};
    }

    source = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);

    const buffer = new Uint8Array(analyser.fftSize);
    const NOISE_FLOOR = 0.018;
    const HANGOVER_MS = 340;
    let lastActiveMs = 0;
    let smoothedLevel = 0;
    let prevSpeaking = false;
    let prevQuantizedLevel = -1;

    timerId = setInterval(() => {
      if (disposed || !analyser) return;

      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === 'ended' || !track.enabled) {
        if (prevSpeaking || prevQuantizedLevel !== 0) {
          prevSpeaking = false;
          prevQuantizedLevel = 0;
          smoothedLevel = 0;
          onSample({ level: 0, isSpeaking: false });
        }
        return;
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      analyser.getByteTimeDomainData(buffer);
      let sumSquares = 0;
      for (let i = 0; i < buffer.length; i++) {
        const centered = (buffer[i] - 128) / 128;
        sumSquares += centered * centered;
      }
      const rms = Math.sqrt(sumSquares / buffer.length);
      const rawLevel =
        rms <= NOISE_FLOOR ? 0 : Math.min(1, (rms - NOISE_FLOOR) / 0.13);

      smoothedLevel = smoothedLevel * 0.45 + rawLevel * 0.55;
      const now = Date.now();
      if (rawLevel > 0.05) {
        lastActiveMs = now;
      }

      const speakingNow = now - lastActiveMs < HANGOVER_MS;
      const quantizedLevel = speakingNow
        ? Math.max(0.15, Math.round(smoothedLevel * 20) / 20)
        : 0;

      if (speakingNow !== prevSpeaking || quantizedLevel !== prevQuantizedLevel) {
        prevSpeaking = speakingNow;
        prevQuantizedLevel = quantizedLevel;
        onSample({
          level: quantizedLevel,
          isSpeaking: speakingNow,
        });
      }
    }, 65);
  } catch {
    onSample({ level: 0, isSpeaking: false });
  }

  return () => {
    disposed = true;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    try {
      source?.disconnect();
      analyser?.disconnect();
    } catch {
      // Safe cleanup if Web Audio context already tore down
    }
    source = null;
    analyser = null;
  };
};
