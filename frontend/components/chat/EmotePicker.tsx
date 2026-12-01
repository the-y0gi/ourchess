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
      className="bg-[var(--surface)] border border-[var(--border)] min-[900px]:border-0 min-[900px]:bg-transparent shadow-xs min-[900px]:shadow-none rounded-xl sm:rounded-2xl min-[900px]:rounded-none p-1 sm:p-2 min-[900px]:p-0 w-full transition-colors"
    >
      {/* Only show header on 900px+ Studio Sidebar so mobile/tablet dock height never jumps */}
      <div className="hidden min-[900px]:flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
          Quick Reactions
        </span>

        {lastEmote && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 text-[10px] font-bold max-w-[180px] truncate">
            <span>{lastEmote.emoji}</span>
            <span className="truncate">{lastEmote.sender}</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
        {CHESS_EMOTES.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => onSelectEmote(e.id)}
            title={e.label}
            aria-label={`Send ${e.label} reaction`}
            className="h-8 sm:h-9 min-[900px]:h-10 rounded-lg sm:rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] border border-[var(--border)] hover:border-[var(--lime-btn-border)]/60 text-base sm:text-lg min-[900px]:text-xl flex items-center justify-center transition-transform hover:scale-110 active:scale-90 cursor-pointer select-none"
          >
            {e.emoji}
          </button>
        ))}
      </div>
    </div>
  );
};
