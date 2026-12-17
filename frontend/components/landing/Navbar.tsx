'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { OurChessLogo } from '@/components/ui/OurChessLogo';
import { GoogleMark } from '@/components/ui/GoogleMark';
import { NeoKnight } from '@/components/board/NeoChessPieces';
import { useAuth } from '@/context/AuthContext';
import { useFriends } from '@/context/FriendsContext';
import { useTheme } from '@/context/ThemeContext';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  RATING_CATEGORIES,
  RATING_CATEGORY_META,
  normalizeCategoryRatings,
} from '@/lib/constants/ratings';
import {
  ArrowRight,
  Box,
  Check,
  Flame,
  History,
  Layers,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Sun,
  Swords,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';

interface NavbarProps {
  isConnected: boolean;
  username: string;
  onUsernameChange: (name: string) => void;
}

const DESKTOP_LINKS = [
  { href: '#play', label: 'Play' },
  { href: '#showcase', label: 'Experience' },
  { href: '#features', label: 'Features' },
  { href: '#pieces', label: 'Pieces' },
];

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
  const { theme, toggleTheme } = useTheme();
  const { canUseFriends, friends, pendingCount } = useFriends();
  const { isMuted: isSoundMuted, toggleMute: toggleSoundMute } = useSoundEffects();

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [draftHandle, setDraftHandle] = useState('');
  const [handleFeedback, setHandleFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [savingHandle, setSavingHandle] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen && !mobileNavOpen) return;
    const onDocPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, mobileNavOpen]);

  // Lock background page scroll cleanly via event interception (never mutating html/body overflow,
  // which would break `position: sticky` on the navbar when the user is scrolled down)
  useEffect(() => {
    if (!mobileNavOpen && !menuOpen) return;

    const isInsideModal = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('[data-nav-modal="true"]'));

    const onWheel = (e: WheelEvent) => {
      if (!isInsideModal(e.target)) {
        e.preventDefault();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const target = e.target;
      if (isInsideModal(target)) {
        const modal = (target as Element).closest('[data-nav-modal="true"]') as HTMLElement | null;
        if (modal && modal.scrollHeight > modal.clientHeight) {
          return;
        }
      }
      e.preventDefault();
    };

    const onKeyScroll = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === ' '
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKeyScroll);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyScroll);
    };
  }, [mobileNavOpen, menuOpen]);

  const handleToggleAccountMenu = () => {
    setMobileNavOpen(false);
    setMenuOpen((prev) => {
      const next = !prev;
      if (next && user?.username) {
        setDraftHandle(user.username);
        setHandleFeedback(null);
      }
      return next;
    });
  };

  const handleToggleMobileNav = () => {
    setMenuOpen(false);
    setMobileNavOpen((prev) => !prev);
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
    <>
      {mobileNavOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
          className={`md:hidden fixed inset-0 z-40 backdrop-blur-sm touch-none ${
            theme === 'dark' ? 'bg-black/70' : 'bg-zinc-950/35'
          }`}
        />
      )}

      <header
        ref={headerRef}
        className={`sticky top-0 z-50 w-full transition-colors duration-200 ${
          mobileNavOpen || menuOpen
            ? 'border-b border-[var(--border)] bg-[var(--surface)] py-2.5 sm:py-3'
            : scrolled
            ? 'border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl py-2.5 sm:py-3 shadow-lg shadow-black/5'
            : 'border-b border-transparent bg-transparent py-2.5 sm:py-3.5'
        }`}
      >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 relative z-50">
        {/* Brand Lockup */}
        <a href="#" aria-label="Our Chess home" className="shrink-0">
          <OurChessLogo compact />
        </a>

        {/* Navigation Links (Desktop & Tablet) */}
        <nav className="hidden md:flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--surface)]/95 border border-[var(--border)] backdrop-blur-md shadow-sm">
          {DESKTOP_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 relative min-w-0">
          {/* Server Live Status Pill (Large Desktop) */}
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
            <div className="sm:relative flex items-center gap-1.5">
              {canUseFriends && (
                <Link
                  href="/friends"
                  className="max-sm:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] shadow-sm transition-colors"
                  title="Manage Chess Friends & Direct Challenges"
                >
                  <Users className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                  <span>Friends</span>
                  {pendingCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#d4ff00] text-zinc-950 text-[9px] font-black leading-none">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              )}
              <Link
                href="/history"
                className="max-sm:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] shadow-sm transition-colors"
                title="View Match History & Streaks"
              >
                <History className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                <span>History</span>
              </Link>

              <button
                type="button"
                onClick={handleToggleAccountMenu}
                title={displayName}
                className="flex items-center justify-center p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors shadow-sm cursor-pointer"
                aria-expanded={menuOpen}
                aria-label={`Open account menu for ${displayName}`}
              >
                {showAvatarImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#d4ff00] text-zinc-950 font-black text-xs flex items-center justify-center shrink-0">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </button>

              {menuOpen && (
                <div
                  data-nav-modal="true"
                  className="absolute top-full right-0 mt-3 w-[min(calc(100vw-1.5rem),19rem)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto no-scrollbar rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-3.5 z-50"
                  style={{ boxShadow: 'var(--card-shadow)' }}
                >
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-[var(--border)]">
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
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 shrink-0">
                      {user.eloRating}
                    </span>
                  </div>

                  {/* Account Stats, Speed Ratings & Streaks Snapshot */}
                  <div className="my-2.5 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      {RATING_CATEGORIES.map((cat) => {
                        const catRating = normalizeCategoryRatings(user.ratings)[cat];
                        const meta = RATING_CATEGORY_META[cat];
                        const CatIcon = cat === 'bullet' ? Zap : cat === 'blitz' ? Flame : Trophy;
                        return (
                          <div
                            key={cat}
                            className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-2 py-1.5 text-center"
                          >
                            <div className="flex items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                              <CatIcon className="w-2.5 h-2.5 text-[var(--lime-text)] shrink-0" />
                              <span>{meta.label}</span>
                            </div>
                            <p className="text-xs font-mono font-black text-[var(--text)] mt-0.5">
                              {catRating.elo}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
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
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canUseFriends && (
                          <Link
                            href="/friends"
                            onClick={() => setMenuOpen(false)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[10px] font-extrabold text-[var(--lime-text)] shrink-0 transition-colors"
                          >
                            <Users className="w-3 h-3" />
                            <span>Friends{pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
                          </Link>
                        )}
                        <Link
                          href="/history"
                          onClick={() => setMenuOpen(false)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[10px] font-extrabold text-[var(--lime-text)] shrink-0 transition-colors"
                        >
                          <History className="w-3 h-3" />
                          <span>History</span>
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-2.5 py-2 flex items-center gap-2">
                        <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[9px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                            Win Streak
                          </p>
                          <p className="text-[11px] font-extrabold text-[var(--text)]">
                            {user.streak?.currentWin ?? 0}{' '}
                            <span className="text-[9px] font-semibold text-[var(--text-muted)]">
                              (Best {user.streak?.bestWin ?? 0})
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-2.5 py-2 flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[9px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                            Puzzles
                          </p>
                          <p className="text-[11px] font-extrabold text-[var(--text)] leading-tight">
                            {user.streak?.currentPuzzle ?? 0}{' '}
                            <span className="text-[9px] font-semibold text-[var(--text-muted)]">
                              (Best {user.streak?.bestPuzzle ?? 0})
                            </span>
                          </p>
                          <p className="text-[9px] font-semibold text-[var(--text-muted)] leading-tight mt-0.5">
                            {user.streak?.puzzlesSolved ?? 0} solved
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Custom Chess Handle Editor */}
                  <form
                    onSubmit={handleSaveCustomHandle}
                    className="space-y-1.5 pb-3 border-b border-[var(--border)]"
                  >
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
                        className="flex-1 min-w-0 px-3 py-2 text-xs font-semibold rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:border-[#d4ff00] focus:outline-none text-[var(--text)]"
                      />
                      <button
                        type="submit"
                        disabled={savingHandle}
                        className="px-3 py-2 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] text-[11px] font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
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
                    className="mt-3 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-rose-500/15 hover:text-rose-500 border border-[var(--border)] text-xs font-bold text-[var(--text-muted)] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {/* Desktop/Tablet Guest Handle Input (lives inside drawer on mobile) */}
              <div className="hidden md:flex relative items-center">
                <User className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => onUsernameChange(e.target.value)}
                  placeholder="Handle"
                  maxLength={18}
                  className="w-32 pl-8 pr-2.5 py-1.5 text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] rounded-xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)] shadow-sm transition-colors"
                />
              </div>

              {/* Continue with Google CTA */}
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                title="Sign in with Google to save streaks, game history & resume matches"
              >
                <GoogleMark />
                <span>Sign in</span>
              </button>
            </div>
          )}

          {/* Desktop/Tablet Quick Toggles */}
          <div className="hidden md:flex items-center gap-2">
            <SoundToggle />
            <ThemeToggle />
          </div>

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            onClick={handleToggleMobileNav}
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden flex items-center justify-center p-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--lime-btn-border)] shadow-sm cursor-pointer shrink-0 transition-colors"
          >
            {mobileNavOpen ? <X className="w-4 h-4 stroke-[2.2]" /> : <Menu className="w-4 h-4" />}
          </button>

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

      {/* Seamless Docked Mobile Sheet Menu (backdrop sits outside <header> so top bar stays bright) */}
      {mobileNavOpen && (
        <div
          role="dialog"
          data-nav-modal="true"
          aria-label="Mobile navigation menu"
          className="md:hidden absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain bg-[var(--surface)] border-b border-[var(--border)] rounded-b-3xl px-4 pt-3 pb-4 space-y-3.5 shadow-2xl"
        >
            {/* Uniform 2x2 Section Navigation Grid with Context-Matched Icons */}
            <nav className="grid grid-cols-2 gap-2">
              <a
                href="#play"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--lime-text)] flex items-center justify-center shrink-0">
                  <Swords className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                    Play
                  </p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                    Quick match
                  </p>
                </div>
              </a>

              <a
                href="#showcase"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--lime-text)] flex items-center justify-center shrink-0">
                  <Box className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                    Experience
                  </p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                    3D showdowns
                  </p>
                </div>
              </a>

              <a
                href="#features"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--lime-text)] flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                    Features
                  </p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                    Voice & spectate
                  </p>
                </div>
              </a>

              <a
                href="#pieces"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center shrink-0">
                  <NeoKnight
                    color={theme === 'dark' ? 'w' : 'b'}
                    svgStyle={{ width: 20, height: 20 }}
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                    Pieces
                  </p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                    Neo & 3D set
                  </p>
                </div>
              </a>
            </nav>

            {/* Flat Guest Handle Field OR Signed-in Summary (no nested box-in-box, no duplicate Sign in) */}
            {!isAuthenticated ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Guest Handle
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-muted)]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'animate-pulse' : 'bg-rose-500'}`}
                      style={isConnected ? { backgroundColor: 'var(--dot-live)' } : undefined}
                    />
                    {isConnected ? 'Arena Open' : 'Connecting...'}
                  </span>
                </div>
                <div className="relative flex items-center">
                  <User className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => onUsernameChange(e.target.value)}
                    placeholder="Enter chess handle"
                    maxLength={18}
                    className="w-full pl-8 pr-3 py-2 text-xs font-semibold bg-[var(--bg)] border border-[var(--border)] rounded-xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)]"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1 py-0.5">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Signed in as <span className="text-[var(--text)]">{displayName}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-muted)]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'animate-pulse' : 'bg-rose-500'}`}
                      style={isConnected ? { backgroundColor: 'var(--dot-live)' } : undefined}
                    />
                    {isConnected ? 'Arena Open' : 'Connecting...'}
                  </span>
                </div>

                {user && (
                  <Link
                    href="/history"
                    onClick={() => setMobileNavOpen(false)}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)] flex items-center justify-center shrink-0">
                        <History className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                          Match History &amp; Streaks
                        </p>
                        <p className="text-[10px] font-semibold text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                          {(() => {
                            const r = normalizeCategoryRatings(user.ratings);
                            return `Bullet ${r.bullet.elo} · Blitz ${r.blitz.elo} · Rapid ${r.rapid.elo}`;
                          })()}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  </Link>
                )}

                {canUseFriends && (
                  <Link
                    href="/friends"
                    onClick={() => setMobileNavOpen(false)}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)] flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                          Friends &amp; Challenges
                        </p>
                        <p className="text-[10px] font-semibold text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                          {friends.length} {friends.length === 1 ? 'friend' : 'friends'}
                          {pendingCount > 0 ? ` · ${pendingCount} pending` : ' · Invite to play'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {pendingCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#d4ff00] text-zinc-950 text-[10px] font-black leading-none">
                          {pendingCount}
                        </span>
                      )}
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    </div>
                  </Link>
                )}
              </div>
            )}

            {/* Sound & Theme Preferences Row (icons accurately reflect active state) */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={toggleSoundMute}
                className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors cursor-pointer text-left"
              >
                {isSoundMuted ? (
                  <VolumeX className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                    Sound
                  </p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5">
                    {isSoundMuted ? 'Muted' : 'On'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors cursor-pointer text-left"
              >
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">
                    Theme
                  </p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5">
                    {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                  </p>
                </div>
              </button>
            </div>
          </div>
      )}
    </header>
    </>
  );
};
