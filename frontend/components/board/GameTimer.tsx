'use client';

import { useMemo } from 'react';
import { Clock, Pause } from 'lucide-react';

interface GameTimerProps {
  timeInSeconds: number;
  isActive: boolean;
  isPaused?: boolean;
  playerName: string;
}

export const GameTimer = ({
  timeInSeconds,
  isActive,
  isPaused = false,
  playerName,
}: GameTimerProps) => {
  const formattedTime = useMemo(() => {
    const clamped = Math.max(0, timeInSeconds);
    const minutes = Math.floor(clamped / 60);
    const seconds = clamped % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, [timeInSeconds]);

  const isLowTime = timeInSeconds <= 30;
  const isCriticalTime = timeInSeconds <= 10;
  const showPauseState = isActive && isPaused;

  return (
    <div
      aria-label={`Clock for ${playerName}: ${formattedTime}${showPauseState ? ' (paused)' : ''}`}
      className={`flex items-center gap-1 sm:gap-2 px-2 py-1 sm:px-3.5 sm:py-1.5 rounded-lg sm:rounded-xl border transition-all duration-200 font-mono text-sm sm:text-base font-extrabold select-none shrink-0 ${
        isActive
          ? isCriticalTime
            ? `bg-rose-600 border-rose-500 text-white shadow-sm ${showPauseState ? '' : 'animate-pulse'}`
            : isLowTime
            ? 'bg-amber-400 border-amber-600 text-zinc-950 shadow-sm'
            : 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 shadow-sm'
          : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text-muted)]'
      }`}
    >
      {showPauseState ? (
        <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-current" />
      ) : (
        <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isActive ? 'text-current' : 'opacity-60'}`} />
      )}
      <span className="tracking-tight tabular-nums">{formattedTime}</span>
    </div>
  );
};
