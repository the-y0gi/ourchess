'use client';

import Image from 'next/image';
import { Mic, MicOff, Shield } from 'lucide-react';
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
      className={`flex items-center justify-between w-full px-4 py-2.5 rounded-2xl border transition-all duration-300 ${
        isTurn
          ? 'bg-slate-800/90 border-amber-500/50 shadow-lg shadow-amber-500/5 ring-1 ring-amber-500/30'
          : 'bg-slate-900/60 border-slate-800/80'
      }`}
    >
      {/* Player Identity */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <img
            src={avatarUrl}
            alt={username}
            className={`w-10 h-10 rounded-full border-2 bg-slate-800 ${
              isTurn ? 'border-amber-400' : 'border-slate-700'
            }`}
          />
          {/* Piece Color indicator badge */}
          <span
            className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-slate-900 flex items-center justify-center text-[10px] font-bold ${
              color === 'w' ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-slate-100'
            }`}
          >
            {color === 'w' ? 'W' : 'B'}
          </span>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-100 text-sm">{username}</span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
              {eloRating}
            </span>
          </div>

          {/* Voice Indicator */}
          <div className="flex items-center gap-1.5 mt-0.5">
            {isMuted ? (
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <MicOff className="w-3 h-3" /> Muted
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[11px] text-emerald-400">
                <Mic className={`w-3 h-3 ${isSpeaking ? 'animate-bounce text-emerald-300' : ''}`} />
                {isSpeaking ? 'Speaking...' : 'Mic On'}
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
