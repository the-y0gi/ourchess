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

interface EmotePickerProps {
  onSelectEmote: (emoteId: string) => void;
}

export const EmotePicker = ({ onSelectEmote }: EmotePickerProps) => {
  return (
    <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 p-1.5 bg-[var(--surface)] border border-[var(--border)] rounded-xl">
      {CHESS_EMOTES.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => onSelectEmote(e.id)}
          title={e.label}
          aria-label={e.label}
          className="p-1.5 text-lg hover:bg-[var(--surface-hover)] rounded-lg transition-transform hover:scale-125 active:scale-95 cursor-pointer"
        >
          {e.emoji}
        </button>
      ))}
    </div>
  );
};
