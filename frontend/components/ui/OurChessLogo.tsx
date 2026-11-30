'use client';

import { useId } from 'react';

interface OurChessMarkProps {
  className?: string;
}

/**
 * Official Our Chess. Brand Emblem — "Kinetic Knight" (Acid-Lime Edition)
 * Electric Acid-Lime rounded squircle housing a bold Obsidian sculpted Knight head,
 * diagonal negative-space spiral torso cut, sleek mane arc, and plinth base.
 */
export const OurChessMark = ({ className = 'w-9 h-9 sm:w-10 sm:h-10' }: OurChessMarkProps) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#deff2e" />
          <stop offset="100%" stopColor="#c5ed00" />
        </linearGradient>
        <linearGradient id={`acc-${uid}`} x1="15" y1="12" x2="65" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18181b" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
        <linearGradient id={`iv-${uid}`} x1="20" y1="14" x2="60" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#27272a" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
      </defs>

      {/* Acid-Lime Architectural Squircle */}
      <rect
        x="4"
        y="4"
        width="72"
        height="72"
        rx="20"
        fill={`url(#bg-${uid})`}
        stroke="#9ec200"
        strokeWidth="2.2"
      />

      {/* Dynamic Obsidian Mane Accent Arc */}
      <path
        d="M 20 45.5 C 18.2 32.5, 22.8 21, 31 15"
        stroke={`url(#acc-${uid})`}
        strokeWidth="3.4"
        strokeLinecap="round"
      />

      {/* Sculpted Obsidian Knight Head & Muzzle */}
      <path
        d="M 36.2 14 L 40.5 19.2 C 48.5 21.2, 55.6 26.8, 59.5 34.8 C 58.4 37.8, 54.8 39.2, 51.2 38.6 L 43.8 37.2 C 41.5 40.8, 34.5 44.6, 25.2 46.5 C 23.6 34.5, 27.4 22.5, 36.2 14 Z"
        fill={`url(#iv-${uid})`}
      />

      {/* Lower Kinetic Spiral Chest */}
      <path
        d="M 25.6 50.4 C 35.8 48.2, 43.5 44.2, 46.8 40.2 C 50.6 45.6, 54 51.2, 55.4 58.4 L 24.8 58.4 C 24.8 55.6, 25.1 52.8, 25.6 50.4 Z"
        fill={`url(#acc-${uid})`}
      />

      {/* Obsidian Base Plinth */}
      <rect x="22" y="61.5" width="36" height="4.4" rx="2.2" fill={`url(#iv-${uid})`} />
    </svg>
  );
};

export const OurChessLogo = ({
  showWordmark = true,
  compact = false,
}: {
  showWordmark?: boolean;
  compact?: boolean;
}) => (
  <div className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
    <OurChessMark
      className={`${
        compact ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-8 h-8 sm:w-10 sm:h-10'
      } transition-transform duration-200 group-hover:scale-105`}
    />
    {showWordmark && (
      <span
        className={`font-black tracking-tight text-[var(--text)] whitespace-nowrap ${
          compact ? 'text-lg sm:text-xl' : 'text-lg sm:text-2xl'
        }`}
      >
        Our Chess
        <span
          className="inline-block w-2 h-2 rounded-full bg-[#d4ff00] ml-0.5"
          style={{ border: '1px solid var(--dot-accent-border)' }}
        />
      </span>
    )}
  </div>
);
