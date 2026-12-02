'use client';

import { Box } from 'lucide-react';
import { useCapture3DPreference } from '@/hooks/useCapture3DPreference';

interface Capture3DToggleProps {
  onToggle?: (nextEnabled: boolean) => void;
}

const CubeOffIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4 text-[var(--text-muted)] transition-transform hover:scale-105 shrink-0"
    aria-hidden="true"
  >
    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
    <path d="m3.3 7 8.7 5 8.7-5" />
    <path d="M12 22V12" />
    <path d="M3 3 21 21" stroke="var(--surface)" strokeWidth={4.2} />
    <path d="M3 3 21 21" />
  </svg>
);

export const Capture3DToggle = ({ onToggle }: Capture3DToggleProps) => {
  const { is3DCaptureEnabled, toggle3DCapture } = useCapture3DPreference();

  const handleClick = () => {
    const nextEnabled = toggle3DCapture();
    onToggle?.(nextEnabled);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={is3DCaptureEnabled}
      title={is3DCaptureEnabled ? 'Disable 3D Capture Animation' : 'Enable 3D Capture Animation'}
      aria-label={is3DCaptureEnabled ? 'Disable 3D Capture Animation' : 'Enable 3D Capture Animation'}
      className="relative flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl transition-all duration-200 border bg-[var(--surface)] border-[var(--border)] hover:border-[#d4ff00] shadow-sm cursor-pointer select-none"
    >
     
      <span
        className={`text-xs font-extrabold leading-4 tracking-tight ${
          is3DCaptureEnabled ? 'text-[var(--lime-text)]' : 'text-[var(--text-muted)]'
        }`}
      >
        3D
      </span>
       {is3DCaptureEnabled ? (
        <Box className="w-4 h-4 text-[var(--lime-text)] transition-transform hover:scale-105 shrink-0" />
      ) : (
        <CubeOffIcon />
      )}
    </button>
  );
};
