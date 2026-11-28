'use client';

import { Mic, MicOff } from 'lucide-react';
import { GameTimer } from './GameTimer';

interface PlayerCardProps {
  username: string;
  avatar?: string;
  eloRating?: number;
  isTurn: boolean;
  color: 'w' | 'b';
  timeInSeconds: number;
  isMuted?: boolean;
  isSpeaking?: boolean;
}

export const PlayerCard = ({
  username,
  avatar,
  eloRating = 1200,
  isTurn,
  color,
  timeInSeconds,
  isMuted = true,
  isSpeaking = false,
}: PlayerCardProps) => {
  const avatarUrl = avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${username}`;

  return (
    <div
      className={`flex items-center justify-between w-full px-4 py-3 rounded-2xl border transition-all duration-200 ${
        isTurn
          ? 'bg-surface border-[#d4ff00] shadow-lg shadow-[#d4ff00]/10 ring-1 ring-[#d4ff00]/40'
          : 'bg-surface border-border'
      }`}
    >
      {/* Player Identity */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <img
            src={avatarUrl}
            alt={username}
            className={`w-11 h-11 rounded-2xl border-2 bg-surface object-cover ${
              isTurn ? 'border-[#d4ff00]' : 'border-border'
            }`}
          />
          {/* Piece Color badge */}
          <span
            className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-lg border-2 border-surface flex items-center justify-center text-[10px] font-black ${
              color === 'w' ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-slate-100'
            }`}
          >
            {color === 'w' ? 'W' : 'B'}
          </span>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight">{username}</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-surface-hover text-text-muted border border-border">
              {eloRating}
            </span>
          </div>

          {/* Voice Indicator */}
          <div className="flex items-center gap-1.5 mt-1">
            {isMuted ? (
              <span className="flex items-center gap-1 text-[11px] text-text-muted">
                <MicOff className="w-3 h-3" /> Muted
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[11px] text-[#d4ff00] font-semibold">
                <Mic className={`w-3 h-3 ${isSpeaking ? 'animate-bounce' : ''}`} />
                {isSpeaking ? 'Speaking...' : 'Voice Live'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Clock */}
      <GameTimer timeInSeconds={timeInSeconds} isActive={isTurn} playerName={username} />
    </div>
  );
};
