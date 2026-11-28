'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Smile } from 'lucide-react';
import { EmotePicker, CHESS_EMOTES } from './EmotePicker';

export interface ChatMessage {
  id: string;
  text: string;
  sender: string;
  timestamp: string;
}

interface ChatBoxProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onSendEmote: (emoteId: string) => void;
}

export const ChatBox = ({ messages, onSendMessage, onSendEmote }: ChatBoxProps) => {
  const [inputText, setInputText] = useState('');
  const [showEmotes, setShowEmotes] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Match Chat & Emotes</span>
      </div>

      {/* Messages Scroll Area */}
      <div ref={scrollRef} className="flex-1 p-3 overflow-y-auto space-y-2.5 text-xs">
        {messages.length === 0 ? (
          <p className="text-slate-500 italic text-center py-6">Say hi or send an emote to your opponent!</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="flex flex-col">
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold text-amber-400">{m.sender}:</span>
                <span className="text-slate-200 break-words">{m.text}</span>
              </div>
              <span className="text-[10px] text-slate-500 self-end">{m.timestamp}</span>
            </div>
          ))
        )}
      </div>

      {/* Emotes Overlay */}
      {showEmotes && (
        <div className="p-2 border-t border-slate-800 bg-slate-950/80">
          <EmotePicker
            onSelectEmote={(id) => {
              onSendEmote(id);
              setShowEmotes(false);
            }}
          />
        </div>
      )}

      {/* Input Bar */}
      <form onSubmit={handleSubmit} className="p-2 border-t border-slate-800 flex items-center gap-1.5 bg-slate-950/40">
        <button
          type="button"
          onClick={() => setShowEmotes(!showEmotes)}
          className="p-2 rounded-xl text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition-colors"
        >
          <Smile className="w-4 h-4" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type message..."
          className="flex-1 bg-slate-800/80 border border-slate-700/60 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500"
        />

        <button
          type="submit"
          className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
