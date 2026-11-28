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
      className={`flex items-center gap-2 px-4 py-2 rounded-2xl border transition-all duration-200 font-mono text-lg font-extrabold select-none ${
        isActive
          ? isCriticalTime
            ? 'bg-rose-500/20 border-rose-500 text-rose-400 shadow-lg shadow-rose-500/20 animate-pulse'
            : isLowTime
            ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10'
            : 'bg-[#d4ff00]/15 border-[#d4ff00] text-[#d4ff00] dark:text-[#d4ff00] shadow-lg shadow-[#d4ff00]/15'
          : 'bg-surface border-border text-text-muted opacity-75'
      }`}
    >
      <Clock className={`w-4 h-4 ${isActive ? 'text-current animate-pulse' : 'opacity-40'}`} />
      <span className="tracking-tight">{formattedTime}</span>
    </div>
  );
};
