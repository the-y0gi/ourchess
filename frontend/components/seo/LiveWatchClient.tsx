'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, RefreshCw, Swords } from 'lucide-react';
import { BACKEND_URL, getSocket } from '@/lib/socket';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import {
  RATING_CATEGORY_META,
  type RatingCategory,
  getCategoryForTimeControl,
} from '@/lib/constants/ratings';

interface LiveRoomItem {
  id: string;
  category?: RatingCategory;
  label?: string;
  moveCount?: number;
  spectatorCount?: number;
  white?: { username?: string; eloRating?: number } | null;
  black?: { username?: string; eloRating?: number } | null;
}

export function LiveWatchClient() {
  const [rooms, setRooms] = useState<LiveRoomItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRooms = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/rooms/live`, { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { data?: { rooms?: LiveRoomItem[] } };
        if (Array.isArray(json?.data?.rooms)) {
          setRooms(json.data.rooms);
        }
      }
    } catch {
      // Backend might be offline in static local checks
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const socket = getSocket();

    const handleUpdate = ({ rooms: nextRooms }: { rooms?: LiveRoomItem[] }) => {
      if (!active || !Array.isArray(nextRooms)) return;
      setRooms(nextRooms);
      setLoading(false);
    };
    const handleConnect = () => {
      socket.emit(SOCKET_EVENTS.LIVE_ROOMS_SUBSCRIBE);
    };

    socket.on(SOCKET_EVENTS.LIVE_ROOMS_UPDATE, handleUpdate);
    socket.on('connect', handleConnect);

    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    if (socket.connected) {
      socket.emit(SOCKET_EVENTS.LIVE_ROOMS_SUBSCRIBE);
    } else {
      fallbackTimer = setTimeout(() => {
        if (active && !socket.connected) {
          void fetchRooms();
        }
      }, 0);
    }

    return () => {
      active = false;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      socket.off(SOCKET_EVENTS.LIVE_ROOMS_UPDATE, handleUpdate);
      socket.off('connect', handleConnect);
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.LIVE_ROOMS_UNSUBSCRIBE);
      }
    };
  }, [fetchRooms]);

  const handleManualRefresh = () => {
    setLoading(true);
    void fetchRooms();
  };

  return (
    <div
      className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-7 space-y-4 sm:space-y-5"
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full animate-pulse"
            style={{ backgroundColor: 'var(--dot-live)' }}
          />
          <h2 className="text-base sm:text-xl font-black text-[var(--text)]">
            Active Matches Now ({rooms.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading && rooms.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="h-24 rounded-2xl bg-[var(--bg)] border border-[var(--border)] animate-pulse" />
          <div className="h-24 rounded-2xl bg-[var(--bg)] border border-[var(--border)] animate-pulse" />
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-8 text-center space-y-3">
          <p className="text-sm sm:text-base font-extrabold text-[var(--text)]">
            No live public games are in progress right now
          </p>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Start a Quick Match or create a private room with a friend—anyone with your{' '}
            <strong className="text-[var(--text)]">Watch Live link</strong> can follow moves and clocks
            in real time.
          </p>
          <div className="pt-1 flex flex-col sm:flex-row justify-center gap-2.5">
            <Link
              href="/#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
            >
              <Swords className="w-4 h-4 stroke-[2.5]" />
              <span>Start a Live Match</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rooms.map((room) => {
            const cat = room.category || getCategoryForTimeControl(room.label);
            const catLabel = RATING_CATEGORY_META[cat].label;
            const whiteName = room.white?.username || 'White';
            const blackName = room.black?.username || 'Black';
            const whiteElo = room.white?.eloRating;
            const blackElo = room.black?.eloRating;
            const moveCount = room.moveCount ?? 0;
            const watchers = room.spectatorCount ?? 0;

            return (
              <div
                key={room.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[#d4ff00]/70 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-black text-[var(--text)] truncate">
                    {whiteName}
                    {typeof whiteElo === 'number' ? ` (${whiteElo})` : ''} vs {blackName}
                    {typeof blackElo === 'number' ? ` (${blackElo})` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                    <span className="text-[var(--lime-text)] font-extrabold">{catLabel}</span>
                    <span>·</span>
                    <span>{room.label || '10 min'}</span>
                    <span>·</span>
                    <span>{moveCount} moves</span>
                    {watchers > 0 && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" /> {watchers} watching
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <Link
                  href={`/game/${encodeURIComponent(room.id)}?watch=1`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 text-xs font-black uppercase tracking-wider shrink-0 shadow-sm w-full sm:w-auto"
                >
                  <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Watch Live</span>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
