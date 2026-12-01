'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Smile } from 'lucide-react';
import { EmotePicker } from './EmotePicker';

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
    <div
      className="flex flex-col h-full bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden transition-colors"
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between bg-[var(--surface)]">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
          Match Chat & Emotes
        </span>
        <span className="w-2 h-2 rounded-full bg-[var(--dot-live)]" />
      </div>

      {/* Messages Scroll Area */}
      <div ref={scrollRef} className="flex-1 p-3 overflow-y-auto space-y-2.5 text-xs min-h-[140px]">
        {messages.length === 0 ? (
          <p className="text-[var(--text-muted)] italic text-center py-6">
            Say hi or send an emote to your opponent!
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="flex flex-col">
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold text-[var(--lime-text)] shrink-0">{m.sender}:</span>
                <span className="text-[var(--text)] break-words min-w-0">{m.text}</span>
              </div>
              <span className="text-[10px] text-[var(--text-muted)] self-end">{m.timestamp}</span>
            </div>
          ))
        )}
      </div>

      {/* Emotes Drawer */}
      {showEmotes && (
        <div className="p-2 border-t border-[var(--border)] bg-[var(--bg)]">
          <EmotePicker
            onSelectEmote={(id) => {
              onSendEmote(id);
              setShowEmotes(false);
            }}
          />
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-2 border-t border-[var(--border)] flex items-center gap-1.5 bg-[var(--bg)]"
      >
        <button
          type="button"
          onClick={() => setShowEmotes(!showEmotes)}
          aria-label="Toggle emotes"
          className={`p-2 rounded-xl transition-colors cursor-pointer ${
            showEmotes
              ? 'bg-[var(--lime-dim)] text-[var(--lime-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--lime-text)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <Smile className="w-4 h-4" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type message..."
          className="flex-1 min-w-0 bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--lime-btn-border)] transition-colors"
        />

        <button
          type="submit"
          aria-label="Send message"
          className="p-2 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
