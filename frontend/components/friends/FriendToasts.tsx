'use client';

import type { Toast } from 'react-hot-toast';
import { Check, Swords, UserPlus, X } from 'lucide-react';
import type { FriendUser } from '@/context/FriendsContext';

interface RequestToastProps {
  t: Toast;
  from: FriendUser;
  onAccept: () => void;
  onDecline: () => void;
  onDismiss: () => void;
}

export function FriendRequestToast({
  t,
  from,
  onAccept,
  onDecline,
  onDismiss,
}: RequestToastProps) {
  const initial = (from.username || 'P').charAt(0).toUpperCase();

  return (
    <div
      className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-[var(--text)] shadow-2xl backdrop-blur-md transition-all duration-200 ${
        t.visible ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
      }`}
    >
      {from.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={from.avatar}
          alt={from.username}
          referrerPolicy="no-referrer"
          className="h-10 w-10 shrink-0 rounded-xl border border-[var(--border)] object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/50 bg-[var(--lime-dim)] text-sm font-black text-[var(--lime-text)]">
          {initial}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <UserPlus className="h-3.5 w-3.5 shrink-0 text-[var(--lime-text)]" />
          <p className="truncate text-xs font-extrabold">{from.username}</p>
          <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
            {from.eloRating}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
          Sent you a friend request
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onAccept}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--lime-btn-border)] bg-[#d4ff00] px-2.5 py-1 text-[11px] font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            Accept
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
          >
            Decline
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="self-start rounded-lg p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface ChallengeToastProps {
  t: Toast;
  challenger: FriendUser & { categoryElo?: number };
  timeLabel: string;
  category: string;
  onAccept: () => void;
  onDecline: () => void;
}

export function ChallengeReceivedToast({
  t,
  challenger,
  timeLabel,
  category,
  onAccept,
  onDecline,
}: ChallengeToastProps) {
  const initial = (challenger.username || 'P').charAt(0).toUpperCase();
  const displayElo = challenger.categoryElo ?? challenger.eloRating;

  return (
    <div
      className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-[var(--lime-btn-border)]/60 bg-[var(--surface)] p-3.5 text-[var(--text)] shadow-2xl backdrop-blur-md transition-all duration-200 ${
        t.visible ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
      }`}
    >
      <div className="relative shrink-0">
        {challenger.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={challenger.avatar}
            alt={challenger.username}
            referrerPolicy="no-referrer"
            className="h-10 w-10 rounded-xl border border-[var(--lime-btn-border)]/60 object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/50 bg-[var(--lime-dim)] text-sm font-black text-[var(--lime-text)]">
            {initial}
          </div>
        )}
        <span className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
          <Swords className="h-2.5 w-2.5" />
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-xs font-extrabold">{challenger.username}</p>
          <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
            {displayElo}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] font-bold text-[var(--lime-text)]">
          Match challenge · {timeLabel} ({category})
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onAccept}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--lime-btn-border)] bg-[#d4ff00] px-2.5 py-1 text-[11px] font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] cursor-pointer"
          >
            <Swords className="h-3.5 w-3.5" />
            Accept &amp; Play
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
          >
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
