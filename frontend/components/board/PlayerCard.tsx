'use client';

import { Mic, MicOff } from 'lucide-react';
import { GameTimer } from './GameTimer';
import { SpiralKing } from './SpiralChessPieces';

interface PlayerCardProps {
  username: string;
  eloRating?: number;
  isTurn: boolean;
  color: 'w' | 'b';
  timeInSeconds: number;
  isMuted?: boolean;
  isSpeaking?: boolean;
}

export const PlayerCard = ({
  username,
  eloRating = 1200,
  isTurn,
  color,
  timeInSeconds,
  isMuted = true,
  isSpeaking = false,
}: PlayerCardProps) => {
  return (
    <div
      className={`flex items-center justify-between gap-2 w-full px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl border transition-all duration-200 ${
        isTurn
          ? 'bg-[var(--surface)] border-[var(--lime-btn-border)] ring-1 ring-[#d4ff00]/50'
          : 'bg-[var(--surface)] border-[var(--border)]'
      }`}
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      {/* Player Identity with Sculpted Spiral King Avatar */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div
          className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0 ${
            color === 'w'
              ? 'bg-[#23262f] border-zinc-700'
              : 'bg-[#e4e8f0] border-zinc-300'
          }`}
        >
          <SpiralKing color={color} svgStyle={{ width: 26, height: 26 }} />
          <span
            className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-md border border-[var(--surface)] flex items-center justify-center text-[9px] font-black leading-none ${
              color === 'w' ? 'bg-white text-zinc-900' : 'bg-zinc-900 text-white'
            }`}
          >
            {color === 'w' ? 'W' : 'B'}
          </span>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="font-bold text-xs sm:text-sm tracking-tight text-[var(--text)] truncate">
              {username}
            </span>
            <span className="text-[10px] sm:text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-[var(--surface-hover)] text-[var(--text-muted)] border border-[var(--border)] shrink-0">
              {eloRating}
            </span>
          </div>

          <div className="flex items-center gap-1 mt-0.5">
            {isMuted ? (
              <span className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[var(--text-muted)]">
                <MicOff className="w-3 h-3" /> Muted
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-[var(--lime-text)]">
                <Mic className={`w-3 h-3 ${isSpeaking ? 'animate-bounce' : ''}`} />
                {isSpeaking ? 'Speaking...' : 'Voice Live'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Match Clock */}
      <GameTimer timeInSeconds={timeInSeconds} isActive={isTurn} playerName={username} />
    </div>
  );
};
