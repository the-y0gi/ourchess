'use client';

import { Mic, MicOff, PhoneCall, RotateCw, Volume2 } from 'lucide-react';
import { VoiceWave } from './VoiceWave';

interface VoiceChatBarProps {
  isMuted: boolean;
  isPeerConnected: boolean;
  hasMicPermission: boolean;
  remoteAudioActive: boolean;
  isAudioBlocked?: boolean;
  isVoiceFailed?: boolean;
  isLocalSpeaking?: boolean;
  localVoiceLevel?: number;
  isRemoteSpeaking?: boolean;
  remoteVoiceLevel?: number;
  voiceError?: string | null;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  onStartVoice: () => void;
  onRetryVoice?: () => void;
  onResumeAudio?: () => void;
  onToggleMute: () => void;
  isSpectator?: boolean;
}

export const VoiceChatBar = ({
  isMuted,
  isPeerConnected,
  hasMicPermission,
  remoteAudioActive,
  isAudioBlocked = false,
  isVoiceFailed = false,
  isLocalSpeaking = false,
  localVoiceLevel = 0,
  isRemoteSpeaking = false,
  remoteVoiceLevel = 0,
  voiceError = null,
  remoteAudioRef,
  onStartVoice,
  onRetryVoice,
  onResumeAudio,
  onToggleMute,
  isSpectator = false,
}: VoiceChatBarProps) => {
  if (isSpectator) return null;

  const isLocalVoiceOn = hasMicPermission && !isMuted;
  const anySpeaking = (isLocalVoiceOn && isLocalSpeaking) || isRemoteSpeaking;
  const peakLevel = Math.max(isLocalVoiceOn ? localVoiceLevel : 0, remoteVoiceLevel);

  const statusLabel = voiceError
    ? voiceError
    : isAudioBlocked
    ? 'Tap to Hear'
    : isPeerConnected && hasMicPermission
    ? anySpeaking
      ? 'Voice: Speaking'
      : 'Voice: Live'
    : isPeerConnected || remoteAudioActive
    ? isRemoteSpeaking
      ? 'Voice: Speaking'
      : 'Voice: Listening'
    : hasMicPermission
    ? 'Voice: Connecting...'
    : 'Voice: Standby';

  const showRetryAction = Boolean(isVoiceFailed || (voiceError && hasMicPermission));

  return (
    <div
      className="flex items-center justify-between gap-2 min-[900px]:px-0.5 min-[900px]:py-0.5 bg-transparent w-full transition-colors"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Status text shown cleanly inside 900px+ Desktop Sidebar; compact button on phones & tablets */}
      <div className="hidden min-[900px]:flex items-center gap-2 min-w-0">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
            voiceError
              ? 'bg-rose-500'
              : isAudioBlocked
              ? 'bg-amber-400 animate-pulse'
              : isPeerConnected || remoteAudioActive
              ? 'bg-[var(--dot-live)] animate-pulse shadow-[0_0_8px_var(--dot-live)]'
              : hasMicPermission
              ? 'bg-amber-400 animate-pulse'
              : 'bg-[var(--text-muted)] opacity-40'
          }`}
        />
        <span
          title={voiceError || undefined}
          className={`text-xs font-bold tracking-tight truncate ${
            voiceError
              ? 'text-rose-500'
              : isAudioBlocked
              ? 'text-amber-500'
              : 'text-[var(--text)]'
          }`}
        >
          {statusLabel}
        </span>
        {anySpeaking && (
          <VoiceWave active speaking level={peakLevel} size="sm" />
        )}
        {remoteAudioActive && !isRemoteSpeaking && !isAudioBlocked && (
          <Volume2
            aria-label="Opponent audio connected"
            className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0"
          />
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0 w-full min-[900px]:w-auto justify-center">
        {isAudioBlocked && onResumeAudio && (
          <button
            type="button"
            onClick={onResumeAudio}
            title="Tap to unlock opponent voice playback"
            className="h-10 min-[900px]:h-auto flex items-center justify-center gap-1 px-2.5 min-[900px]:py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 border border-amber-500 text-xs font-extrabold transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>Hear</span>
          </button>
        )}

        {showRetryAction ? (
          <button
            type="button"
            onClick={onRetryVoice || onStartVoice}
            title={voiceError || 'Retry voice connection'}
            className="h-10 min-[900px]:h-auto flex items-center justify-center gap-1.5 px-3 min-[900px]:py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/40 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap w-full min-[900px]:w-auto"
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span>Retry</span>
          </button>
        ) : !hasMicPermission ? (
          <button
            type="button"
            onClick={onStartVoice}
            title={voiceError || 'Enable microphone voice chat'}
            className={`h-10 min-[900px]:h-auto flex items-center justify-center gap-1.5 px-3 min-[900px]:py-1.5 rounded-xl border text-xs font-extrabold transition-transform hover:scale-[1.02] active:scale-95 shadow-sm cursor-pointer whitespace-nowrap w-full min-[900px]:w-auto ${
              voiceError
                ? 'bg-rose-500/15 text-rose-500 border-rose-500/40'
                : 'bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border-[var(--lime-btn-border)]'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            <span>
              <span className="min-[900px]:hidden">{voiceError ? 'Retry' : 'Voice'}</span>
              <span className="hidden min-[900px]:inline">
                {voiceError ? 'Retry Voice' : 'Enable Voice'}
              </span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleMute}
            className={`h-10 min-[900px]:h-auto flex items-center justify-center gap-1.5 px-3 min-[900px]:py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap w-full min-[900px]:w-auto ${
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
