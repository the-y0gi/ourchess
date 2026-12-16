'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Clock,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BACKEND_URL } from '@/lib/socket';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import type { MatchReplayDetail } from '@/lib/history/types';
import {
  RATING_CATEGORY_META,
  getCategoryForTimeControl,
} from '@/lib/constants/ratings';
import {
  STARTING_FEN,
  buildReplayStepSnapshots,
  buildTimelineFromMoves,
  inspectFenStatus,
} from '@/lib/chess/moveTimeline';
import { ChessBoardContainer } from '@/components/board/ChessBoardContainer';
import { PlayerCard } from '@/components/board/PlayerCard';
import { CapturedPiecesTray } from '@/components/board/CapturedPiecesTray';
import { MoveHistoryPanel } from '@/components/board/MoveHistoryPanel';
import { MoveNavToolbar } from '@/components/board/MoveReviewControls';
import { MobileMoveStrip } from '@/components/board/MobileMoveStrip';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { OurChessMark } from '@/components/ui/OurChessLogo';
import { GoogleMark } from '@/components/ui/GoogleMark';

const EMPTY_POSSIBLE_MOVES: string[] = [];
const NOOP_SQUARE_CLICK = () => {};
const NOOP_PIECE_DROP = () => false;

const formatDuration = (seconds: number): string => {
  if (!seconds || seconds < 1) return '<1m';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

export function ReplayRoomClient({ matchId }: { matchId: string }) {
  const router = useRouter();
  const {
    token,
    isAuthenticated,
    isAuthReady,
    isSessionResolved,
    signInWithGoogle,
  } = useAuth();
  const sounds = useSoundEffects();
  const soundsRef = useRef(sounds);

  useEffect(() => {
    soundsRef.current = sounds;
  }, [sounds]);

  const [replay, setReplay] = useState<MatchReplayDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [flipped, setFlipped] = useState(false);
  const [reviewMoveIndex, setReviewMoveIndex] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 1.5 | 2>(1);
  const [copiedPgn, setCopiedPgn] = useState(false);

  useEffect(() => {
    if (!isSessionResolved || !isAuthenticated || !isAuthReady || !token || !matchId) return;

    const controller = new AbortController();
    const fetchReplay = async () => {
      try {
        const res = await fetch(
          `${BACKEND_URL}/api/games/${encodeURIComponent(matchId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }
        );
        const json = (await res.json()) as {
          data?: MatchReplayDetail;
          message?: string;
        };
        if (controller.signal.aborted) return;
        if (!res.ok || !json?.data) {
          throw new Error(json?.message || 'Match replay not found.');
        }
        setReplay(json.data);
        setErrorMsg(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not load replay.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchReplay();
    return () => {
      controller.abort();
    };
  }, [isSessionResolved, isAuthenticated, isAuthReady, token, matchId]);

  const timeline = useMemo(
    () => buildTimelineFromMoves(replay?.moves || []),
    [replay?.moves]
  );
  const stepSnapshots = useMemo(
    () => buildReplayStepSnapshots(replay?.moves || []),
    [replay?.moves]
  );
  const moveHistory = useMemo(() => timeline.map((m) => m.san), [timeline]);

  const isReviewing =
    timeline.length > 0 && reviewMoveIndex !== null && reviewMoveIndex < timeline.length - 1;

  const effectiveIdx =
    timeline.length === 0
      ? -1
      : reviewMoveIndex === null
      ? timeline.length - 1
      : Math.min(timeline.length - 1, Math.max(-1, reviewMoveIndex));

  const currentEntry = effectiveIdx >= 0 ? timeline[effectiveIdx] || null : null;
  const displayedFen =
    timeline.length === 0
      ? replay?.fen || STARTING_FEN
      : effectiveIdx === -1
      ? STARTING_FEN
      : currentEntry?.fen || replay?.fen || STARTING_FEN;

  const displayedLastMove =
    effectiveIdx >= 0 && currentEntry
      ? { from: currentEntry.from, to: currentEntry.to }
      : null;

  const displayedBoardStatus = useMemo(
    () => inspectFenStatus(displayedFen),
    [displayedFen]
  );

  const currentCaptured = useMemo(
    () =>
      effectiveIdx >= 0 && stepSnapshots[effectiveIdx]
        ? stepSnapshots[effectiveIdx].captured
        : { w: [], b: [] },
    [effectiveIdx, stepSnapshots]
  );

  const playSoundForMoveIndex = useCallback(
    (idx: number) => {
      const snap = stepSnapshots[idx];
      if (!snap) {
        soundsRef.current.playMove();
        return;
      }
      if (snap.isCheckmate) soundsRef.current.playCheckmate();
      else if (snap.isCheck) soundsRef.current.playCheck();
      else if (snap.wasCapture) soundsRef.current.playCapture();
      else soundsRef.current.playMove();
    },
    [stepSnapshots]
  );

  const handleSelectMove = useCallback(
    (index: number) => {
      setIsAutoPlaying(false);
      if (timeline.length === 0) return;
      soundsRef.current.unlockAudio();
      if (index >= timeline.length - 1) {
        setReviewMoveIndex(null);
        playSoundForMoveIndex(timeline.length - 1);
      } else {
        const clamped = Math.max(-1, index);
        setReviewMoveIndex(clamped);
        if (clamped >= 0) playSoundForMoveIndex(clamped);
      }
    },
    [timeline.length, playSoundForMoveIndex]
  );

  const handleStepFirst = useCallback(() => {
    setIsAutoPlaying(false);
    if (timeline.length === 0) return;
    setReviewMoveIndex(-1);
  }, [timeline.length]);

  const handleStepBack = useCallback(() => {
    setIsAutoPlaying(false);
    if (timeline.length === 0) return;
    setReviewMoveIndex((curr) => {
      if (curr === null) {
        return timeline.length >= 2 ? timeline.length - 2 : -1;
      }
      return Math.max(-1, curr - 1);
    });
  }, [timeline.length]);

  const effectiveIdxRef = useRef(effectiveIdx);
  useEffect(() => {
    effectiveIdxRef.current = effectiveIdx;
  }, [effectiveIdx]);

  const handleStepForward = useCallback(() => {
    setIsAutoPlaying(false);
    if (timeline.length === 0) return;
    const current = effectiveIdxRef.current;
    if (current >= timeline.length - 1) return;
    soundsRef.current.unlockAudio();

    const next = current + 1;
    if (next >= timeline.length - 1) {
      setReviewMoveIndex(null);
      playSoundForMoveIndex(timeline.length - 1);
    } else {
      setReviewMoveIndex(next);
      playSoundForMoveIndex(next);
    }
  }, [timeline.length, playSoundForMoveIndex]);

  const handleJumpToEnd = useCallback(() => {
    setIsAutoPlaying(false);
    setReviewMoveIndex(null);
  }, []);

  const handleToggleAutoPlay = useCallback(() => {
    if (timeline.length === 0) return;
    soundsRef.current.unlockAudio();
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      return;
    }
    // If currently at the final move, restart auto-playback cleanly from opening board
    if (reviewMoveIndex === null || reviewMoveIndex >= timeline.length - 1) {
      setReviewMoveIndex(-1);
    }
    setIsAutoPlaying(true);
  }, [timeline.length, isAutoPlaying, reviewMoveIndex]);

  // Auto-playback interval (side effects executed strictly outside setState updaters)
  useEffect(() => {
    if (!isAutoPlaying || timeline.length === 0) return;

    const intervalMs = Math.round(900 / playSpeed);
    const timer = setInterval(() => {
      const current = effectiveIdxRef.current;
      const next = current + 1;
      if (next >= timeline.length - 1) {
        setReviewMoveIndex(null);
        setIsAutoPlaying(false);
        playSoundForMoveIndex(timeline.length - 1);
      } else {
        setReviewMoveIndex(next);
        playSoundForMoveIndex(next);
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isAutoPlaying, playSpeed, timeline.length, playSoundForMoveIndex]);

  // Keyboard shortcuts matching GameRoomClient + Space for Play/Pause
  useEffect(() => {
    if (!replay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleStepFirst();
      } else if (e.key === 'End') {
        e.preventDefault();
        handleJumpToEnd();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleToggleAutoPlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replay, handleStepBack, handleStepForward, handleStepFirst, handleJumpToEnd, handleToggleAutoPlay]);

  if (!isSessionResolved) {
    return <MatchRoomLoader />;
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[var(--bg)] bg-chess-grid text-[var(--text)] flex flex-col items-center justify-center p-4">
        <div
          className="max-w-md w-full rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-6 text-center space-y-4"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <Trophy className="w-8 h-8 text-[var(--lime-text)] mx-auto" />
          <h1 className="text-xl font-black">Sign in to Watch Match Replay</h1>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Match replays are saved privately to your Google account.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() =>
                void signInWithGoogle(
                  typeof window !== 'undefined' ? window.location.href : undefined
                )
              }
              className="w-full py-3 rounded-xl bg-[#d4ff00] text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <GoogleMark className="w-4 h-4" />
              <span>Continue with Google</span>
            </button>
            <Link
              href="/history"
              className="w-full py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold"
            >
              Back to History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <MatchRoomLoader />;
  }

  if (errorMsg || !replay) {
    return (
      <div className="min-h-screen bg-[var(--bg)] bg-chess-grid text-[var(--text)] flex flex-col items-center justify-center p-4">
        <div
          className="max-w-md w-full rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-6 text-center space-y-4"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <p className="text-sm font-extrabold text-rose-500">
            {errorMsg || 'Replay not available.'}
          </p>
          <Link
            href="/history"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#d4ff00] text-zinc-950 font-black text-xs uppercase tracking-wider"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to History</span>
          </Link>
        </div>
      </div>
    );
  }

  const basePerspective: 'w' | 'b' = replay.perspective === 'b' ? 'b' : 'w';
  const orientation: 'w' | 'b' = flipped
    ? basePerspective === 'w'
      ? 'b'
      : 'w'
    : basePerspective;

  const bottomColor = orientation;
  const topColor = orientation === 'w' ? 'b' : 'w';
  const winnerColor: 'w' | 'b' | null =
    replay.userOutcome === 'draw'
      ? null
      : replay.userOutcome === 'win'
      ? basePerspective
      : basePerspective === 'w'
      ? 'b'
      : 'w';

  const whiteInfo = replay.whitePlayer;
  const blackInfo = replay.blackPlayer;
  const topPlayer = topColor === 'w' ? whiteInfo : blackInfo;
  const bottomPlayer = bottomColor === 'w' ? whiteInfo : blackInfo;

  const outcomeBadge =
    replay.userOutcome === 'win'
      ? { label: 'Victory', cls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40' }
      : replay.userOutcome === 'loss'
      ? { label: 'Defeat', cls: 'bg-rose-500/15 text-rose-500 border-rose-500/40' }
      : {
          label: 'Draw',
          cls: 'bg-[var(--lime-dim)] text-[var(--lime-text)] border-[var(--lime-btn-border)]/45',
        };

  const handleCopyPgn = () => {
    if (!replay.pgn || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(replay.pgn);
    setCopiedPgn(true);
    setTimeout(() => setCopiedPgn(false), 2000);
  };

  const reviewLabel = !isReviewing
    ? undefined
    : reviewMoveIndex === -1
    ? 'Opening Board'
    : `Move ${reviewMoveIndex! + 1}/${timeline.length}${
        currentEntry ? ` • ${currentEntry.san}` : ''
      }`;

  const cardAlignWidth = 'chess-hud-match-width px-2 sm:px-0 mx-auto';
  const dockInnerWidth = 'chess-hud-match-width mx-auto';

  return (
    <div className="min-h-[100dvh] chess-room-shell bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors duration-200">
      {/* Studio Header Bar (matches GameRoomClient) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md shrink-0">
        <div className="max-w-[1280px] w-full mx-auto px-2 sm:px-5 py-1 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => router.push('/history')}
              className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] text-[var(--text-muted)] hover:text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer shrink-0"
              title="Back to History"
              aria-label="Back to History"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <OurChessMark className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-extrabold text-xs sm:text-sm tracking-tight truncate">
                Replay #{replay.roomId}
              </span>
              <span
                className={`text-[10px] sm:text-xs font-black uppercase px-2 sm:px-2.5 py-0.5 rounded-full border shrink-0 ${outcomeBadge.cls}`}
              >
                {outcomeBadge.label}
              </span>
              <span className="max-sm:hidden text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--text-muted)] shrink-0">
                {
                  RATING_CATEGORY_META[
                    replay.category || getCategoryForTimeControl(replay.timeControl)
                  ].label
                }{' '}
                · {replay.isRated ? 'Rated' : replay.casualReason === 'vs Guest' ? 'Casual' : 'Unrated'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFlipped((prev) => !prev)}
              title="Flip Board"
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-bold text-[var(--text)] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span className="hidden sm:inline">Flip</span>
            </button>

            {replay.pgn && (
              <button
                type="button"
                onClick={handleCopyPgn}
                title="Copy PGN"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-bold text-[var(--text)] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedPgn ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="hidden sm:inline text-emerald-500">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                    <span className="hidden sm:inline">PGN</span>
                  </>
                )}
              </button>
            )}

            <SoundToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Replay Stage: Identical responsive proportions to live GameRoomClient */}
      <main className="flex-1 min-h-0 w-full max-w-[1260px] mx-auto flex flex-col min-[900px]:grid min-[900px]:grid-cols-[auto_325px] lg:grid-cols-[auto_365px] xl:grid-cols-[auto_395px] min-[900px]:justify-center min-[900px]:items-center min-[900px]:gap-5 lg:gap-7 min-[900px]:px-5 min-[900px]:py-2">
        {/* Mobile Top Clickable Move Strip */}
        <MobileMoveStrip
          moves={moveHistory}
          activeMoveIndex={reviewMoveIndex}
          onSelectMove={handleSelectMove}
          onJumpToLive={handleJumpToEnd}
          endLabel="Final"
        />

        {/* Hero Chessboard */}
        <div className="order-2 my-1 sm:my-1.5 min-[900px]:my-0 min-[900px]:order-1 min-[900px]:col-start-1 flex items-center justify-center shrink-0">
          <ChessBoardContainer
            fen={displayedFen}
            playerColor={orientation}
            isCheck={displayedBoardStatus.isCheck}
            isGameActive={false}
            turn={displayedBoardStatus.turn}
            lastMove={displayedLastMove}
            isReviewing={isReviewing}
            reviewLabel={reviewLabel}
            reviewActionLabel="Final"
            onJumpToLive={handleJumpToEnd}
            possibleMoves={EMPTY_POSSIBLE_MOVES}
            selectedSquare={null}
            onPieceDrop={NOOP_PIECE_DROP}
            onSquareClick={NOOP_SQUARE_CLICK}
            enable3DCapture={false}
          />
        </div>

        {/* Studio Sidebar / Mobile HUD */}
        <div className="contents chess-studio-sidebar min-[900px]:flex min-[900px]:flex-col min-[900px]:order-2 min-[900px]:col-start-2 min-[900px]:bg-[var(--surface)] min-[900px]:border min-[900px]:border-[var(--border)] min-[900px]:rounded-2xl min-[900px]:overflow-hidden min-[900px]:shadow-md">
          {/* Top Player Slot */}
          <div
            className={`order-1 mt-auto min-[900px]:mt-0 min-[900px]:order-1 min-[900px]:border-b min-[900px]:border-[var(--border)] flex flex-col gap-1 shrink-0 ${cardAlignWidth}`}
          >
            <PlayerCard
              isReplay
              username={topPlayer.username}
              eloRating={topPlayer.eloRating}
              eloDelta={replay.isRated ? topPlayer.eloDelta : null}
              replayRightBadge={
                winnerColor === topColor ? 'Winner' : undefined
              }
              replaySubtext={`${topColor === 'w' ? 'White' : 'Black'} · ${replay.timeControl.label}`}
              isTurn={displayedBoardStatus.turn === topColor && effectiveIdx < timeline.length - 1}
              isInCheck={displayedBoardStatus.isCheck && displayedBoardStatus.turn === topColor}
              color={topColor}
              timeInSeconds={replay.timeControl.timeInSeconds}
              captured={currentCaptured[topColor]}
              opponentCaptured={currentCaptured[bottomColor]}
            />
            <div className="hidden min-[900px]:block min-[900px]:px-2.5 min-[900px]:empty:hidden">
              <CapturedPiecesTray
                captured={currentCaptured[topColor]}
                color={topColor}
                opponentCaptured={currentCaptured[bottomColor]}
              />
            </div>
          </div>

          {/* Center Move Sheet (Desktop/Laptop) */}
          <div className="hidden min-[900px]:flex min-[900px]:flex-col min-[900px]:flex-1 min-[900px]:min-h-0 min-[900px]:order-2">
            <MoveHistoryPanel
              moves={moveHistory}
              gameStatus={replay.status}
              activePlayerColor={displayedBoardStatus.turn}
              userRole={replay.perspective}
              activeMoveIndex={reviewMoveIndex}
              onSelectMove={handleSelectMove}
              onFirst={handleStepFirst}
              onBack={handleStepBack}
              onForward={handleStepForward}
              onLive={handleJumpToEnd}
              endLabel="Final"
              customStatusText={replay.reason || replay.status}
            />
          </div>

          {/* Replay Playback Controls Deck */}
          <div className="order-4 min-[900px]:order-3 w-full bg-[var(--surface)]/95 min-[900px]:bg-[var(--bg)]/45 backdrop-blur-md min-[900px]:backdrop-blur-none border-t border-[var(--border)] px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-5 min-[900px]:p-3 shrink-0">
            <div className={`flex flex-col gap-2 ${dockInnerWidth}`}>
              {/* Mobile Row: Scrubber + Play/Pause */}
              <div className="flex items-center gap-1.5 min-[900px]:hidden">
                <div className="flex-1 min-w-0">
                  <MoveNavToolbar
                    totalMoves={moveHistory.length}
                    activeMoveIndex={reviewMoveIndex}
                    onFirst={handleStepFirst}
                    onBack={handleStepBack}
                    onForward={handleStepForward}
                    onLive={handleJumpToEnd}
                    variant="mobile"
                    endLabel="Final"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleToggleAutoPlay}
                  className="h-[34px] px-3 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-black text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {isAutoPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Auto</span>
                    </>
                  )}
                </button>
              </div>

              {/* Desktop Replay Controls & Match Meta */}
              <div className="hidden min-[900px]:flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--text-muted)] px-0.5">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Trophy className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                    <span className="truncate font-bold text-[var(--text)]">
                      {replay.reason || replay.status}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3" />
                    {formatDuration(replay.durationSeconds)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleAutoPlay}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isAutoPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-current" />
                        <span>Pause Replay</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>
                          {effectiveIdx >= timeline.length - 1 ? 'Replay From Start' : 'Auto Play'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPlaySpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1))
                    }
                    title="Playback speed"
                    className="px-2.5 py-2 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-mono font-extrabold text-[var(--text)] cursor-pointer transition-colors shrink-0"
                  >
                    {playSpeed}x
                  </button>

                  <button
                    type="button"
                    onClick={handleStepFirst}
                    title="Jump to start"
                    className="p-2 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Player Slot */}
          <div
            className={`order-3 mb-auto min-[900px]:mb-0 min-[900px]:order-4 min-[900px]:border-t min-[900px]:border-[var(--border)] shrink-0 ${cardAlignWidth}`}
          >
            <div className="hidden min-[900px]:block min-[900px]:px-2.5 min-[900px]:empty:hidden">
              <CapturedPiecesTray
                captured={currentCaptured[bottomColor]}
                color={bottomColor}
                opponentCaptured={currentCaptured[topColor]}
              />
            </div>
            <PlayerCard
              isReplay
              username={bottomPlayer.username}
              eloRating={bottomPlayer.eloRating}
              eloDelta={replay.isRated ? bottomPlayer.eloDelta : null}
              replayRightBadge={
                winnerColor === bottomColor ? 'Winner' : undefined
              }
              replaySubtext={`${bottomColor === 'w' ? 'White' : 'Black'} · ${replay.timeControl.label}`}
              isTurn={displayedBoardStatus.turn === bottomColor && effectiveIdx < timeline.length - 1}
              isInCheck={displayedBoardStatus.isCheck && displayedBoardStatus.turn === bottomColor}
              color={bottomColor}
              timeInSeconds={replay.timeControl.timeInSeconds}
              captured={currentCaptured[bottomColor]}
              opponentCaptured={currentCaptured[topColor]}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
