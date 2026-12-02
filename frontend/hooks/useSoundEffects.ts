'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

const MUTE_STORAGE_KEY = 'our-chess-sfx-muted';

// Module-level shared Web Audio & Mute store so Navbar, 2D Hero Board,
// 3D Showcase, and Live Game Room all share one synced mute toggle & unlocked AudioContext.
let sharedCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;
let listenersAttached = false;
let unlockedState = false;
const storeListeners = new Set<() => void>();

const emitStoreChange = () => {
  storeListeners.forEach((listener) => listener());
};

const readMutedPreference = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

const setMutedPreference = (muted: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
  emitStoreChange();
};

const subscribeStore = (callback: () => void) => {
  storeListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === MUTE_STORAGE_KEY) callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    storeListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
};

const getMutedSnapshot = () => readMutedPreference();
const getUnlockedSnapshot = () => unlockedState;
const getServerSnapshot = () => false;

const getOrCreateAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
  }
  if (!sharedNoiseBuffer && sharedCtx) {
    const sampleRate = sharedCtx.sampleRate;
    const len = Math.floor(sampleRate * 0.65);
    const buffer = sharedCtx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    sharedNoiseBuffer = buffer;
  }
  return sharedCtx;
};

const markUnlockedIfRunning = (ctx: AudioContext) => {
  if (ctx.state === 'running' && !unlockedState) {
    unlockedState = true;
    emitStoreChange();
  }
};

/**
 * Unlocks Web Audio safely inside a user gesture. Avoids creating/starting AudioContext
 * on un-interacted background loops (prevents Chrome warnings & queued burst SFX).
 */
export const unlockSharedAudio = (): AudioContext | null => {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        markUnlockedIfRunning(ctx);
      })
      .catch(() => {
        // Browser blocked resume outside user gesture; next interaction retries cleanly
      });
  } else {
    markUnlockedIfRunning(ctx);
  }
  return ctx;
};

const attachGlobalUnlockListeners = () => {
  if (typeof window === 'undefined' || listenersAttached || unlockedState) return;
  listenersAttached = true;

  const onFirstGesture = () => {
    const ctx = unlockSharedAudio();
    if (ctx && ctx.state === 'running') {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
      listenersAttached = false;
    }
  };

  window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
};

interface ToneOptions {
  type: OscillatorType;
  fStart: number;
  fEnd: number;
  dur: number;
  gainPeak: number;
  delay?: number;
}

const scheduleTone = (ctx: AudioContext, opts: ToneOptions) => {
  const { type, fStart, fEnd, dur, gainPeak, delay = 0 } = opts;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(fStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(18, fEnd), start + dur);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.01);
};

interface NoiseOptions {
  filterType: BiquadFilterType;
  freqStart: number;
  freqEnd?: number;
  q: number;
  dur: number;
  gainPeak: number;
  delay?: number;
}

const scheduleNoise = (ctx: AudioContext, opts: NoiseOptions) => {
  if (!sharedNoiseBuffer) return;
  const { filterType, freqStart, freqEnd, q, dur, gainPeak, delay = 0 } = opts;
  const start = ctx.currentTime + delay;

  const src = ctx.createBufferSource();
  src.buffer = sharedNoiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freqStart, start);
  if (freqEnd !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), start + dur);
  }
  filter.Q.setValueAtTime(q, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(start);
  src.stop(start + dur + 0.01);
};

/**
 * High-performance Web Audio API synthesizer for acoustic chess SFX & 3D Slow-Mo Shatter.
 * Includes global shared Mute/Unmute state + browser autoplay unlock safety.
 */
export const useSoundEffects = () => {
  const isMuted = useSyncExternalStore(subscribeStore, getMutedSnapshot, getServerSnapshot);
  const audioUnlocked = useSyncExternalStore(
    subscribeStore,
    getUnlockedSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    attachGlobalUnlockListeners();
  }, []);

  // Returns an active AudioContext for auto-triggered events only when unlocked & unmuted;
  // for user-triggered clicks (`fromUserGesture = true`), resumes context immediately.
  const getPlayableCtx = useCallback((fromUserGesture = false): AudioContext | null => {
    if (readMutedPreference()) return null;
    if (fromUserGesture) {
      return unlockSharedAudio();
    }
    if (!sharedCtx || sharedCtx.state !== 'running') return null;
    return sharedCtx;
  }, []);

  // Crisp Acoustic Marble/Wood Chess Piece Tap (*Thock*)
  const playMove = useCallback(
    (fromUserGesture = false) => {
      const ctx = getPlayableCtx(fromUserGesture);
      if (!ctx) return;

      // Board body thud
      scheduleTone(ctx, { type: 'sine', fStart: 220, fEnd: 82, dur: 0.068, gainPeak: 0.34 });
      // Crisp stone/wood knock overtone
      scheduleTone(ctx, { type: 'triangle', fStart: 460, fEnd: 175, dur: 0.036, gainPeak: 0.18 });
      // Tactile dry placement snap
      scheduleNoise(ctx, {
        filterType: 'bandpass',
        freqStart: 1400,
        freqEnd: 900,
        q: 2.1,
        dur: 0.024,
        gainPeak: 0.16,
      });
    },
    [getPlayableCtx]
  );

  // Heavy Tournament Capture Strike (Punch + Crack + Body Slam)
  const playCapture = useCallback(
    (fromUserGesture = false) => {
      const ctx = getPlayableCtx(fromUserGesture);
      if (!ctx) return;

      // Heavy low-end impact thud
      scheduleTone(ctx, { type: 'sine', fStart: 165, fEnd: 44, dur: 0.17, gainPeak: 0.56 });
      // Sharp impact crack
      scheduleTone(ctx, { type: 'triangle', fStart: 540, fEnd: 110, dur: 0.09, gainPeak: 0.32 });
      // Woody/ceramic slam transient
      scheduleNoise(ctx, {
        filterType: 'bandpass',
        freqStart: 2200,
        freqEnd: 750,
        q: 1.5,
        dur: 0.075,
        gainPeak: 0.38,
      });
    },
    [getPlayableCtx]
  );

  // Cinematic 3D Slow-Motion Shatter + Acid-Lime Impact Boom
  const playShatter = useCallback(
    (fromUserGesture = false) => {
      const ctx = getPlayableCtx(fromUserGesture);
      if (!ctx) return;

      // 1. Deep Hit-Stop Impact Sub-Drop Boom
      scheduleTone(ctx, { type: 'sine', fStart: 125, fEnd: 30, dur: 0.56, gainPeak: 0.72 });
      scheduleTone(ctx, { type: 'triangle', fStart: 560, fEnd: 85, dur: 0.11, gainPeak: 0.34 });
      scheduleNoise(ctx, {
        filterType: 'bandpass',
        freqStart: 2500,
        freqEnd: 650,
        q: 1.2,
        dur: 0.095,
        gainPeak: 0.44,
      });

      // 2. Staggered 0.16x Slow-Mo Crystalline Shard Spray
      const shardPitches = [1680, 1180, 2140, 1460, 1890];
      shardPitches.forEach((freq, i) => {
        const delay = 0.055 + i * 0.072;
        scheduleNoise(ctx, {
          filterType: 'bandpass',
          freqStart: freq * 1.35,
          freqEnd: freq * 0.65,
          q: 3.4,
          dur: 0.11,
          gainPeak: 0.16 - i * 0.02,
          delay,
        });
        scheduleTone(ctx, {
          type: 'sine',
          fStart: freq,
          fEnd: freq * 0.88,
          dur: 0.16,
          gainPeak: 0.065 - i * 0.008,
          delay,
        });
      });
    },
    [getPlayableCtx]
  );

  // King Check Warning Chime
  const playCheck = useCallback(
    (fromUserGesture = false) => {
      const ctx = getPlayableCtx(fromUserGesture);
      if (!ctx) return;
      [520, 680].forEach((freq, i) => {
        scheduleTone(ctx, {
          type: 'sine',
          fStart: freq,
          fEnd: freq * 0.98,
          dur: 0.24,
          gainPeak: 0.32,
          delay: i * 0.055,
        });
      });
    },
    [getPlayableCtx]
  );

  // Checkmate Victory Arpeggio
  const playCheckmate = useCallback(
    (fromUserGesture = false) => {
      const ctx = getPlayableCtx(fromUserGesture);
      if (!ctx) return;
      [440, 554, 659, 880].forEach((freq, idx) => {
        scheduleTone(ctx, {
          type: 'sine',
          fStart: freq,
          fEnd: freq,
          dur: 0.48,
          gainPeak: 0.26,
          delay: idx * 0.095,
        });
      });
    },
    [getPlayableCtx]
  );

  // Low Time Tick
  const playTick = useCallback(() => {
    const ctx = getPlayableCtx(false);
    if (!ctx) return;
    scheduleTone(ctx, { type: 'sine', fStart: 820, fEnd: 740, dur: 0.04, gainPeak: 0.16 });
  }, [getPlayableCtx]);

  // Subtle Two-Note Reaction Pop
  const playReaction = useCallback(
    (fromUserGesture = false) => {
      const ctx = getPlayableCtx(fromUserGesture);
      if (!ctx) return;
      scheduleTone(ctx, { type: 'sine', fStart: 520, fEnd: 780, dur: 0.08, gainPeak: 0.16 });
      scheduleTone(ctx, {
        type: 'sine',
        fStart: 780,
        fEnd: 960,
        dur: 0.1,
        gainPeak: 0.14,
        delay: 0.055,
      });
    },
    [getPlayableCtx]
  );

  const unlockAudio = useCallback(() => {
    unlockSharedAudio();
  }, []);

  const toggleMute = useCallback(() => {
    const currentlyMuted = readMutedPreference();
    const nextMuted = !currentlyMuted;
    setMutedPreference(nextMuted);

    if (!nextMuted) {
      const ctx = unlockSharedAudio();
      if (ctx) {
        // Subtle crisp confirmation tap when unmuting
        scheduleTone(ctx, { type: 'sine', fStart: 540, fEnd: 720, dur: 0.075, gainPeak: 0.16 });
      }
    }
  }, []);

  return useMemo(
    () => ({
      isMuted,
      audioUnlocked,
      toggleMute,
      unlockAudio,
      playMove,
      playCapture,
      playShatter,
      playCheck,
      playCheckmate,
      playTick,
      playReaction,
    }),
    [
      isMuted,
      audioUnlocked,
      toggleMute,
      unlockAudio,
      playMove,
      playCapture,
      playShatter,
      playCheck,
      playCheckmate,
      playTick,
      playReaction,
    ]
  );
};
