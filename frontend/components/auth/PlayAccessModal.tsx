'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Flame,
  History,
  LineChart,
  Loader2,
  ShieldCheck,
  Swords,
  User,
  X,
} from 'lucide-react';
import { GoogleMark } from '@/components/ui/GoogleMark';
import { useTheme } from '@/context/ThemeContext';

interface PlayAccessModalProps {
  mode: 'home' | 'invite';
  actionLabel?: string;
  roomId?: string;
  initialHandle?: string;
  authError?: string | null;
  onClearAuthError?: () => void;
  onChooseGoogle: () => Promise<void> | void;
  onChooseGuest: (guestHandle: string) => Promise<boolean> | boolean;
  onDismiss: () => void;
}

const getInitialGuestInput = (initialHandle?: string) => {
  const trimmed = (initialHandle ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'player' || /^Player_\d{3}$/.test(trimmed)) {
    return '';
  }
  return trimmed.slice(0, 24);
};

export function PlayAccessModal({
  mode,
  actionLabel,
  roomId,
  initialHandle,
  authError,
  onClearAuthError,
  onChooseGoogle,
  onChooseGuest,
  onDismiss,
}: PlayAccessModalProps) {
  const { theme } = useTheme();
  const [guestHandle, setGuestHandle] = useState(() => getInitialGuestInput(initialHandle));
  const [submittingMode, setSubmittingMode] = useState<'google' | 'guest' | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && submittingMode === null) {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss, submittingMode]);

  // Lock background page scroll without mutating html/body overflow (preserves sticky header)
  useEffect(() => {
    const isInsideModal = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('[data-play-modal="true"]'));

    const onWheel = (e: WheelEvent) => {
      if (!isInsideModal(e.target)) {
        e.preventDefault();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const target = e.target;
      if (isInsideModal(target)) {
        const modal = (target as Element).closest('[data-play-modal="true"]') as HTMLElement | null;
        if (modal && modal.scrollHeight > modal.clientHeight) {
          return;
        }
      }
      e.preventDefault();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const handleGoogleClick = async () => {
    if (submittingMode) return;
    setLocalError(null);
    onClearAuthError?.();
    setSubmittingMode('google');
    try {
      await onChooseGoogle();
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingMode) return;
    setLocalError(null);

    const normalized = guestHandle.replace(/\s+/g, ' ').trim();
    if (normalized.length === 1) {
      setLocalError('Enter at least 2 characters, or leave blank for a guest name.');
      return;
    }

    setSubmittingMode('guest');
    try {
      const ok = await onChooseGuest(normalized);
      if (!ok) {
        setLocalError('Could not initialize guest session — check connection and try again.');
      }
    } finally {
      setSubmittingMode(null);
    }
  };

  const badgeLabel =
    mode === 'invite' && roomId
      ? `Room Invite · #${roomId}`
      : actionLabel || 'Choose Player Mode';

  const heading =
    mode === 'invite' ? 'Join Match as Player or Guest' : 'Sign in or Play as Guest';

  const displayedError = localError || authError;

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center p-3.5 sm:p-5 backdrop-blur-sm ${
        theme === 'dark' ? 'bg-black/75' : 'bg-zinc-950/45'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget && mode === 'home' && submittingMode === null) {
          onDismiss();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="play-access-title"
        data-play-modal="true"
        className="relative w-full max-w-[26.5rem] max-h-[92dvh] overflow-y-auto rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 text-[var(--text)]"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Top Row: Context Badge + Close */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[var(--lime-text)]">
            {mode === 'invite' ? (
              <Swords className="w-3 h-3 shrink-0" />
            ) : (
              <ShieldCheck className="w-3 h-3 shrink-0" />
            )}
            <span className="truncate max-w-[14rem]">{badgeLabel}</span>
          </span>

          <button
            type="button"
            onClick={onDismiss}
            disabled={submittingMode !== null}
            aria-label={mode === 'invite' ? 'Back to Home' : 'Close'}
            title={mode === 'invite' ? 'Back to Home' : 'Close'}
            className="p-1.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Heading & Honest Subtitle */}
        <h2
          id="play-access-title"
          className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)] leading-snug"
        >
          {heading}
        </h2>
        <p className="mt-1 text-xs font-medium text-[var(--text-muted)] leading-relaxed">
          Use your Google account to save progress across devices, or jump in immediately as a temporary guest.
        </p>

        {/* Option 1: Google Account (Persistent Stats, History & Resume) */}
        <div className="mt-4 rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-3">
          <button
            type="button"
            onClick={() => void handleGoogleClick()}
            disabled={submittingMode !== null}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs sm:text-sm font-extrabold text-[var(--text)] shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {submittingMode === 'google' ? (
              <Loader2 className="w-4 h-4 animate-spin text-[var(--lime-text)]" />
            ) : (
              <GoogleMark className="w-4 h-4 shrink-0" />
            )}
            <span>
              {submittingMode === 'google' ? 'Redirecting to Google...' : 'Continue with Google'}
            </span>
          </button>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold text-[var(--text-muted)]">
            <div className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
              <Flame className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate">Streaks</span>
            </div>
            <div className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
              <History className="w-3 h-3 text-[var(--lime-text)] shrink-0" />
              <span className="truncate">History</span>
            </div>
            <div className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
              <LineChart className="w-3 h-3 text-emerald-500 shrink-0" />
              <span className="truncate">Analysis</span>
            </div>
          </div>
        </div>

        {/* Clean Divider */}
        <div className="my-3.5 flex items-center gap-2.5">
          <div className="h-px flex-1 bg-[var(--border)]" />
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Or Play Instantly
          </span>
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>

        {/* Option 2: Play as Guest */}
        <form onSubmit={(e) => void handleGuestSubmit(e)} className="space-y-2.5">
          <div className="relative flex items-center">
            <User className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={guestHandle}
              onChange={(e) => {
                setGuestHandle(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="Guest name (optional)"
              maxLength={24}
              disabled={submittingMode !== null}
              className="w-full pl-9 pr-3 py-2.5 text-xs font-semibold rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:border-[#d4ff00] focus:outline-none text-[var(--text)] placeholder-[var(--text-muted)] disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={submittingMode !== null}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-md shadow-[#d4ff00]/15 transition-all cursor-pointer disabled:opacity-60"
          >
            {submittingMode === 'guest' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Entering Match...</span>
              </>
            ) : (
              <>
                <span>Continue as Guest</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </>
            )}
          </button>

          <p className="text-center text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)]">
            1-click match · Temporary session (history &amp; streaks won&apos;t save)
          </p>
        </form>

        <p className="mt-3 text-center text-[10px] text-[var(--text-muted)] leading-relaxed">
          By continuing, you agree to our{' '}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[var(--text)] font-semibold"
          >
            Terms &amp; Conditions
          </Link>{' '}
          and{' '}
          <Link
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[var(--text)] font-semibold"
          >
            Privacy Policy
          </Link>
          .
        </p>

        {displayedError && (
          <div className="mt-3 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-[11px] font-bold flex items-start justify-between gap-2">
            <span className="leading-snug">{displayedError}</span>
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onClearAuthError?.();
              }}
              aria-label="Dismiss error"
              className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {mode === 'invite' && (
          <div className="mt-3 pt-2.5 border-t border-[var(--border)] flex justify-center">
            <button
              type="button"
              onClick={onDismiss}
              disabled={submittingMode !== null}
              className="text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50"
            >
              Back to Home
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
