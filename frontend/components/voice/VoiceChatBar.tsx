'use client';

import { Mic, MicOff, PhoneCall, Volume2 } from 'lucide-react';

interface VoiceChatBarProps {
  isMuted: boolean;
  isPeerConnected: boolean;
  hasMicPermission: boolean;
  remoteAudioActive: boolean;
  voiceError?: string | null;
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
  voiceError = null,
  remoteAudioRef,
  onStartVoice,
  onToggleMute,
  isSpectator = false,
}: VoiceChatBarProps) => {
  if (isSpectator) return null;

  const statusLabel = voiceError
    ? voiceError
    : isPeerConnected && hasMicPermission
    ? 'Voice: Live'
    : isPeerConnected || remoteAudioActive
    ? 'Voice: Listening'
    : 'Voice: Standby';

  return (
    <div
      className="flex items-center justify-between gap-2 p-1 sm:px-3 sm:py-2 min-[900px]:px-0.5 min-[900px]:py-0.5 bg-[var(--surface)] border border-[var(--border)] min-[900px]:border-0 min-[900px]:bg-transparent shadow-xs min-[900px]:shadow-none rounded-xl sm:rounded-2xl min-[900px]:rounded-none w-full transition-colors"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Status text shown cleanly on tablet/laptop; compact inline on phones */}
      <div className="hidden sm:flex items-center gap-2 min-w-0">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
            voiceError
              ? 'bg-rose-500'
              : isPeerConnected || remoteAudioActive
              ? 'bg-[var(--dot-live)] animate-pulse shadow-[0_0_8px_var(--dot-live)]'
              : 'bg-[var(--text-muted)] opacity-40'
          }`}
        />
        <span
          title={voiceError || undefined}
          className={`text-xs font-bold tracking-tight truncate ${
            voiceError ? 'text-rose-500' : 'text-[var(--text)]'
          }`}
        >
          {statusLabel}
        </span>
        {remoteAudioActive && (
          <Volume2
            aria-label="Opponent audio active"
            className="w-3.5 h-3.5 text-[var(--lime-text)] animate-pulse shrink-0"
          />
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-center">
        {!hasMicPermission ? (
          <button
            type="button"
            onClick={onStartVoice}
            title={voiceError || 'Enable microphone voice chat'}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg sm:rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] text-[11px] sm:text-xs font-extrabold transition-transform hover:scale-[1.02] active:scale-95 shadow-sm cursor-pointer whitespace-nowrap w-full sm:w-auto"
          >
            <PhoneCall className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            <span>
              <span className="sm:hidden">Voice</span>
              <span className="hidden sm:inline">Enable Voice</span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleMute}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto ${
              isMuted
                ? 'bg-rose-500/15 text-rose-500 border-rose-500/40 hover:bg-rose-500/25'
                : 'bg-[var(--lime-dim)] text-[var(--lime-text)] border-[var(--lime-btn-border)]/50 hover:opacity-90'
            }`}
          >
            {isMuted ? (
              <MicOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Mic className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
