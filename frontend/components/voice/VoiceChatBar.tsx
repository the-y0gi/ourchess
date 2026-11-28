'use client';

import { Mic, MicOff, PhoneCall } from 'lucide-react';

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
    <div className="flex items-center justify-between px-4 py-3 bg-surface border border-border rounded-2xl w-full">
      {/* Hidden audio element that plays peer audio stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="flex items-center gap-2.5">
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            isPeerConnected ? 'bg-[#d4ff00] shadow-md shadow-[#d4ff00]/60 animate-pulse' : 'bg-text-muted opacity-40'
          }`}
        />
        <span className="text-xs font-bold tracking-tight">
          {isPeerConnected ? 'WebRTC Voice: Live Talk' : 'WebRTC Voice: Standby'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {!hasMicPermission ? (
          <button
            onClick={onStartVoice}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] text-slate-950 text-xs font-extrabold transition-all shadow-md shadow-[#d4ff00]/20 hover:scale-105 active:scale-95"
          >
            <PhoneCall className="w-3.5 h-3.5 stroke-[2.5]" />
            Enable Voice
          </button>
        ) : (
          <button
            onClick={onToggleMute}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              isMuted
                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/40 hover:bg-rose-500/25'
                : 'bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/50 hover:bg-[#d4ff00]/25'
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
