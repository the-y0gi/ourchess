'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Chess, type Square } from 'chess.js';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowUpDown,
  BarChart3,
  Check,
  Clock,
  Copy,
  ListOrdered,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  X,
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
import {
  analyzeFullMatchWithStockfish,
  cpToWhiteWinPercent,
  winPercentForSide,
  type AnalyzeGameProgress,
} from '@/lib/analysis/coachEngine';
import { scoreToWhiteCp, StockfishAnalyzerClient } from '@/lib/analysis/stockfishWorker';
import {
  CLASSIFICATION_META,
  type EngineLine,
  type MatchAnalysisReport,
} from '@/lib/analysis/types';
import { EvalBar } from '@/components/analysis/EvalBar';
import {
  AnalysisCoachPanel,
  type AnalysisPanelTab,
  type DrillMistakeItem,
} from '@/components/analysis/AnalysisCoachPanel';

const EMPTY_POSSIBLE_MOVES: string[] = [];

const formatDuration = (seconds: number): string => {
  if (!seconds || seconds < 1) return '<1m';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

interface ExploreStep {
  fen: string;
  san: string;
  from: string;
  to: string;
}

export function ReplayRoomClient({ matchId }: { matchId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoAnalyzeRequested = searchParams?.get('analyze') === '1';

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

  // Post-Game Deep Analysis State
  const [analysis, setAnalysis] = useState<MatchAnalysisReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState<AnalyzeGameProgress | null>(null);
  const [showAnalysisPanel, setShowAnalysisPanel] = useState(false);
  const [analysisTab, setAnalysisTab] = useState<AnalysisPanelTab>('coach');
  const [sidebarView, setSidebarView] = useState<'moves' | 'analysis'>('moves');

  // Sandbox "What-If" Interactive Exploration State
  const [exploreSteps, setExploreSteps] = useState<ExploreStep[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [exploreEval, setExploreEval] = useState<{
    lines: EngineLine[];
    evalCp: number;
    mate: number | null;
    depth: number;
    searching: boolean;
  } | null>(null);

  // Interactive Drill Mode ("Retry Mistakes") State
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState<{
    type: 'idle' | 'success' | 'retry' | 'revealed';
    message: string;
  }>({ type: 'idle', message: '' });
  const [drillShowHint, setDrillShowHint] = useState(false);

  const batchAbortRef = useRef<AbortController | null>(null);
  const liveClientRef = useRef<StockfishAnalyzerClient | null>(null);
  const liveAbortRef = useRef<AbortController | null>(null);
  const autoStartTriggeredRef = useRef(false);

  useEffect(() => {
    if (!isSessionResolved || !isAuthenticated || !isAuthReady || !token || !matchId) return;

    const controller = new AbortController();
    const fetchReplay = async (attempt = 0) => {
      try {
        const res = await fetch(
          `${BACKEND_URL}/api/games/${encodeURIComponent(matchId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
            signal: controller.signal,
          }
        );
        if (res.status === 404 && autoAnalyzeRequested && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 650));
          if (!controller.signal.aborted) {
            await fetchReplay(attempt + 1);
          }
          return;
        }
        const json = (await res.json()) as {
          data?: MatchReplayDetail;
          message?: string;
        };
        if (controller.signal.aborted) return;
        if (!res.ok || !json?.data) {
          throw new Error(json?.message || 'Match replay not found.');
        }
        setReplay(json.data);
        if (json.data.analysis) {
          setAnalysis(json.data.analysis);
          if (autoAnalyzeRequested) {
            setShowAnalysisPanel(true);
            setSidebarView('analysis');
          }
        }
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
  }, [isSessionResolved, isAuthenticated, isAuthReady, token, matchId, autoAnalyzeRequested]);

  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
      liveAbortRef.current?.abort();
      liveClientRef.current?.terminate();
    };
  }, []);

  const timeline = useMemo(
    () => buildTimelineFromMoves(replay?.moves || []),
    [replay?.moves]
  );
  const stepSnapshots = useMemo(
    () => buildReplayStepSnapshots(replay?.moves || []),
    [replay?.moves]
  );
  const moveHistory = useMemo(() => timeline.map((m) => m.san), [timeline]);

  const effectiveIdx =
    timeline.length === 0
      ? -1
      : reviewMoveIndex === null
      ? timeline.length - 1
      : Math.min(timeline.length - 1, Math.max(-1, reviewMoveIndex));

  const currentEntry = effectiveIdx >= 0 ? timeline[effectiveIdx] || null : null;
  const replayFen =
    timeline.length === 0
      ? replay?.fen || STARTING_FEN
      : effectiveIdx === -1
      ? STARTING_FEN
      : currentEntry?.fen || replay?.fen || STARTING_FEN;

  const basePerspective: 'w' | 'b' = replay?.perspective === 'b' ? 'b' : 'w';

  // Drill Mistakes ordered chronologically for the logged-in player
  const drillMistakes = useMemo<DrillMistakeItem[]>(() => {
    if (!analysis) return [];
    const severe = analysis.moves.filter(
      (m) =>
        m.color === basePerspective &&
        (m.classification === 'blunder' ||
          m.classification === 'miss' ||
          m.classification === 'mistake')
    );
    const list =
      severe.length > 0
        ? severe
        : analysis.moves.filter(
            (m) => m.color === basePerspective && m.classification === 'inaccuracy'
          );
    return list.map((move) => ({ move }));
  }, [analysis, basePerspective]);

  const isInDrillMode = Boolean(analysis && showAnalysisPanel && analysisTab === 'practice');
  const activeDrillItem = isInDrillMode ? drillMistakes[drillIndex] || null : null;
  const isExploring = exploreSteps.length > 0;

  const displayedFen = useMemo(() => {
    if (isExploring) {
      return exploreSteps[exploreSteps.length - 1].fen;
    }
    if (activeDrillItem) {
      return activeDrillItem.move.fenBefore;
    }
    return replayFen;
  }, [isExploring, exploreSteps, activeDrillItem, replayFen]);

  const displayedLastMove = useMemo(() => {
    if (isExploring) {
      const last = exploreSteps[exploreSteps.length - 1];
      return { from: last.from, to: last.to };
    }
    if (activeDrillItem) {
      return null;
    }
    return effectiveIdx >= 0 && currentEntry
      ? { from: currentEntry.from, to: currentEntry.to }
      : null;
  }, [isExploring, exploreSteps, activeDrillItem, effectiveIdx, currentEntry]);

  const isReviewing =
    !isExploring &&
    !activeDrillItem &&
    timeline.length > 0 &&
    reviewMoveIndex !== null &&
    reviewMoveIndex < timeline.length - 1;

  const displayedBoardStatus = useMemo(
    () => inspectFenStatus(displayedFen),
    [displayedFen]
  );

  // Legal possible move highlights when clicking squares during What-If Exploration or Drill
  const interactivePossibleMoves = useMemo(() => {
    if (!selectedSquare) return EMPTY_POSSIBLE_MOVES;
    if (!analysis || (!showAnalysisPanel && sidebarView !== 'analysis')) {
      return EMPTY_POSSIBLE_MOVES;
    }
    try {
      const chess = new Chess(displayedFen);
      const legal = chess.moves({ square: selectedSquare, verbose: true });
      return legal.map((m) => m.to);
    } catch {
      return EMPTY_POSSIBLE_MOVES;
    }
  }, [selectedSquare, analysis, showAnalysisPanel, sidebarView, displayedFen]);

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

  const clearExplore = useCallback(() => {
    liveAbortRef.current?.abort();
    setExploreSteps([]);
    setExploreEval(null);
    setSelectedSquare(null);
  }, []);

  const handleSelectMove = useCallback(
    (index: number) => {
      setIsAutoPlaying(false);
      clearExplore();
      if (analysisTab === 'practice') setAnalysisTab('coach');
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
    [timeline.length, playSoundForMoveIndex, clearExplore, analysisTab]
  );

  const handleStepFirst = useCallback(() => {
    setIsAutoPlaying(false);
    clearExplore();
    if (timeline.length === 0) return;
    setReviewMoveIndex(-1);
  }, [timeline.length, clearExplore]);

  const handleStepBack = useCallback(() => {
    setIsAutoPlaying(false);
    if (isExploring) {
      liveAbortRef.current?.abort();
      setExploreSteps((prev) => prev.slice(0, -1));
      setExploreEval(null);
      setSelectedSquare(null);
      return;
    }
    if (timeline.length === 0) return;
    setReviewMoveIndex((curr) => {
      if (curr === null) {
        return timeline.length >= 2 ? timeline.length - 2 : -1;
      }
      return Math.max(-1, curr - 1);
    });
  }, [timeline.length, isExploring]);

  const effectiveIdxRef = useRef(effectiveIdx);
  useEffect(() => {
    effectiveIdxRef.current = effectiveIdx;
  }, [effectiveIdx]);

  const handleStepForward = useCallback(() => {
    setIsAutoPlaying(false);
    clearExplore();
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
  }, [timeline.length, playSoundForMoveIndex, clearExplore]);

  const handleJumpToEnd = useCallback(() => {
    setIsAutoPlaying(false);
    clearExplore();
    setReviewMoveIndex(null);
  }, [clearExplore]);

  const handleToggleAutoPlay = useCallback(() => {
    if (timeline.length === 0) return;
    clearExplore();
    soundsRef.current.unlockAudio();
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      return;
    }
    if (reviewMoveIndex === null || reviewMoveIndex >= timeline.length - 1) {
      setReviewMoveIndex(-1);
    }
    setIsAutoPlaying(true);
  }, [timeline.length, isAutoPlaying, reviewMoveIndex, clearExplore]);

  // Run Live Stockfish evaluation whenever user enters or steps inside Sandbox "What-If" mode
  const runLiveSandboxEval = useCallback(async (fen: string) => {
    liveAbortRef.current?.abort();
    const controller = new AbortController();
    liveAbortRef.current = controller;

    if (!liveClientRef.current) {
      liveClientRef.current = new StockfishAnalyzerClient();
    }

    setExploreEval((prev) => ({
      lines: prev?.lines || [],
      evalCp: prev?.evalCp ?? 0,
      mate: prev?.mate ?? null,
      depth: 0,
      searching: true,
    }));

    try {
      const result = await liveClientRef.current.analyzePosition(fen, {
        depth: 14,
        multiPv: 3,
        moveTimeMs: 950,
        signal: controller.signal,
        onUpdate: (lines, currentDepth) => {
          if (controller.signal.aborted) return;
          const p = lines[0];
          setExploreEval({
            lines,
            evalCp: scoreToWhiteCp(p?.cp ?? null, p?.mate ?? null),
            mate: p?.mate ?? null,
            depth: currentDepth,
            searching: true,
          });
        },
      });
      if (!controller.signal.aborted) {
        setExploreEval({
          lines: result.lines,
          evalCp: result.evalCp,
          mate: result.mate,
          depth: result.depth,
          searching: false,
        });
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setExploreEval((prev) => (prev ? { ...prev, searching: false } : null));
      }
    }
  }, []);

  const persistAnalysisToBackend = useCallback(
    async (report: MatchAnalysisReport) => {
      if (!token || !matchId) return;
      try {
        await fetch(`${BACKEND_URL}/api/games/${encodeURIComponent(matchId)}/analysis`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ analysis: report }),
        });
      } catch {
        // Non-blocking DB cache save; report remains active locally
      }
    },
    [token, matchId]
  );

  const handleStartAnalysis = useCallback(
    async (targetDepth = 12) => {
      if (!replay?.moves?.length || isAnalyzing) return;
      batchAbortRef.current?.abort();
      const controller = new AbortController();
      batchAbortRef.current = controller;

      setIsAutoPlaying(false);
      clearExplore();
      setIsAnalyzing(true);
      setAnalyzeProgress({ completed: 0, total: replay.moves.length });
      setShowAnalysisPanel(true);
      setSidebarView('analysis');
      setAnalysisTab('coach');

      try {
        const winnerColor: 'w' | 'b' | null =
          replay.userOutcome === 'draw'
            ? null
            : replay.userOutcome === 'win'
            ? replay.perspective
            : replay.perspective === 'w'
            ? 'b'
            : 'w';

        const report = await analyzeFullMatchWithStockfish({
          moves: replay.moves,
          whiteElo: replay.whitePlayer?.eloRating ?? 800,
          blackElo: replay.blackPlayer?.eloRating ?? 800,
          winnerColor,
          depth: targetDepth,
          signal: controller.signal,
          onProgress: (p) => {
            if (!controller.signal.aborted) {
              setAnalyzeProgress(p);
            }
          },
        });

        if (controller.signal.aborted) return;
        setAnalysis(report);
        setShowAnalysisPanel(true);
        setSidebarView('analysis');
        toast.success('Deep Stockfish analysis complete!');
        void persistAnalysisToBackend(report);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          toast.error('Could not complete Stockfish analysis. Please try again.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsAnalyzing(false);
          setAnalyzeProgress(null);
        }
      }
    },
    [replay, isAnalyzing, clearExplore, persistAnalysisToBackend]
  );

  const handleCancelAnalysis = useCallback(() => {
    batchAbortRef.current?.abort();
    setIsAnalyzing(false);
    setAnalyzeProgress(null);
  }, []);

  // Auto-run analysis when navigated from Game Over "Analyze Match" (?analyze=1) and uncached
  useEffect(() => {
    if (
      autoAnalyzeRequested &&
      replay &&
      !replay.analysis &&
      !analysis &&
      !isAnalyzing &&
      !autoStartTriggeredRef.current &&
      replay.moves?.length > 0
    ) {
      autoStartTriggeredRef.current = true;
      const timer = setTimeout(() => {
        void handleStartAnalysis(12);
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [autoAnalyzeRequested, replay, analysis, isAnalyzing, handleStartAnalysis]);

  // Auto-playback interval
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

  // Keyboard shortcuts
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

  // Interactive What-If / Drill Board Handlers
  const attemptInteractiveMove = useCallback(
    (from: Square, to: Square, promotion = 'q'): boolean => {
      if (!analysis || (!showAnalysisPanel && sidebarView !== 'analysis')) return false;
      soundsRef.current.unlockAudio();

      // Drill Mode ("Retry Mistakes"): grade candidate move against Stockfish best & top lines!
      if (activeDrillItem) {
        const sim = new Chess(activeDrillItem.move.fenBefore);
        try {
          const played = sim.move({ from, to, promotion });
          if (!played) return false;
          const playedUci = `${played.from}${played.to}${played.promotion || ''}`;
          const targetMove = activeDrillItem.move;
          const isExactBest =
            playedUci === targetMove.bestMoveUci ||
            playedUci.slice(0, 4) === targetMove.bestMoveUci.slice(0, 4);

          const matchedLine = targetMove.topLines.find(
            (l) => l.firstMoveUci === playedUci || l.firstMoveUci.slice(0, 4) === playedUci.slice(0, 4)
          );
          const beforeMoverWin = winPercentForSide(
            targetMove.winPctBefore,
            targetMove.color
          );
          const matchedLineWhiteWin = matchedLine
            ? cpToWhiteWinPercent(scoreToWhiteCp(matchedLine.cp, matchedLine.mate), matchedLine.mate)
            : null;
          const matchedWinLoss =
            matchedLineWhiteWin !== null
              ? beforeMoverWin - winPercentForSide(matchedLineWhiteWin, targetMove.color)
              : 99;

          setSelectedSquare(null);
          if (isExactBest || matchedWinLoss <= 2.5) {
            soundsRef.current.playCheck();
            setDrillFeedback({
              type: 'success',
              message: `Nailed it! ${played.san} holds the advantage cleanly (Engine best: ${targetMove.bestMoveSan}).`,
            });
            return false; // Keep puzzle reset cleanly while showing green solved arrow!
          }
          setDrillFeedback({
            type: 'retry',
            message: `${played.san} misses the cleanest shot. Scan forcing checks, captures, or threats!`,
          });
          return false;
        } catch {
          return false;
        }
      }

      // What-If Sandbox Variation Exploration
      const sim = new Chess(displayedFen);
      try {
        const moveObj = sim.move({ from, to, promotion });
        if (!moveObj) return false;

        if (sim.isCheckmate()) soundsRef.current.playCheckmate();
        else if (sim.isCheck()) soundsRef.current.playCheck();
        else if (moveObj.captured) soundsRef.current.playCapture();
        else soundsRef.current.playMove();

        const nextFen = sim.fen();
        setSelectedSquare(null);
        setExploreSteps((prev) => [
          ...prev,
          { fen: nextFen, san: moveObj.san, from: moveObj.from, to: moveObj.to },
        ]);
        void runLiveSandboxEval(nextFen);
        return true;
      } catch {
        return false;
      }
    },
    [analysis, showAnalysisPanel, sidebarView, activeDrillItem, displayedFen, runLiveSandboxEval]
  );

  const handleBoardPieceDrop = useCallback(
    (sourceSquare: Square, targetSquare: Square, piece: string) => {
      const promo =
        piece.toLowerCase().endsWith('p') && (targetSquare[1] === '8' || targetSquare[1] === '1')
          ? 'q'
          : undefined;
      return attemptInteractiveMove(sourceSquare, targetSquare, promo);
    },
    [attemptInteractiveMove]
  );

  const handleBoardSquareClick = useCallback(
    (square: Square) => {
      if (!analysis || (!showAnalysisPanel && sidebarView !== 'analysis')) return;
      if (selectedSquare && interactivePossibleMoves.includes(square)) {
        attemptInteractiveMove(selectedSquare, square, 'q');
        return;
      }
      const board = new Chess(displayedFen);
      const pieceOnSq = board.get(square);
      if (pieceOnSq && pieceOnSq.color === board.turn()) {
        setSelectedSquare((prev) => (prev === square ? null : square));
      } else {
        setSelectedSquare(null);
      }
    },
    [
      analysis,
      showAnalysisPanel,
      sidebarView,
      selectedSquare,
      interactivePossibleMoves,
      attemptInteractiveMove,
      displayedFen,
    ]
  );

  const handlePlaySandboxUci = useCallback(
    (uci: string) => {
      if (!uci || uci.length < 4 || analysisTab !== 'coach') return;
      clearExplore();
      if (effectiveIdx >= 0 && analysis) {
        const targetMove = analysis.moves[effectiveIdx];
        if (targetMove) {
          const sim = new Chess(targetMove.fenBefore);
          try {
            const moveObj = sim.move({
              from: uci.slice(0, 2),
              to: uci.slice(2, 4),
              promotion: uci.length > 4 ? uci[4] : undefined,
            });
            if (moveObj) {
              const nextFen = sim.fen();
              setReviewMoveIndex(effectiveIdx - 1);
              setExploreSteps([
                { fen: nextFen, san: moveObj.san, from: moveObj.from, to: moveObj.to },
              ]);
              void runLiveSandboxEval(nextFen);
            }
          } catch {
            // Ignore malformed engine UCI preview
          }
        }
      }
    },
    [clearExplore, effectiveIdx, analysis, analysisTab, runLiveSandboxEval]
  );

  const activeAnalyzedMove =
    analysis && !isExploring && !activeDrillItem && effectiveIdx >= 0
      ? analysis.moves[effectiveIdx] || null
      : null;

  // Build move classification icons for algebraic notation log
  const moveBadges = useMemo(() => {
    if (!analysis) return undefined;
    const map: Record<
      number,
      { classification: MatchAnalysisReport['moves'][number]['classification']; textClass: string }
    > = {};
    for (const m of analysis.moves) {
      if (m.classification === 'good' || m.classification === 'excellent') continue;
      const meta = CLASSIFICATION_META[m.classification];
      map[m.ply] = { classification: m.classification, textClass: meta.textClass };
    }
    return map;
  }, [analysis]);

  // Eval Bar values for active position
  const activeEvalState = useMemo(() => {
    if (isExploring && exploreEval) {
      return { cp: exploreEval.evalCp, mate: exploreEval.mate };
    }
    if (activeDrillItem) {
      return {
        cp: activeDrillItem.move.evalBeforeCp,
        mate: activeDrillItem.move.mateBefore,
      };
    }
    if (activeAnalyzedMove) {
      return {
        cp: activeAnalyzedMove.evalAfterCp,
        mate: activeAnalyzedMove.mateAfter,
      };
    }
    if (analysis && effectiveIdx === -1 && analysis.moves[0]) {
      return {
        cp: analysis.moves[0].evalBeforeCp,
        mate: analysis.moves[0].mateBefore,
      };
    }
    return { cp: 0, mate: null };
  }, [isExploring, exploreEval, activeDrillItem, activeAnalyzedMove, analysis, effectiveIdx]);

  // Board arrows (Best Move arrow on mistakes/inaccuracies/drills + Sandbox reply)
  const boardArrows = useMemo(() => {
    const list: Array<{ startSquare: string; endSquare: string; color: string }> = [];
    const exploreBestUci = exploreEval?.lines?.[0]?.firstMoveUci;
    if (isExploring && exploreBestUci && exploreBestUci.length >= 4) {
      list.push({
        startSquare: exploreBestUci.slice(0, 2),
        endSquare: exploreBestUci.slice(2, 4),
        color: '#3b82f6',
      });
      return list;
    }
    if (activeDrillItem) {
      if (
        drillFeedback.type === 'success' ||
        drillFeedback.type === 'revealed'
      ) {
        const uci = activeDrillItem.move.bestMoveUci;
        if (uci.length >= 4) {
          list.push({
            startSquare: uci.slice(0, 2),
            endSquare: uci.slice(2, 4),
            color: '#10b981',
          });
        }
      }
      return list;
    }
    if (
      activeAnalyzedMove &&
      activeAnalyzedMove.bestMoveUci.length >= 4 &&
      activeAnalyzedMove.bestMoveUci.slice(0, 4) !==
        `${activeAnalyzedMove.from}${activeAnalyzedMove.to}`
    ) {
      const showArrow =
        activeAnalyzedMove.classification === 'inaccuracy' ||
        activeAnalyzedMove.classification === 'mistake' ||
        activeAnalyzedMove.classification === 'miss' ||
        activeAnalyzedMove.classification === 'blunder';
      if (showArrow) {
        list.push({
          startSquare: activeAnalyzedMove.bestMoveUci.slice(0, 2),
          endSquare: activeAnalyzedMove.bestMoveUci.slice(2, 4),
          color: '#10b981',
        });
      }
    }
    return list;
  }, [isExploring, exploreEval, activeDrillItem, drillFeedback.type, activeAnalyzedMove]);

  // Square corner badge for active move classification & drill hints
  const squareBadge = useMemo(() => {
    if (!activeAnalyzedMove || !analysis) return null;
    const meta = CLASSIFICATION_META[activeAnalyzedMove.classification];
    return {
      square: activeAnalyzedMove.to,
      classification: activeAnalyzedMove.classification,
      bgColor: meta.badgeBg,
      label: meta.label,
    };
  }, [activeAnalyzedMove, analysis]);

  const extraSquareStyles = useMemo(() => {
    if (activeDrillItem && drillShowHint && activeDrillItem.move.bestMoveUci.length >= 2) {
      const origin = activeDrillItem.move.bestMoveUci.slice(0, 2);
      return {
        [origin]: {
          backgroundColor: 'rgba(212, 255, 0, 0.45)',
          boxShadow: 'inset 0 0 0 2px #d4ff00',
        },
      };
    }
    return undefined;
  }, [activeDrillItem, drillShowHint]);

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
          <h1 className="text-xl font-black">Sign in for Replay &amp; Deep Analysis</h1>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Match replays and deep Stockfish game reviews are exclusive to signed-in Google accounts.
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

  const reviewLabel = isExploring
    ? 'What-If Exploration'
    : activeDrillItem
    ? `Practice Mistake (${drillIndex + 1}/${drillMistakes.length})`
    : !isReviewing
    ? undefined
    : reviewMoveIndex === -1
    ? 'Opening Board'
    : `Move ${reviewMoveIndex! + 1}/${timeline.length}${
        currentEntry ? ` • ${currentEntry.san}` : ''
      }`;

  const cardAlignWidth = 'chess-hud-match-width px-2 sm:px-0 mx-auto';
  const dockInnerWidth = 'chess-hud-match-width mx-auto';
  const analysisPanelOpen = Boolean(analysis && showAnalysisPanel);

  const renderCoachPanel = () =>
    analysis ? (
      <AnalysisCoachPanel
        report={analysis}
        activeMove={activeAnalyzedMove}
        activePly={effectiveIdx}
        perspective={basePerspective}
        whiteName={whiteInfo.username}
        blackName={blackInfo.username}
        tab={analysisTab}
        onTabChange={(nextTab) => {
          clearExplore();
          setAnalysisTab(nextTab);
          if (nextTab === 'practice') {
            setDrillIndex(0);
            setDrillFeedback({ type: 'idle', message: '' });
            setDrillShowHint(false);
          }
        }}
        onSelectPly={(ply) => handleSelectMove(ply)}
        isExploring={isExploring}
        exploreSanPath={exploreSteps.map((s) => s.san)}
        exploreEval={exploreEval}
        onResetExplore={clearExplore}
        onPlaySandboxUci={handlePlaySandboxUci}
        drillMistakes={drillMistakes}
        drillIndex={drillIndex}
        drillFeedback={drillFeedback}
        drillShowHint={drillShowHint}
        onStartDrillAt={(idx) => {
          setDrillIndex(idx);
          setDrillFeedback({ type: 'idle', message: '' });
          setDrillShowHint(false);
        }}
        onDrillHint={() => setDrillShowHint(true)}
        onDrillReveal={() => {
          if (!activeDrillItem) return;
          setDrillFeedback({
            type: 'revealed',
            message: `Best move was ${activeDrillItem.move.bestMoveSan}: ${activeDrillItem.move.coachExplanation}`,
          });
        }}
        onNextDrill={() => {
          if (drillMistakes.length === 0) return;
          setDrillIndex((prev) => (prev + 1) % drillMistakes.length);
          setDrillFeedback({ type: 'idle', message: '' });
          setDrillShowHint(false);
        }}
        onReanalyzeDeep={() => void handleStartAnalysis(16)}
        isReanalyzing={isAnalyzing}
      />
    ) : null;

  return (
    <div
      className={`min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors duration-200 ${
        analysisPanelOpen ? 'min-[900px]:h-[100dvh] min-[900px]:overflow-hidden' : 'chess-room-shell'
      }`}
    >
      {/* Studio Header Bar */}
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
                {analysis ? 'Analysis' : 'Replay'} #{replay.roomId}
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
            {/* Deep Stockfish Analysis Trigger / Progress */}
            {isAnalyzing ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/60 text-[11px] font-black text-[var(--lime-text)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>
                  {analyzeProgress
                    ? `${analyzeProgress.completed}/${analyzeProgress.total}`
                    : 'Starting...'}
                </span>
                <button
                  type="button"
                  onClick={handleCancelAnalysis}
                  title="Cancel analysis"
                  className="ml-0.5 p-0.5 rounded hover:bg-black/15 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : !analysis ? (
              replay.moves.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleStartAnalysis(12)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-[11px] shadow-xs cursor-pointer transition-colors"
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span className="max-[420px]:hidden">Analyze</span>
                  <span className="hidden sm:inline">Match</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  const next = !showAnalysisPanel;
                  setShowAnalysisPanel(next);
                  setSidebarView(next ? 'analysis' : 'moves');
                  if (!next) clearExplore();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition-colors ${
                  analysisPanelOpen
                    ? 'bg-[#d4ff00] text-zinc-950 border-[var(--lime-btn-border)]'
                    : 'bg-[var(--surface-hover)] text-[var(--text)] border-[var(--border)] hover:border-[var(--lime-btn-border)]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                <span>{analysisPanelOpen ? 'Coach On' : 'Review'}</span>
              </button>
            )}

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
                className="max-sm:hidden p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-bold text-[var(--text)] flex items-center gap-1.5 cursor-pointer transition-colors"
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

      {/* Main Replay & Analysis Stage */}
      <main className="flex-1 min-h-0 w-full max-w-[1260px] mx-auto flex flex-col min-[900px]:grid min-[900px]:grid-cols-[auto_335px] lg:grid-cols-[auto_380px] xl:grid-cols-[auto_410px] min-[900px]:justify-center min-[900px]:items-center min-[900px]:gap-5 lg:gap-7 min-[900px]:px-5 min-[900px]:py-2">
        {/* Mobile Top Clickable Move Strip */}
        <MobileMoveStrip
          moves={moveHistory}
          activeMoveIndex={reviewMoveIndex}
          onSelectMove={handleSelectMove}
          onJumpToLive={handleJumpToEnd}
          endLabel="Final"
        />

        {/* Hero Chessboard + Desktop Vertical Eval Bar */}
        <div className="order-2 my-1 sm:my-1.5 min-[900px]:my-0 min-[900px]:order-1 min-[900px]:col-start-1 flex flex-col min-[900px]:flex-row items-center justify-center gap-1.5 sm:gap-2.5 shrink-0">
          {analysis && (
            <>
              <div className="hidden min-[900px]:flex chess-studio-sidebar py-0.5">
                <EvalBar
                  evalCp={activeEvalState.cp}
                  mate={activeEvalState.mate}
                  orientation={orientation}
                  variant="vertical"
                />
              </div>
              <div className="min-[900px]:hidden chess-hud-match-width px-2 sm:px-0">
                <EvalBar
                  evalCp={activeEvalState.cp}
                  mate={activeEvalState.mate}
                  orientation={orientation}
                  variant="horizontal"
                />
              </div>
            </>
          )}

          <ChessBoardContainer
            fen={displayedFen}
            playerColor={orientation}
            isCheck={displayedBoardStatus.isCheck}
            isGameActive={false}
            turn={displayedBoardStatus.turn}
            lastMove={displayedLastMove}
            isReviewing={isReviewing}
            reviewLabel={reviewLabel}
            reviewActionLabel={isExploring ? 'Match' : 'Final'}
            onJumpToLive={isExploring ? clearExplore : handleJumpToEnd}
            possibleMoves={interactivePossibleMoves}
            selectedSquare={selectedSquare}
            onPieceDrop={handleBoardPieceDrop}
            onSquareClick={handleBoardSquareClick}
            enable3DCapture={false}
            boardArrows={boardArrows}
            squareBadge={squareBadge}
            extraSquareStyles={extraSquareStyles}
            allowInteractiveExplore={Boolean(analysis && (analysisPanelOpen || sidebarView === 'analysis'))}
            allowExploreColor={activeDrillItem ? activeDrillItem.move.color : 'both'}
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
                winnerColor === topColor
                  ? 'Winner'
                  : analysis
                  ? `${(topColor === 'w' ? analysis.white.overall : analysis.black.overall)}%`
                  : undefined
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

          {/* Center Panel (Desktop): Moves vs Deep Stockfish Coach Toggle */}
          <div className="hidden min-[900px]:flex min-[900px]:flex-col min-[900px]:flex-1 min-[900px]:min-h-0 min-[900px]:order-2">
            {analysis && (
              <div className="grid grid-cols-2 gap-1 p-1.5 border-b border-[var(--border)] bg-[var(--bg)]/60 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSidebarView('analysis');
                    setShowAnalysisPanel(true);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    sidebarView === 'analysis'
                      ? 'bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/50'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Analysis Coach</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSidebarView('moves');
                    if (analysisTab === 'practice') setAnalysisTab('coach');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    sidebarView === 'moves'
                      ? 'bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/50'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  <span>Move Sheet</span>
                </button>
              </div>
            )}

            {analysis && sidebarView === 'analysis' ? (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="flex-1 min-h-0">{renderCoachPanel()}</div>
                <MoveNavToolbar
                  totalMoves={moveHistory.length}
                  activeMoveIndex={reviewMoveIndex}
                  onFirst={handleStepFirst}
                  onBack={handleStepBack}
                  onForward={handleStepForward}
                  onLive={handleJumpToEnd}
                  variant="desktop"
                  endLabel="Final"
                />
              </div>
            ) : (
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
                moveBadges={moveBadges}
              />
            )}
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
                winnerColor === bottomColor
                  ? 'Winner'
                  : analysis
                  ? `${(bottomColor === 'w' ? analysis.white.overall : analysis.black.overall)}%`
                  : undefined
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

        {/* Mobile Scrollable Coach / Report / Practice Panel when Analysis Toggle is Active */}
        {analysisPanelOpen && analysis && (
          <div className="order-5 min-[900px]:hidden chess-hud-match-width px-2 pb-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-lg">
              {renderCoachPanel()}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
