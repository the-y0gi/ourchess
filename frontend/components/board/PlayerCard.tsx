'use client';

import type { ReactNode } from 'react';
import { Check, Mic, MicOff, Share2 } from 'lucide-react';
import { GameTimer } from './GameTimer';
import { NeoKing } from './NeoChessPieces';
import { CapturedPiecesTray } from './CapturedPiecesTray';
import { PlayerReactionState, ReactionBubble } from './ReactionBubble';
import { VoiceWave } from '@/components/voice/VoiceWave';

interface PlayerCardProps {
  username: string;
  eloRating?: number;
  isTurn: boolean;
  isTimerPaused?: boolean;
  isInCheck?: boolean;
  color: 'w' | 'b';
  timeInSeconds: number;
  hasVoice?: boolean;
  isMuted?: boolean;
  isSpeaking?: boolean;
  voiceLevel?: number;
  isWaiting?: boolean;
  copiedLink?: boolean;
  onShareLink?: () => void;
  captured?: Array<{ type: string; color: string }>;
  opponentCaptured?: Array<{ type: string; color: string }>;
  reaction?: PlayerReactionState | null;
  isSpectatorView?: boolean;
  headerAction?: ReactNode;
  isReplay?: boolean;
  replaySubtext?: string;
  eloDelta?: number | null;
  replayRightBadge?: string | null;
}

export const PlayerCard = ({
  username,
  eloRating = 800,
  isTurn,
  isTimerPaused = false,
  isInCheck = false,
  color,
  timeInSeconds,
  hasVoice = false,
  isMuted = true,
  isSpeaking = false,
  voiceLevel = 0,
  isWaiting = false,
  copiedLink = false,
  onShareLink,
  captured = [],
  opponentCaptured = [],
  reaction = null,
  isSpectatorView = false,
  headerAction,
  isReplay = false,
  replaySubtext,
  eloDelta = null,
  replayRightBadge = null,
}: PlayerCardProps) => {
  const isVoiceLive = !isSpectatorView && !isWaiting && hasVoice && !isMuted;
  const speakingNow = isVoiceLive && isSpeaking;

  return (
    <div
      className={`flex items-center justify-between gap-2 w-full px-2.5 py-1.5 sm:px-3.5 sm:py-2 min-[900px]:px-3.5 min-[900px]:py-3 rounded-xl sm:rounded-2xl min-[900px]:rounded-none border min-[900px]:border-0 shadow-xs min-[900px]:shadow-none transition-colors duration-200 ${
        isTurn
          ? 'bg-[var(--surface)] border-[var(--lime-btn-border)] ring-1 ring-[#d4ff00]/50 min-[900px]:ring-0 min-[900px]:bg-[var(--lime-dim)]/45'
          : 'bg-[var(--surface)] border-[var(--border)] min-[900px]:bg-transparent'
      }`}
    >
      {/* Player Identity with Sculpted Neo King Avatar */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <div
          className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0 transition-all duration-150 ${
            color === 'w'
              ? 'bg-[#23262f] border-zinc-700'
              : 'bg-[#e4e8f0] border-zinc-300'
          } ${
            speakingNow
              ? 'ring-2 ring-[#d4ff00] shadow-[0_0_12px_rgba(212,255,0,0.48)] scale-[1.03]'
              : ''
          }`}
        >
          <NeoKing color={color} svgStyle={{ width: 22, height: 22 }} />
          <span
            className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded sm:rounded-md border border-[var(--surface)] flex items-center justify-center text-[8px] sm:text-[9px] font-black leading-none ${
              color === 'w' ? 'bg-white text-zinc-900' : 'bg-zinc-900 text-white'
            }`}
          >
            {color === 'w' ? 'W' : 'B'}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 h-5 sm:h-6 min-w-0">
            <span className="font-bold text-xs sm:text-sm tracking-tight text-[var(--text)] truncate">
              {username}
            </span>
            {!isWaiting && (
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-[var(--surface-hover)] text-[var(--text-muted)] border border-[var(--border)] shrink-0">
                {eloRating}
              </span>
            )}
            {headerAction}
            <ReactionBubble reaction={reaction} />
          </div>

          <div className="flex items-center gap-2 mt-0.5 min-h-5 min-w-0">
            {isReplay ? (
              <span className="text-[10px] sm:text-[11px] font-semibold text-[var(--text-muted)] truncate shrink-0">
                {replaySubtext || (color === 'w' ? 'White Pieces' : 'Black Pieces')}
              </span>
            ) : isWaiting ? (
              <span className="text-[10px] sm:text-[11px] font-semibold text-[var(--lime-text)] truncate shrink-0">
                Share link to start
              </span>
            ) : isSpectatorView ? (
              <span className="text-[10px] sm:text-[11px] font-semibold text-[var(--text-muted)] truncate shrink-0">
                {color === 'w' ? 'White Pieces' : 'Black Pieces'}
              </span>
            ) : !hasVoice || isMuted ? (
              <span className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[var(--text-muted)] shrink-0">
                <MicOff className="w-3 h-3" /> {hasVoice ? 'Muted' : 'Voice Off'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-[var(--lime-text)] shrink-0">
                <Mic className="w-3 h-3 shrink-0" />
                <span>{speakingNow ? 'Speaking' : 'Voice Live'}</span>
                {speakingNow && <VoiceWave active speaking level={voiceLevel} size="xs" />}
              </span>
            )}

            {/* Inline captured pieces on mobile/tablet so zero extra vertical height is added */}
            {!isWaiting && (
              <div className="min-[900px]:hidden min-w-0 overflow-hidden">
                <CapturedPiecesTray
                  captured={captured}
                  color={color}
                  opponentCaptured={opponentCaptured}
                  inline
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Invite Share Button when waiting, otherwise Check Indicator + Match Clock */}
      {isWaiting && onShareLink ? (
        <button
          type="button"
          onClick={onShareLink}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] text-[11px] sm:text-xs font-extrabold transition-transform active:scale-95 shrink-0 cursor-pointer"
        >
          {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{copiedLink ? 'Copied!' : 'Invite'}</span>
        </button>
      ) : isReplay ? (
        <div className="flex items-center gap-1.5 shrink-0">
          {isInCheck && (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-rose-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow-xs">
              Check
            </span>
          )}
          {typeof eloDelta === 'number' && eloDelta !== 0 && (
            <span
              className={`px-2 py-0.5 rounded-lg font-mono text-[10px] sm:text-[11px] font-extrabold border ${
                eloDelta > 0
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35'
                  : 'bg-rose-500/15 text-rose-500 border-rose-500/35'
              }`}
            >
              {eloDelta > 0 ? `+${eloDelta}` : eloDelta}
            </span>
          )}
          {replayRightBadge && (
            <span className="px-2 py-1 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] text-[10px] font-extrabold text-[var(--text)]">
              {replayRightBadge}
            </span>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 shrink-0">
          {isInCheck && (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-rose-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow-xs">
              Check
            </span>
          )}
          <GameTimer
            timeInSeconds={timeInSeconds}
            isActive={isTurn}
            isPaused={isTimerPaused}
            playerName={username}
          />
        </div>
      )}
    </div>
  );
};
