'use client';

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

interface EmotePickerProps {
  onSelectEmote: (emoteId: string) => void;
  lastEmote?: LatestEmoteBanner | null;
}

export const EmotePicker = ({ onSelectEmote, lastEmote }: EmotePickerProps) => {
  return (
    <div
      className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-3 w-full transition-colors"
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
          Quick Reactions
        </span>

        {lastEmote && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 text-[10px] font-bold max-w-[180px] truncate">
            <span>{lastEmote.emoji}</span>
            <span className="truncate">{lastEmote.sender}</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1.5">
        {CHESS_EMOTES.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => onSelectEmote(e.id)}
            title={e.label}
            aria-label={`Send ${e.label} reaction`}
            className="h-10 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] border border-[var(--border)] hover:border-[var(--lime-btn-border)]/60 text-lg sm:text-xl flex items-center justify-center transition-transform hover:scale-110 active:scale-90 cursor-pointer select-none"
          >
            {e.emoji}
          </button>
        ))}
      </div>
    </div>
  );
};
