'use client';

import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { OurChessMark } from '@/components/ui/OurChessLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'ourchess_pwa_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const INSTALL_PROMPT_EVENT = 'ourchess-pwa-prompt-ready';

let cachedPromptEvent: BeforeInstallPromptEvent | null = null;

const isStandaloneMode = () => {
  if (typeof window === 'undefined') return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
};

const wasRecentlyDismissed = () => {
  try {
    const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    return Number.isFinite(timestamp) && Date.now() - timestamp < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
};

/**
 * Registers the Service Worker globally and captures Chrome/Edge install events early
 * without calling runtime URL hooks that would block Next.js static prerendering.
 */
export function PwaServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      cachedPromptEvent = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    };

    const handleInstalled = () => {
      cachedPromptEvent = null;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  return null;
}

/**
 * Subtle floating install banner rendered solely on the landing lobby so active matches stay distraction-free.
 */
export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isStandaloneMode() || wasRecentlyDismissed()) return;

    const syncCachedPrompt = () => {
      setDeferredPrompt(cachedPromptEvent);
      if (!cachedPromptEvent) {
        setShowIosHint(false);
      }
    };

    const initTimer = setTimeout(syncCachedPrompt, 0);
    window.addEventListener(INSTALL_PROMPT_EVENT, syncCachedPrompt);

    const ua = window.navigator.userAgent;
    const isIosDevice = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    let iosTimer: ReturnType<typeof setTimeout> | null = null;
    if (isIosDevice && isSafari) {
      iosTimer = setTimeout(() => {
        setShowIosHint(true);
      }, 1400);
    }

    return () => {
      clearTimeout(initTimer);
      if (iosTimer) clearTimeout(iosTimer);
      window.removeEventListener(INSTALL_PROMPT_EVENT, syncCachedPrompt);
    };
  }, []);

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in private tabs
    }
    setDismissed(true);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      cachedPromptEvent = null;
      setDeferredPrompt(null);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-sm z-40">
      <div
        className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl bg-[var(--surface)]/95 backdrop-blur-xl border border-[#d4ff00]/45 shadow-2xl"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <OurChessMark className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[var(--text)] truncate">
              Install Our Chess App
            </p>
            {deferredPrompt ? (
              <p className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                Full-screen mobile play &amp; quick launch
              </p>
            ) : (
              <p className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1 truncate">
                Tap <Share className="w-3 h-3 text-[var(--lime-text)] inline shrink-0" /> then Add to Home Screen
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-[11px] uppercase tracking-wide cursor-pointer transition-colors"
            >
              <Download className="w-3 h-3 stroke-[2.5]" />
              Install
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
