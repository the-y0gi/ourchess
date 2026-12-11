'use client';

import { useState, useEffect, useRef } from 'react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { OurChessLogo } from '@/components/ui/OurChessLogo';
import { useAuth } from '@/context/AuthContext';
import { Check, ChevronDown, Flame, LogOut, Pencil, Trophy, User, X } from 'lucide-react';

interface NavbarProps {
  isConnected: boolean;
  username: string;
  onUsernameChange: (name: string) => void;
}

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const Navbar = ({ isConnected, username, onUsernameChange }: NavbarProps) => {
  const {
    user,
    isAuthenticated,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
    updateHandle,
  } = useAuth();

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [draftHandle, setDraftHandle] = useState('');
  const [handleFeedback, setHandleFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [savingHandle, setSavingHandle] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown);
    return () => document.removeEventListener('pointerdown', onDocPointerDown);
  }, [menuOpen]);

  const handleToggleMenu = () => {
    setMenuOpen((prev) => {
      const next = !prev;
      if (next && user?.username) {
        setDraftHandle(user.username);
        setHandleFeedback(null);
      }
      return next;
    });
  };

  const handleSaveCustomHandle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingHandle) return;
    setSavingHandle(true);
    setHandleFeedback(null);
    const result = await updateHandle(draftHandle);
    setSavingHandle(false);
    if (result.ok) {
      setHandleFeedback({ type: 'ok', text: 'Handle updated' });
      setTimeout(() => setHandleFeedback(null), 2200);
    } else {
      setHandleFeedback({
        type: 'err',
        text: result.error || 'Could not update handle',
      });
    }
  };

  const displayName = user?.username || username || 'Player';
  const showAvatarImg = Boolean(isAuthenticated && user?.avatar && !avatarBroken);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? 'border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl py-2.5 sm:py-3 shadow-lg shadow-black/5'
          : 'border-b border-transparent bg-transparent py-2.5 sm:py-3.5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Lockup */}
        <a href="#" aria-label="Our Chess home">
          <OurChessLogo />
        </a>

        {/* Navigation Links (Desktop) */}
        <nav className="hidden md:flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--surface)]/95 border border-[var(--border)] backdrop-blur-md shadow-sm">
          <a
            href="#play"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Play
          </a>
          <a
            href="#showcase"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Experience
          </a>
          <a
            href="#features"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Features
          </a>
          <a
            href="#pieces"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Pieces
          </a>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 relative">
          {/* Server Live Status Pill */}
          <div className="hidden lg:flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-sm">
            <span
              className={`w-2 h-2 rounded-full ${isConnected ? 'animate-pulse' : 'bg-rose-500'}`}
              style={isConnected ? { backgroundColor: 'var(--dot-live)' } : undefined}
            />
            <span className="text-[var(--text-muted)] text-[11px]">
              {isConnected ? 'Arena Open' : 'Connecting...'}
            </span>
          </div>

          {isAuthenticated && user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={handleToggleMenu}
                className="flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-2.5 py-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors shadow-sm cursor-pointer"
                aria-expanded={menuOpen}
                aria-label="Open player account menu"
              >
                {showAvatarImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    className="w-6 h-6 rounded-lg object-cover border border-[var(--border)] shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-lg bg-[#d4ff00] text-zinc-950 font-black text-[11px] flex items-center justify-center shrink-0">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="text-xs font-bold text-[var(--text)] max-w-[96px] sm:max-w-[130px] truncate">
                  {displayName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 mt-2 w-72 rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-3.5 shadow-2xl z-50"
                  style={{ boxShadow: 'var(--card-shadow)' }}
                >
                  <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--border)]">
                    {showAvatarImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatar}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarBroken(true)}
                        className="w-10 h-10 rounded-xl object-cover border border-[var(--border)] shrink-0"
                      />
                    ) : (
                      <span className="w-10 h-10 rounded-xl bg-[#d4ff00] text-zinc-950 font-black text-sm flex items-center justify-center shrink-0">
                        {displayName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-[var(--text)] truncate">
                        {user.displayName || displayName}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {user.email || 'Google Account'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 shrink-0">
                      {user.eloRating}
                    </span>
                  </div>

                  {/* Account Stats Snapshot */}
                  <div className="grid grid-cols-2 gap-1.5 my-3">
                    <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-2.5 py-2 flex items-center gap-2">
                      <Trophy className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[9px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                          Record
                        </p>
                        <p className="text-[11px] font-extrabold text-[var(--text)]">
                          {user.stats?.wins ?? 0}W · {user.stats?.draws ?? 0}D ·{' '}
                          {user.stats?.losses ?? 0}L
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-2.5 py-2 flex items-center gap-2">
                      <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[9px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                          Best Streak
                        </p>
                        <p className="text-[11px] font-extrabold text-[var(--text)]">
                          {Math.max(
                            user.streak?.bestWin ?? 0,
                            user.streak?.bestPuzzle ?? 0
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Custom Chess Handle Editor */}
                  <form onSubmit={handleSaveCustomHandle} className="space-y-1.5 pb-3 border-b border-[var(--border)]">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                      <Pencil className="w-3 h-3" /> Chess Handle
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={draftHandle}
                        onChange={(e) => setDraftHandle(e.target.value)}
                        maxLength={24}
                        placeholder="Your handle"
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:border-[#d4ff00] focus:outline-none text-[var(--text)]"
                      />
                      <button
                        type="submit"
                        disabled={savingHandle}
                        className="px-2.5 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] text-[11px] font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {savingHandle ? '...' : 'Save'}
                      </button>
                    </div>
                    {handleFeedback && (
                      <p
                        className={`text-[10px] font-bold flex items-center gap-1 ${
                          handleFeedback.type === 'ok'
                            ? 'text-emerald-500'
                            : 'text-rose-500'
                        }`}
                      >
                        {handleFeedback.type === 'ok' && <Check className="w-3 h-3" />}
                        {handleFeedback.text}
                      </p>
                    )}
                  </form>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOutUser();
                    }}
                    className="mt-2.5 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-rose-500/15 hover:text-rose-500 border border-[var(--border)] text-xs font-bold text-[var(--text-muted)] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {/* Guest Handle Input */}
              <div className="relative flex items-center">
                <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--text-muted)] absolute left-2.5 sm:left-3 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => onUsernameChange(e.target.value)}
                  placeholder="Handle"
                  maxLength={18}
                  className="w-20 sm:w-32 pl-7 sm:pl-8 pr-2 sm:pr-2.5 py-1.5 text-[11px] sm:text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] rounded-xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)] shadow-sm transition-colors"
                />
              </div>

              {/* Continue with Google CTA */}
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] sm:text-xs font-extrabold text-[var(--text)] shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                title="Sign in with Google to save streaks, game history & resume matches"
              >
                <GoogleMark />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            </div>
          )}

          <SoundToggle />
          <ThemeToggle />

          {authError && (
            <div className="absolute right-0 top-full mt-2 max-w-xs px-3 py-2 rounded-xl bg-[var(--surface)] border border-rose-500/50 text-rose-500 text-[11px] font-bold shadow-lg flex items-start gap-2 z-50">
              <span className="flex-1 leading-snug">{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss auth notice"
                className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
