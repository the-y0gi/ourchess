'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Share2, Smartphone, Swords, X } from 'lucide-react';

interface ShareInviteModalProps {
  isOpen: boolean;
  roomId: string;
  matchLabel: string;
  isRated: boolean;
  isWaiting?: boolean;
  onClose: () => void;
}

const copyTextSafely = async (text: string): Promise<boolean> => {
  if (typeof window === 'undefined') return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback for non-HTTPS local LAN testing on mobile browsers
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.08c-.24.68-1.41 1.3-1.95 1.38-.51.08-1.16.11-1.87-.12-.44-.14-1-.33-1.71-.64-3-1.3-4.96-4.32-5.11-4.52-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.19 1.04-2.49.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.07.91 2.22.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.39-.45.53-.15.15-.31.32-.13.62.17.3.78 1.29 1.67 2.09 1.15 1.02 2.12 1.34 2.42 1.49.3.15.47.12.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.13.07.73-.17 1.41z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5zm9.5 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
      <path d="M13.5 22v-8h2.67l.4-3H13.5V9.08c0-.87.24-1.46 1.49-1.46H16.6V4.94c-.28-.04-1.24-.12-2.36-.12-2.33 0-3.93 1.42-3.93 4.04V11H7.7v3h2.61v8h3.19z" />
    </svg>
  );
}

export const ShareInviteModal = ({
  isOpen,
  roomId,
  matchLabel,
  isRated,
  isWaiting = true,
  onClose,
}: ShareInviteModalProps) => {
  const [copiedTarget, setCopiedTarget] = useState<'link' | 'code' | 'insta' | null>(null);
  const [canNativeShare] = useState<boolean>(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const path = isWaiting
    ? `/game/${encodeURIComponent(roomId)}`
    : `/game/${encodeURIComponent(roomId)}?watch=1`;
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;

  const inviteText = isWaiting
    ? `Join my live chess match on Our Chess (${matchLabel})!\nRoom Code: ${roomId}\nPlay here: ${shareUrl}`
    : `Watch my live chess match on Our Chess (${matchLabel})!\nRoom Code: ${roomId}\nWatch here: ${shareUrl}`;

  const flashCopied = (target: 'link' | 'code' | 'insta') => {
    setCopiedTarget(target);
    setTimeout(() => {
      setCopiedTarget((curr) => (curr === target ? null : curr));
    }, 2400);
  };

  const handleCopyLink = async () => {
    if (await copyTextSafely(shareUrl)) {
      flashCopied('link');
    }
  };

  const handleCopyCode = async () => {
    if (await copyTextSafely(roomId)) {
      flashCopied('code');
    }
  };

  const handleShareWhatsApp = () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(inviteText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareFacebook = () => {
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
      shareUrl
    )}&quote=${encodeURIComponent(`Join my live chess match (${matchLabel}) on Our Chess!`)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareInstagram = async () => {
    await copyTextSafely(inviteText);
    flashCopied('insta');
    window.open('https://www.instagram.com/direct/inbox/', '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: 'Join my Our Chess match!',
        text: `Challenge accepted? Play ${matchLabel} chess with me (#${roomId})`,
        url: shareUrl,
      });
    } catch {
      // User dismissed native share sheet cleanly
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-invite-title"
      onClick={onClose}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-3.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 space-y-4"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)] flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5 stroke-[2.3]" />
            </span>
            <div className="min-w-0">
              <h3
                id="share-invite-title"
                className="text-base sm:text-lg font-black tracking-tight text-[var(--text)] leading-tight"
              >
                {isWaiting ? 'Invite Friend to Play' : 'Share Live Match'}
              </h3>
              <p className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5 truncate">
                {matchLabel} ·{' '}
                {isWaiting
                  ? isRated
                    ? 'Rated Match'
                    : 'Casual Private Room'
                  : 'Spectate & React Live'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite dialog"
            className="p-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Invite Link Copy Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
              <Link2 className="w-3 h-3 text-[var(--lime-text)]" />
              Direct Match Link
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer transition-colors"
            >
              {copiedTarget === 'code' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-500">Code Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-2.5 h-2.5" />
                  <span>Code: #{roomId}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 p-1.5 pl-3 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
            <span className="text-xs font-mono font-semibold text-[var(--text-muted)] truncate flex-1 select-all">
              {shareUrl}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all shrink-0 cursor-pointer ${
                copiedTarget === 'link'
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                  : 'bg-[#d4ff00] hover:bg-[#c2ea00] text-zinc-950 border-[var(--lime-btn-border)]'
              }`}
            >
              {copiedTarget === 'link' ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Social Share Buttons */}
        <div className="space-y-2 pt-1 border-t border-[var(--border)]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
            <Share2 className="w-3 h-3 text-[var(--lime-text)]" />
            Share Directly
          </span>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-[var(--bg)] hover:bg-emerald-500/10 border border-[var(--border)] hover:border-emerald-500/45 transition-all cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center group-hover:scale-105 transition-transform">
                <WhatsAppIcon />
              </span>
              <span className="text-[11px] font-extrabold text-[var(--text)]">WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareInstagram()}
              className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-[var(--bg)] hover:bg-pink-500/10 border border-[var(--border)] hover:border-pink-500/45 transition-all cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-xl bg-pink-500/15 text-pink-500 flex items-center justify-center group-hover:scale-105 transition-transform">
                <InstagramIcon />
              </span>
              <span className="text-[11px] font-extrabold text-[var(--text)]">Instagram</span>
            </button>

            <button
              type="button"
              onClick={handleShareFacebook}
              className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-[var(--bg)] hover:bg-blue-500/10 border border-[var(--border)] hover:border-blue-500/45 transition-all cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center group-hover:scale-105 transition-transform">
                <FacebookIcon />
              </span>
              <span className="text-[11px] font-extrabold text-[var(--text)]">Facebook</span>
            </button>
          </div>

          {copiedTarget === 'insta' && (
            <p className="text-[11px] font-bold text-pink-500 text-center bg-pink-500/10 border border-pink-500/25 rounded-xl py-1.5 px-2.5">
              Invite message copied! Paste it into your Instagram DM or Story.
            </p>
          )}

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span>More Apps (System Share)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
