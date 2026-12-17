'use client';

import { useState } from 'react';

export interface EmoteItem {
  id: string;
  emoji: string;
  label: string;
}

export const CHESS_EMOTES: EmoteItem[] = [
  { id: 'crying_king', emoji: '😭', label: 'Crying' },
  { id: 'fire', emoji: '🔥', label: 'On Fire' },
  { id: 'gg', emoji: '🤝', label: 'Good Game' },
  { id: 'mind_blown', emoji: '🤯', label: 'Shocked' },
  { id: 'dead', emoji: '💀', label: 'Dead' },
  { id: 'king', emoji: '👑', label: 'King' },
];

export const getEmoteById = (emoteId: string): EmoteItem => {
  return CHESS_EMOTES.find((item) => item.id === emoteId) || CHESS_EMOTES[1];
};

export interface LatestEmoteBanner {
  id: number;
  emoji: string;
  sender: string;
}

export type ReactionTargetSide = 'w' | 'b' | 'both';

interface EmotePickerProps {
  onSelectEmote: (emoteId: string) => void;
  lastEmote?: LatestEmoteBanner | null;
  isSpectator?: boolean;
  reactionTarget?: ReactionTargetSide;
  onChangeReactionTarget?: (target: ReactionTargetSide) => void;
  whiteLabel?: string;
  blackLabel?: string;
}

export const EmotePicker = ({
  onSelectEmote,
  lastEmote,
  isSpectator = false,
  reactionTarget = 'both',
  onChangeReactionTarget,
  whiteLabel = 'White',
  blackLabel = 'Black',
}: EmotePickerProps) => {
  const [recentId, setRecentId] = useState<string | null>(null);

  const handleTap = (emoteId: string) => {
    setRecentId(emoteId);
    onSelectEmote(emoteId);
    setTimeout(() => {
      setRecentId((curr) => (curr === emoteId ? null : curr));
    }, 900);
  };

  const targetOptions: { key: ReactionTargetSide; label: string }[] = [
    { key: 'w', label: whiteLabel },
    { key: 'both', label: 'Both' },
    { key: 'b', label: blackLabel },
  ];

  const sentBadgeText = isSpectator
    ? reactionTarget === 'w'
      ? `Sent to ${whiteLabel} ✓`
      : reactionTarget === 'b'
      ? `Sent to ${blackLabel} ✓`
      : 'Sent to Both ✓'
    : 'Sent to opponent ✓';

  return (
    <div
      className="bg-[var(--surface)] border border-[var(--border)] min-[900px]:border-0 min-[900px]:bg-transparent shadow-xs min-[900px]:shadow-none rounded-xl sm:rounded-2xl min-[900px]:rounded-none p-1 sm:p-2 min-[900px]:p-0 w-full transition-colors"
    >
      {/* Only show header on 900px+ Studio Sidebar so mobile/tablet dock height never jumps */}
      <div className="hidden min-[900px]:flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
          {isSpectator ? 'React to Players' : 'Quick Reactions'}
        </span>

        {recentId ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)] text-[10px] font-extrabold max-w-[180px] truncate">
            {sentBadgeText}
          </span>
        ) : (
          lastEmote && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 text-[10px] font-bold max-w-[180px] truncate">
              <span>{lastEmote.emoji}</span>
              <span className="truncate">{lastEmote.sender}</span>
            </span>
          )
        )}
      </div>

      {/* Spectator Target Selector: React to White, Black, or Both */}
      {isSpectator && onChangeReactionTarget && (
        <div className="flex items-center justify-between gap-1.5 mb-1.5">
          <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] shrink-0 pl-0.5">
            React to
          </span>
          <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
            {targetOptions.map((opt) => {
              const active = reactionTarget === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onChangeReactionTarget(opt.key)}
                  title={`Target ${opt.label}`}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold truncate max-w-[92px] border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#d4ff00] text-zinc-950 border-[var(--lime-btn-border)]'
                      : 'bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-[var(--text)] border-[var(--border)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
        {CHESS_EMOTES.map((e) => {
          const isJustSent = recentId === e.id;
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => handleTap(e.id)}
              title={`Send ${e.label}`}
              aria-label={`Send ${e.label} reaction`}
              className={`h-8 sm:h-9 min-[900px]:h-10 rounded-lg sm:rounded-xl border text-base sm:text-lg min-[900px]:text-xl flex items-center justify-center transition-all cursor-pointer select-none ${
                isJustSent
                  ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] scale-105 -translate-y-0.5 shadow-sm'
                  : 'bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] border-[var(--border)] hover:border-[var(--lime-btn-border)]/60 hover:scale-110 active:scale-90'
              }`}
            >
              {e.emoji}
            </button>
          );
        })}
      </div>
    </div>
  );
};
