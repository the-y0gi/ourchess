'use client';

import { motion } from 'framer-motion';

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
    <div className="flex items-center gap-1.5 p-1.5 bg-slate-900 border border-slate-800 rounded-xl">
      {CHESS_EMOTES.map((e) => (
        <button
          key={e.id}
          onClick={() => onSelectEmote(e.id)}
          title={e.label}
          className="p-1.5 text-lg hover:bg-slate-800 rounded-lg transition-transform hover:scale-125 active:scale-95"
        >
          {e.emoji}
        </button>
      ))}
    </div>
  );
};
