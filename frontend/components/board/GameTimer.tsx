'use client';

import { useMemo } from 'react';
import { Clock } from 'lucide-react';

interface GameTimerProps {
  timeInSeconds: number;
  isActive: boolean;
  playerName: string;
}

export const GameTimer = ({ timeInSeconds, isActive, playerName }: GameTimerProps) => {
  const formattedTime = useMemo(() => {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = timeInSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, [timeInSeconds]);

  const isLowTime = timeInSeconds <= 30;
  const isCriticalTime = timeInSeconds <= 10;

  return (
    <div
      className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border transition-all duration-300 font-mono text-lg font-bold select-none ${
        isActive
          ? isCriticalTime
            ? 'bg-rose-500/20 border-rose-500 text-rose-400 shadow-lg shadow-rose-500/20 animate-pulse'
            : isLowTime
            ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10'
            : 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 shadow-md shadow-emerald-500/10'
          : 'bg-slate-800/80 border-slate-700/60 text-slate-400 opacity-80'
      }`}
    >
      <Clock className={`w-4 h-4 ${isActive ? 'animate-spin-slow text-current' : 'text-slate-500'}`} />
      <span>{formattedTime}</span>
    </div>
  );
};
