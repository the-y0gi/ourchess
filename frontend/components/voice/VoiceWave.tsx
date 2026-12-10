'use client';

interface VoiceWaveProps {
  active: boolean;
  speaking: boolean;
  level?: number;
  size?: 'xs' | 'sm' | 'md';
  tone?: 'lime' | 'dark';
}

const BAR_WEIGHTS = [0.55, 0.92, 1.0, 0.78, 0.5];
const BAR_DELAYS = ['0ms', '110ms', '220ms', '90ms', '180ms'];

/**
 * Animated sound-wave equalizer reacting in real time to live speech volume.
 */
export const VoiceWave = ({
  active,
  speaking,
  level = 0,
  size = 'sm',
  tone = 'lime',
}: VoiceWaveProps) => {
  if (!active) return null;

  const heightPx = size === 'xs' ? 12 : size === 'sm' ? 15 : 18;
  const barWidthClass = size === 'xs' ? 'w-[2px]' : 'w-[2.5px]';
  const gapClass = size === 'xs' ? 'gap-[1.5px]' : 'gap-[2px]';
  const barColorClass =
    tone === 'dark'
      ? 'bg-zinc-950'
      : speaking
        ? 'bg-[var(--lime-text)]'
        : 'bg-[var(--lime-text)]/55';

  const normalized = speaking ? Math.max(0.25, Math.min(1, level)) : 0;

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center ${gapClass} shrink-0`}
      style={{ height: `${heightPx}px` }}
    >
      {BAR_WEIGHTS.map((weight, idx) => {
        const minRatio = speaking ? 0.28 : 0.24;
        const barRatio = speaking
          ? Math.min(1, minRatio + normalized * weight * 0.72)
          : minRatio + (idx % 2 === 1 ? 0.1 : 0);

        return (
          <span
            key={idx}
            className={`${barWidthClass} rounded-full transition-all duration-100 ease-out ${barColorClass} ${
              speaking ? 'animate-voice-wave' : ''
            }`}
            style={{
              height: `${Math.round(barRatio * 100)}%`,
              animationDelay: speaking ? BAR_DELAYS[idx] : undefined,
            }}
          />
        );
      })}
    </span>
  );
};
