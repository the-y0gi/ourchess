'use client';

import { Mic, MicOff, PhoneCall, Volume2 } from 'lucide-react';

interface VoiceChatBarProps {
  isMuted: boolean;
  isPeerConnected: boolean;
  hasMicPermission: boolean;
  remoteAudioActive: boolean;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  onStartVoice: () => void;
  onToggleMute: () => void;
  isSpectator?: boolean;
}

export const VoiceChatBar = ({
  isMuted,
  isPeerConnected,
  hasMicPermission,
  remoteAudioActive,
  remoteAudioRef,
  onStartVoice,
  onToggleMute,
  isSpectator = false,
}: VoiceChatBarProps) => {
  if (isSpectator) return null;

  return (
    <div
      className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl w-full transition-colors"
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
            isPeerConnected
              ? 'bg-[var(--dot-live)] animate-pulse shadow-[0_0_8px_var(--dot-live)]'
              : 'bg-[var(--text-muted)] opacity-40'
          }`}
        />
        <span className="text-xs font-bold tracking-tight text-[var(--text)] truncate">
          <span className="hidden sm:inline">WebRTC </span>
          {isPeerConnected ? 'Voice: Live' : 'Voice: Standby'}
        </span>
        {remoteAudioActive && (
          <Volume2
            aria-label="Opponent audio active"
            className="w-3.5 h-3.5 text-[var(--lime-text)] animate-pulse shrink-0"
          />
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!hasMicPermission ? (
          <button
            type="button"
            onClick={onStartVoice}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] text-xs font-extrabold transition-transform hover:scale-[1.02] active:scale-95 shadow-sm cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5 stroke-[2.5]" />
            Enable Voice
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleMute}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isMuted
                ? 'bg-rose-500/15 text-rose-500 border-rose-500/40 hover:bg-rose-500/25'
                : 'bg-[var(--lime-dim)] text-[var(--lime-text)] border-[var(--lime-btn-border)]/50 hover:opacity-90'
            }`}
          >
            {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {isMuted ? 'Unmute' : 'Mute'}
          </button>
        )}
      </div>
    </div>
  );
};
