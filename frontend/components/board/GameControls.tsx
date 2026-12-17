'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Flag, Handshake, Menu, PauseCircle, RotateCcw, X } from 'lucide-react';

interface GameControlsProps {
  onResign: () => void;
  onOfferDraw: () => void;
  onOfferPause?: () => void;
  canPause?: boolean;
  pauseOfferSent?: boolean;
  onRematch?: () => void;
  rematchState?: 'idle' | 'sent' | 'received';
  isGameOver: boolean;
  isSpectator?: boolean;
}

export const GameControls = ({
  onResign,
  onOfferDraw,
  onOfferPause,
  canPause = false,
  pauseOfferSent = false,
  onRematch,
  rematchState = 'idle',
  isGameOver,
  isSpectator = false,
}: GameControlsProps) => {
  const [confirmingResign, setConfirmingResign] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
        setConfirmingResign(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setConfirmingResign(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  if (isSpectator) return null;

  return (
    <>
      {/* Mobile (< 900px): Compact Options Menu Button (Draw / Resign inside popover) or Rematch */}
      <div ref={menuContainerRef} className="relative min-[900px]:hidden flex items-center shrink-0">
        {!isGameOver ? (
          <>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((open) => !open);
                setConfirmingResign(false);
              }}
              title="Match options (Draw / Resign)"
              aria-label="Open match options menu"
              aria-expanded={mobileMenuOpen}
              className={`h-10 w-10 sm:w-auto sm:px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0 ${
                mobileMenuOpen
                  ? 'bg-[#d4ff00] text-zinc-950 border-[var(--lime-btn-border)]'
                  : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text)] border-[var(--border)]'
              }`}
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Options</span>
            </button>

            {mobileMenuOpen && (
              <div
                role="menu"
                className="absolute bottom-full right-0 mb-2 w-48 p-1.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl z-40 flex flex-col gap-1"
                style={{ boxShadow: 'var(--card-shadow)' }}
              >
                {canPause && onOfferPause && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={pauseOfferSent}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setConfirmingResign(false);
                        onOfferPause();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold text-[var(--text)] hover:bg-[var(--lime-dim)] hover:text-[var(--lime-text)] disabled:opacity-50 transition-colors cursor-pointer text-left"
                    >
                      <PauseCircle className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
                      <span>{pauseOfferSent ? 'Pause Sent...' : 'Pause & Save Match'}</span>
                    </button>
                    <div className="h-px bg-[var(--border)] mx-1" />
                  </>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setConfirmingResign(false);
                    onOfferDraw();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold text-[var(--text)] hover:bg-[var(--lime-dim)] hover:text-[var(--lime-text)] transition-colors cursor-pointer text-left"
                >
                  <Handshake className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
                  <span>Offer Draw</span>
                </button>

                <div className="h-px bg-[var(--border)] mx-1" />

                {!confirmingResign ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setConfirmingResign(true)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer text-left"
                  >
                    <Flag className="w-4 h-4 shrink-0" />
                    <span>Resign Match</span>
                  </button>
                ) : (
                  <div className="px-2 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col gap-2">
                    <span className="text-[11px] font-extrabold text-rose-500 text-center">
                      Confirm Resign?
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingResign(false);
                          setMobileMenuOpen(false);
                          onResign();
                        }}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingResign(false)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--border)] text-[11px] font-bold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        No
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={onRematch}
            disabled={rematchState === 'sent'}
            title={
              rematchState === 'received'
                ? 'Accept Rematch'
                : rematchState === 'sent'
                  ? 'Rematch Sent'
                  : 'Request Rematch'
            }
            className={`h-10 px-2.5 sm:px-3.5 rounded-xl border text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              rematchState === 'sent'
                ? 'bg-[var(--surface-hover)] text-[var(--text-muted)] border-[var(--border)] cursor-default'
                : 'bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border-[var(--lime-btn-border)] shadow-xs active:scale-95 cursor-pointer'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            <span className="hidden min-[400px]:inline">
              {rematchState === 'received'
                ? 'Accept'
                : rematchState === 'sent'
                  ? 'Sent...'
                  : 'Rematch'}
            </span>
          </button>
        )}
      </div>

      {/* Desktop (900px+): Full Inline Resign / Offer Draw / Rematch Deck */}
      <div className="hidden min-[900px]:flex items-center justify-center gap-2 w-full flex-1">
        {!isGameOver ? (
          confirmingResign ? (
            <div className="flex items-center justify-center gap-2 w-full">
              <span className="text-xs font-bold text-[var(--text-muted)] truncate">
                Resign?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmingResign(false);
                  onResign();
                }}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmingResign(false)}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                No
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmingResign(true)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-rose-500/15 text-[var(--text)] hover:text-rose-500 border border-[var(--border)] hover:border-rose-500/50 transition-all cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Resign</span>
              </button>

              {canPause && onOfferPause && (
                <button
                  type="button"
                  disabled={pauseOfferSent}
                  onClick={onOfferPause}
                  title="Propose mutual pause to finish this match later"
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] text-[var(--text)] hover:text-[var(--lime-text)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] disabled:opacity-55 transition-all cursor-pointer whitespace-nowrap"
                >
                  <PauseCircle className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                  <span>{pauseOfferSent ? 'Sent...' : 'Pause'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOfferDraw}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] text-[var(--text)] hover:text-[var(--lime-text)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Handshake className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                <span>Draw</span>
              </button>
            </>
          )
        ) : (
          <button
            type="button"
            onClick={onRematch}
            disabled={rematchState === 'sent'}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl border shadow-sm transition-transform whitespace-nowrap ${
              rematchState === 'sent'
                ? 'bg-[var(--surface-hover)] text-[var(--text-muted)] border-[var(--border)] cursor-default'
                : 'bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border-[var(--lime-btn-border)] hover:scale-[1.02] active:scale-95 cursor-pointer'
            }`}
          >
            <RotateCcw className="w-4 h-4 stroke-[2.5]" />
            {rematchState === 'received'
              ? 'Accept Rematch'
              : rematchState === 'sent'
                ? 'Rematch Sent...'
                : 'Rematch'}
          </button>
        )}
      </div>
    </>
  );
};
