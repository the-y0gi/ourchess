'use client';

import { AnimatePresence, motion } from 'framer-motion';

export interface PlayerReactionState {
  id: number;
  emoteId: string;
  emoji: string;
  sender: string;
  fromSpectator?: boolean;
}

interface ReactionBubbleProps {
  reaction?: PlayerReactionState | null;
}

const EMOJI_MOTION_MAP: Record<
  string,
  { scale?: number[]; rotate?: number[]; x?: number[]; y?: number[] }
> = {
  crying_king: { y: [0, 2, -1, 2, 0], rotate: [0, -9, 9, -6, 0] },
  fire: { scale: [1, 1.24, 1.06, 1.28, 1], rotate: [0, -7, 7, -4, 0] },
  gg: { y: [0, -2.5, 1, -2, 0], rotate: [0, -10, 10, -4, 0] },
  mind_blown: { scale: [0.95, 1.32, 1.04, 1.24, 1], x: [0, -2, 2, -1.5, 1.5, 0] },
  dead: { rotate: [0, -16, 14, -10, 6, 0], scale: [1, 1.16, 1] },
  king: { y: [0, -3.5, 0, -2, 0], rotate: [0, -6, 6, 0], scale: [1, 1.22, 1.08, 1] },
};

export const ReactionBubble = ({ reaction }: ReactionBubbleProps) => {
  return (
    <AnimatePresence initial={false} mode="wait">
      {reaction && (
        <motion.div
          key={reaction.id}
          aria-label={`${reaction.sender} reacted ${reaction.emoji}`}
          initial={{ opacity: 0, scale: 0.25, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.35, y: -6, transition: { duration: 0.14 } }}
          transition={{ type: 'spring', stiffness: 480, damping: 20 }}
          className="relative inline-flex items-center justify-center h-5 sm:h-6 px-2 rounded-full bg-[#d4ff00]/25 border border-[var(--lime-btn-border)] shadow-xs shrink-0 select-none"
        >
          {/* Expanding pulse glow ring on arrival */}
          <motion.span
            key={`pulse-${reaction.id}`}
            initial={{ opacity: 0.85, scale: 0.9 }}
            animate={{ opacity: 0, scale: 1.9 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#d4ff00]"
          />

          {/* Expressive per-emoji micro-animation */}
          <motion.span
            key={`emoji-${reaction.id}`}
            animate={EMOJI_MOTION_MAP[reaction.emoteId] || EMOJI_MOTION_MAP.fire}
            transition={{
              duration: 0.85,
              repeat: 2,
              ease: 'easeInOut',
            }}
            className="relative z-10 text-sm sm:text-base leading-none"
          >
            {reaction.emoji}
          </motion.span>

          {reaction.fromSpectator && (
            <span className="relative z-10 ml-1 text-[9px] sm:text-[10px] font-extrabold text-[var(--text)] max-w-[66px] truncate">
              {reaction.sender}
            </span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
