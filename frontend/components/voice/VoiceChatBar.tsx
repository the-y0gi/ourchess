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
    <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/90 border border-slate-800 rounded-2xl w-full">
      {/* Hidden audio element that plays peer audio stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="flex items-center gap-2">
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            isPeerConnected ? 'bg-emerald-400 shadow-md shadow-emerald-400/50 animate-pulse' : 'bg-slate-600'
          }`}
        />
        <span className="text-xs font-semibold text-slate-300">
          {isPeerConnected ? 'WebRTC Voice: Connected' : 'WebRTC Voice: Idle'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {!hasMicPermission ? (
          <button
            onClick={onStartVoice}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 hover:scale-105"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Enable Voice
          </button>
        ) : (
          <button
            onClick={onToggleMute}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              isMuted
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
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
