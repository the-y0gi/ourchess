'use client';

import type { MouseEvent } from 'react';
import { Check, Clock, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFriends } from '@/context/FriendsContext';

interface FriendActionPillProps {
  targetUserId?: string | null;
  targetUsername?: string;
  canFriend?: boolean;
  compact?: boolean;
  stopLinkNavigation?: boolean;
}

export function FriendActionPill({
  targetUserId,
  targetUsername,
  canFriend = false,
  compact = false,
  stopLinkNavigation = false,
}: FriendActionPillProps) {
  const { user } = useAuth();
  const { canUseFriends, relationForUser, sendFriendRequest, respondToRequest } = useFriends();

  if (!canUseFriends || !canFriend || !targetUserId || targetUserId === user?.id) {
    return null;
  }

  const { status, friendshipId } = relationForUser(targetUserId);

  const handleStop = (e: MouseEvent) => {
    if (stopLinkNavigation) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (status === 'friends') {
    return (
      <span
        onClick={handleStop}
        title={targetUsername ? `Friends with ${targetUsername}` : 'Friends'}
        className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/12 font-extrabold text-emerald-500 ${
          compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[11px]'
        }`}
      >
        <UserCheck className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
        <span>Friends</span>
      </span>
    );
  }

  if (status === 'pending_outgoing') {
    return (
      <span
        onClick={handleStop}
        title="Friend request pending"
        className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] font-bold text-[var(--text-muted)] ${
          compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[11px]'
        }`}
      >
        <Clock className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
        <span>Pending</span>
      </span>
    );
  }

  if (status === 'pending_incoming' && friendshipId) {
    return (
      <button
        type="button"
        onClick={(e) => {
          handleStop(e);
          void respondToRequest(friendshipId, 'accept');
        }}
        className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--lime-btn-border)] bg-[#d4ff00] font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] cursor-pointer ${
          compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]'
        }`}
      >
        <Check className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
        <span>Accept</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        handleStop(e);
        void sendFriendRequest(targetUserId);
      }}
      title={targetUsername ? `Add ${targetUsername} as friend` : 'Add friend'}
      className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--lime-btn-border)]/70 bg-[var(--lime-dim)] font-extrabold text-[var(--lime-text)] transition-colors hover:bg-[#d4ff00] hover:text-zinc-950 cursor-pointer ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]'
      }`}
    >
      <UserPlus className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
      <span>Add Friend</span>
    </button>
  );
}
