'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { useSoundEffects } from '@/hooks/useSoundEffects';

export const SoundToggle = () => {
  const { isMuted, toggleMute } = useSoundEffects();

  return (
    <button
      type="button"
      onClick={toggleMute}
      title={isMuted ? 'Unmute Chess Sound Effects' : 'Mute Chess Sound Effects'}
      aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
      className="relative flex items-center justify-center p-2 rounded-xl transition-all duration-200 border bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[#d4ff00] shadow-sm cursor-pointer"
    >
      {isMuted ? (
        <VolumeX className="w-4 h-4 text-[var(--text-muted)] transition-transform hover:scale-105" />
      ) : (
        <Volume2 className="w-4 h-4 text-[var(--lime-text)] transition-transform hover:scale-105" />
      )}
    </button>
  );
};
