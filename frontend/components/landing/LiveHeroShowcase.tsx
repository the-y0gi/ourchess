'use client';

import {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Chess, PieceSymbol, Square } from 'chess.js';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Flame,
  Lightbulb,
  Loader2,
  RotateCcw,
  Swords,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  NeoKing,
  NeoQueen,
  NeoRook,
  NeoBishop,
  NeoKnight,
  NeoPawn,
} from '@/components/board/NeoChessPieces';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { CURATED_PUZZLES, ChessPuzzle, pickRandomHardPuzzle } from '@/lib/puzzles/chessPuzzles';

interface LiveHeroShowcaseProps {
  username?: string;
  initialPuzzle?: ChessPuzzle;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS_WHITE_BOTTOM = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
const RANKS_BLACK_BOTTOM = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

const emptySubscribe = () => () => {};
const SERVER_STARTUP_PUZZLE: ChessPuzzle = CURATED_PUZZLES[0];
const CLIENT_STARTUP_PUZZLE: ChessPuzzle =
  typeof window !== 'undefined' ? pickRandomHardPuzzle() : SERVER_STARTUP_PUZZLE;
const getClientStartupPuzzle = () => CLIENT_STARTUP_PUZZLE;
const getServerStartupPuzzle = () => SERVER_STARTUP_PUZZLE;

interface BoardPieceItem {
  id: string;
  type: PieceSymbol;
  color: 'w' | 'b';
  sq: Square;
}

type PuzzleStatus = 'playing' | 'replying' | 'wrong' | 'solved';

interface PuzzleBoardState {
  puzzleId: string;
  batch: number;
  fen: string;
  pieces: BoardPieceItem[];
  solutionIndex: number;
  playedMoves: string[];
  lastMove: { from: Square; to: Square } | null;
  status: PuzzleStatus;
}

const createInitialBoardState = (puzzle: ChessPuzzle, batch: number): PuzzleBoardState => ({
  puzzleId: puzzle.id,
  batch,
  fen: puzzle.fen,
  pieces: buildPiecesFromFen(puzzle.fen, batch),
  solutionIndex: 0,
  playedMoves: [],
  lastMove: null,
  status: 'playing',
});

const buildPiecesFromFen = (fen: string, batchKey: number): BoardPieceItem[] => {
  const chess = new Chess(fen);
  const board = chess.board();
  const items: BoardPieceItem[] = [];
  let counter = 0;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell) {
        items.push({
          id: `${batchKey}-${counter++}`,
          type: cell.type,
          color: cell.color,
          sq: cell.square,
        });
      }
    }
  }
  return items;
};

const applyMoveToPieces = (
  prevPieces: BoardPieceItem[],
  move: { from: Square; to: Square; flags: string; color: 'w' | 'b'; promotion?: PieceSymbol }
): BoardPieceItem[] => {
  const epCapturedSq = move.flags.includes('e')
    ? (`${move.to[0]}${move.from[1]}` as Square)
    : null;

  let rookFrom: Square | null = null;
  let rookTo: Square | null = null;
  if (move.flags.includes('k')) {
    rookFrom = move.color === 'w' ? 'h1' : 'h8';
    rookTo = move.color === 'w' ? 'f1' : 'f8';
  } else if (move.flags.includes('q')) {
    rookFrom = move.color === 'w' ? 'a1' : 'a8';
    rookTo = move.color === 'w' ? 'd1' : 'd8';
  }

  return prevPieces
    .filter((p) => p.sq !== move.to && p.sq !== epCapturedSq)
    .map((p) => {
      if (p.sq === move.from) {
        return {
          ...p,
          sq: move.to,
          type: move.promotion ?? p.type,
        };
      }
      if (rookFrom && rookTo && p.sq === rookFrom) {
        return { ...p, sq: rookTo };
      }
      return p;
    });
};

const renderNeoPiece = (type: string, color: 'w' | 'b') => {
  switch (type) {
    case 'k':
      return <NeoKing color={color} />;
    case 'q':
      return <NeoQueen color={color} />;
    case 'r':
      return <NeoRook color={color} />;
    case 'b':
      return <NeoBishop color={color} />;
    case 'n':
      return <NeoKnight color={color} />;
    default:
      return <NeoPawn color={color} />;
  }
};

const formatMovePairs = (movesSan: string[], startSide: 'w' | 'b') => {
  const pairs: { moveNum: number; white?: string; black?: string }[] = [];
  if (movesSan.length === 0) return pairs;

  if (startSide === 'w') {
    for (let i = 0; i < movesSan.length; i += 2) {
      pairs.push({
        moveNum: Math.floor(i / 2) + 1,
        white: movesSan[i],
        black: movesSan[i + 1],
      });
    }
  } else {
    pairs.push({ moveNum: 1, white: '...', black: movesSan[0] });
    for (let i = 1; i < movesSan.length; i += 2) {
      pairs.push({
        moveNum: Math.floor((i + 1) / 2) + 1,
        white: movesSan[i],
        black: movesSan[i + 1],
      });
    }
  }
  return pairs;
};

export const LiveHeroShowcase = ({ initialPuzzle }: LiveHeroShowcaseProps) => {
  const { theme } = useTheme();
  const { isAuthenticated, user, recordPuzzleOutcome } = useAuth();
  const isDark = theme === 'dark';
  const darkSquareColor = isDark ? '#3a4152' : '#7c879b';
  const lightSquareColor = isDark ? '#838da3' : '#e3e7f0';

  const streak = isAuthenticated ? (user?.streak?.currentPuzzle ?? 0) : 0;
  const bestStreak = isAuthenticated ? (user?.streak?.bestPuzzle ?? 0) : 0;
  const totalPuzzlesSolved = isAuthenticated ? (user?.streak?.puzzlesSolved ?? 0) : 0;

  const startupPuzzle = useSyncExternalStore(
    emptySubscribe,
    getClientStartupPuzzle,
    getServerStartupPuzzle
  );

  const sounds = useSoundEffects();
  const replyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const batchCounterRef = useRef(1);
  const attemptFailedRef = useRef(false);
  const attemptSolvedRef = useRef(false);
  const lastRewardedPuzzleIdRef = useRef<string | null>(null);

  const [overridePuzzle, setOverridePuzzle] = useState<ChessPuzzle | null>(null);
  const activePuzzle = overridePuzzle ?? initialPuzzle ?? startupPuzzle;

  const [boardOverride, setBoardOverride] = useState<PuzzleBoardState | null>(null);
  const initialBoardState = useMemo(
    () => createInitialBoardState(activePuzzle, 1),
    [activePuzzle]
  );
  const boardState =
    boardOverride && boardOverride.puzzleId === activePuzzle.id
      ? boardOverride
      : initialBoardState;

  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(
    null
  );
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [failedThisPuzzle, setFailedThisPuzzle] = useState(false);

  const clearPendingTimers = useCallback(() => {
    if (replyTimeoutRef.current) {
      clearTimeout(replyTimeoutRef.current);
      replyTimeoutRef.current = null;
    }
    if (wrongTimeoutRef.current) {
      clearTimeout(wrongTimeoutRef.current);
      wrongTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const loadPuzzle = useCallback(
    (nextPuzzle: ChessPuzzle) => {
      clearPendingTimers();
      batchCounterRef.current += 1;
      const nextBatch = batchCounterRef.current;
      attemptFailedRef.current = false;
      attemptSolvedRef.current = false;

      setOverridePuzzle(nextPuzzle);
      setBoardOverride(createInitialBoardState(nextPuzzle, nextBatch));
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintLevel(0);
      setFailedThisPuzzle(false);
    },
    [clearPendingTimers]
  );

  const reportAbandonedAttemptIfNeeded = useCallback(() => {
    if (
      !isAuthenticated ||
      attemptFailedRef.current ||
      attemptSolvedRef.current ||
      boardState.status === 'solved' ||
      boardState.playedMoves.length === 0
    ) {
      return;
    }
    attemptFailedRef.current = true;
    void recordPuzzleOutcome(activePuzzle.id, 'failed');
  }, [
    isAuthenticated,
    boardState.status,
    boardState.playedMoves.length,
    recordPuzzleOutcome,
    activePuzzle.id,
  ]);

  const handleNextPuzzle = useCallback(() => {
    reportAbandonedAttemptIfNeeded();
    const next = pickRandomHardPuzzle([activePuzzle.id]);
    loadPuzzle(next);
    sounds.playMove(true);
  }, [reportAbandonedAttemptIfNeeded, activePuzzle.id, loadPuzzle, sounds]);

  const handleResetPuzzle = useCallback(() => {
    reportAbandonedAttemptIfNeeded();
    loadPuzzle(activePuzzle);
    sounds.playMove(true);
  }, [reportAbandonedAttemptIfNeeded, activePuzzle, loadPuzzle, sounds]);

  const game = useMemo(() => new Chess(boardState.fen), [boardState.fen]);
  const playerColor: 'w' | 'b' = useMemo(
    () => (activePuzzle.fen.split(' ')[1] === 'b' ? 'b' : 'w'),
    [activePuzzle.fen]
  );

  const orientedFiles = useMemo(
    () => (playerColor === 'w' ? FILES : [...FILES].reverse()),
    [playerColor]
  );
  const orientedRanks = useMemo(
    () => (playerColor === 'w' ? RANKS_WHITE_BOTTOM : RANKS_BLACK_BOTTOM),
    [playerColor]
  );

  const currentTurn = game.turn();
  const isCheck = game.isCheck();
  const isPlayerTurn = boardState.status === 'playing' && currentTurn === playerColor;

  const legalTargets = useMemo(() => {
    const map = new Map<string, { capture: boolean; isPromo: boolean }>();
    if (!selectedSquare || !isPlayerTurn) return map;

    const moves = game.moves({ square: selectedSquare, verbose: true });
    for (const m of moves) {
      const existing = map.get(m.to);
      map.set(m.to, {
        capture: Boolean(m.captured) || Boolean(existing?.capture),
        isPromo: Boolean(m.promotion) || Boolean(existing?.isPromo),
      });
    }
    return map;
  }, [game, selectedSquare, isPlayerTurn]);

  const expectedPlayerUci = activePuzzle.solution[boardState.solutionIndex] || '';
  const hintFromSq =
    hintLevel >= 1 && expectedPlayerUci ? (expectedPlayerUci.slice(0, 2) as Square) : null;
  const hintToSq =
    hintLevel >= 2 && expectedPlayerUci ? (expectedPlayerUci.slice(2, 4) as Square) : null;

  const recordFailureForLoggedIn = useCallback(() => {
    if (!isAuthenticated || attemptFailedRef.current) return;
    attemptFailedRef.current = true;
    void recordPuzzleOutcome(activePuzzle.id, 'failed');
  }, [isAuthenticated, recordPuzzleOutcome, activePuzzle.id]);

  const commitSolved = useCallback(
    (wasCleanSolve: boolean) => {
      sounds.playCheckmate(true);
      if (!isAuthenticated || attemptSolvedRef.current) return;
      attemptSolvedRef.current = true;

      if (lastRewardedPuzzleIdRef.current === activePuzzle.id) {
        return;
      }
      lastRewardedPuzzleIdRef.current = activePuzzle.id;
      void recordPuzzleOutcome(
        activePuzzle.id,
        wasCleanSolve ? 'solved_clean' : 'solved_assisted'
      );
    },
    [sounds, isAuthenticated, activePuzzle.id, recordPuzzleOutcome]
  );

  const executePlayerMove = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol) => {
      if (boardState.status !== 'playing') return;

      const snapshotState = boardState;
      const nextGame = new Chess(snapshotState.fen);
      let move;
      try {
        move = nextGame.move({ from, to, promotion });
      } catch {
        return;
      }
      if (!move) return;

      const playedUci = `${move.from}${move.to}${move.promotion || ''}`;
      const nextPieces = applyMoveToPieces(snapshotState.pieces, move);
      const nextPlayedMoves = [...snapshotState.playedMoves, move.san];
      const expectedUci = activePuzzle.solution[snapshotState.solutionIndex];

      // Accept expected solution move OR any immediate checkmate
      const isAlternateMate = nextGame.isCheckmate();
      const isCorrectMove = isAlternateMate || playedUci === expectedUci;

      setSelectedSquare(null);
      setPendingPromotion(null);

      if (!isCorrectMove) {
        setFailedThisPuzzle(true);
        recordFailureForLoggedIn();
        sounds.playMove(true);

        setBoardOverride({
          ...snapshotState,
          fen: nextGame.fen(),
          pieces: nextPieces,
          playedMoves: nextPlayedMoves,
          lastMove: { from, to },
          status: 'wrong',
        });

        wrongTimeoutRef.current = setTimeout(() => {
          wrongTimeoutRef.current = null;
          setBoardOverride((cur) => {
            if (!cur || cur.puzzleId !== snapshotState.puzzleId || cur.status !== 'wrong') {
              return cur;
            }
            return {
              ...snapshotState,
              status: 'playing',
            };
          });
        }, 560);
        return;
      }

      setHintLevel(0);
      const nextSolutionIdx = snapshotState.solutionIndex + 1;
      const isSolvedNow = isAlternateMate || nextSolutionIdx >= activePuzzle.solution.length;

      if (isSolvedNow) {
        setBoardOverride({
          ...snapshotState,
          fen: nextGame.fen(),
          pieces: nextPieces,
          solutionIndex: activePuzzle.solution.length,
          playedMoves: nextPlayedMoves,
          lastMove: { from, to },
          status: 'solved',
        });
        commitSolved(!failedThisPuzzle && hintLevel === 0);
        return;
      }

      if (nextGame.isCheck()) sounds.playCheck(true);
      else if (move.captured) sounds.playCapture(true);
      else sounds.playMove(true);

      const oppReplyUci = activePuzzle.solution[nextSolutionIdx];
      setBoardOverride({
        ...snapshotState,
        fen: nextGame.fen(),
        pieces: nextPieces,
        solutionIndex: nextSolutionIdx,
        playedMoves: nextPlayedMoves,
        lastMove: { from, to },
        status: 'replying',
      });

      const lockedPuzzleId = activePuzzle.id;
      const lockedBatch = snapshotState.batch;

      replyTimeoutRef.current = setTimeout(() => {
        replyTimeoutRef.current = null;
        const afterReplyGame = new Chess(nextGame.fen());
        let oppMove;
        try {
          oppMove = afterReplyGame.move({
            from: oppReplyUci.slice(0, 2) as Square,
            to: oppReplyUci.slice(2, 4) as Square,
            promotion: (oppReplyUci[4] as PieceSymbol) || undefined,
          });
        } catch {
          return;
        }
        if (!oppMove) return;

        if (afterReplyGame.isCheck()) sounds.playCheck(true);
        else if (oppMove.captured) sounds.playCapture(true);
        else sounds.playMove(true);

        const afterReplyPieces = applyMoveToPieces(nextPieces, oppMove);
        const afterPlayedMoves = [...nextPlayedMoves, oppMove.san];
        const nextPlayerStepIdx = nextSolutionIdx + 1;
        const finishedAfterReply = nextPlayerStepIdx >= activePuzzle.solution.length;

        setBoardOverride((cur) => {
          if (!cur || cur.puzzleId !== lockedPuzzleId || cur.batch !== lockedBatch) return cur;
          return {
            puzzleId: lockedPuzzleId,
            batch: lockedBatch,
            fen: afterReplyGame.fen(),
            pieces: afterReplyPieces,
            solutionIndex: nextPlayerStepIdx,
            playedMoves: afterPlayedMoves,
            lastMove: { from: oppMove.from, to: oppMove.to },
            status: finishedAfterReply ? 'solved' : 'playing',
          };
        });

        if (finishedAfterReply) {
          commitSolved(!failedThisPuzzle && hintLevel === 0);
        }
      }, 360);
    },
    [
      boardState,
      activePuzzle,
      sounds,
      commitSolved,
      recordFailureForLoggedIn,
      failedThisPuzzle,
      hintLevel,
    ]
  );

  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (!isPlayerTurn) return;

      if (pendingPromotion) {
        setPendingPromotion(null);
      }

      const targetInfo = selectedSquare ? legalTargets.get(sq) : undefined;
      if (selectedSquare && targetInfo) {
        if (targetInfo.isPromo) {
          setPendingPromotion({ from: selectedSquare, to: sq });
          return;
        }
        executePlayerMove(selectedSquare, sq);
        return;
      }

      const piece = game.get(sq);
      if (piece && piece.color === playerColor) {
        setSelectedSquare((prev) => (prev === sq ? null : sq));
      } else {
        setSelectedSquare(null);
      }
    },
    [
      isPlayerTurn,
      pendingPromotion,
      selectedSquare,
      legalTargets,
      executePlayerMove,
      game,
      playerColor,
    ]
  );

  const handleHint = useCallback(() => {
    if (boardState.status !== 'playing' || !expectedPlayerUci) return;
    setFailedThisPuzzle(true);
    recordFailureForLoggedIn();
    setHintLevel((prev) => (prev === 0 ? 1 : 2));
    setSelectedSquare(expectedPlayerUci.slice(0, 2) as Square);
  }, [boardState.status, expectedPlayerUci, recordFailureForLoggedIn]);

  const totalPlayerMoves = activePuzzle.movesToSolve;
  const completedPlayerMoves =
    boardState.status === 'solved'
      ? totalPlayerMoves
      : Math.floor(boardState.solutionIndex / 2);
  const currentStepNumber = Math.min(totalPlayerMoves, completedPlayerMoves + 1);

  const movePairs = useMemo(
    () => formatMovePairs(boardState.playedMoves, playerColor),
    [boardState.playedMoves, playerColor]
  );

  const sideName = playerColor === 'w' ? 'White' : 'Black';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 }}
      className="relative w-full max-w-[436px] xl:max-w-[456px] mx-auto"
      style={{ maxWidth: 'min(100%, 456px)' }}
    >
      {/* Ambient Glow Behind Puzzle Card */}
      <div className="absolute -inset-6 bg-[#d4ff00]/12 blur-3xl rounded-full pointer-events-none" />

      {/* Main Chess Puzzles Card */}
      <div
        className="relative z-10 rounded-[1.75rem] bg-[var(--surface)] border-2 border-[var(--border)] p-3"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Clean Header: Essential Info Only (Title, Goal, Theme & Streak) */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg border flex items-center justify-center p-0.5 shadow-xs shrink-0 ${
                playerColor === 'w'
                  ? 'bg-white border-zinc-300'
                  : 'bg-[#e4e4e7] border-zinc-300'
              }`}
            >
              <NeoKing color={playerColor} />
            </div>

            <div className="min-w-0">
              <span className="text-xs font-extrabold tracking-tight block text-[var(--text)] truncate">
                {activePuzzle.title}
              </span>
              <span className="text-[10px] font-semibold text-[var(--text-muted)] block truncate">
                {activePuzzle.goal} • {activePuzzle.theme}
              </span>
            </div>
          </div>

          {isAuthenticated && (
            <span
              title={bestStreak > 0 ? `Best streak: ${bestStreak}` : 'Puzzle streak'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-black shrink-0 transition-colors ${
                streak > 0
                  ? 'bg-[#d4ff00]/20 border-[#d4ff00]/60 text-[var(--lime-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              {streak > 0 ? (
                <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400/80" />
              ) : (
                <Swords className="w-3 h-3 opacity-70" />
              )}
              <span>{streak}</span>
            </span>
          )}
        </div>

        {/* Interactive 8x8 Puzzle Board with Seamless Outer Frame & Tournament Palette */}
        <div className="rounded-2xl p-[1px] bg-[var(--border)] shadow-inner">
          <div
            className="relative rounded-[15px] overflow-hidden aspect-square w-full select-none"
            style={{ backgroundColor: darkSquareColor }}
          >
            <div
              className="absolute inset-0 w-full h-full grid grid-cols-8 grid-rows-8"
              style={{ backgroundColor: darkSquareColor }}
            >
              {orientedRanks.map((rank, rIdx) =>
                orientedFiles.map((file, fIdx) => {
                  const sq = `${file}${rank}` as Square;
                  const realFileIdx = FILES.indexOf(file);
                  const realRankNum = Number(rank);
                  const isDarkSquare = (realFileIdx + (realRankNum - 1)) % 2 === 0;
                  const piece = game.get(sq);
                  const isSelected = selectedSquare === sq;
                  const isLastFrom = boardState.lastMove?.from === sq;
                  const isLastTo = boardState.lastMove?.to === sq;
                  const isWrongFrom = boardState.status === 'wrong' && isLastFrom;
                  const isWrongTo = boardState.status === 'wrong' && isLastTo;
                  const isSolvedTarget = boardState.status === 'solved' && isLastTo;
                  const targetMeta = legalTargets.get(sq);
                  const hasLegalMove = Boolean(targetMeta);
                  const isCaptureTarget = Boolean(targetMeta?.capture);
                  const isHintFrom = hintFromSq === sq;
                  const isHintTo = hintToSq === sq;
                  const isKingInCheck =
                    isCheck && piece?.type === 'k' && piece.color === currentTurn;

                  const baseBg = isDarkSquare ? darkSquareColor : lightSquareColor;
                  let squareStyle: React.CSSProperties = { backgroundColor: baseBg };

                  if (isLastFrom) {
                    const tint = isDark ? 'rgba(212, 255, 0, 0.20)' : 'rgba(212, 255, 0, 0.30)';
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage: `linear-gradient(0deg, ${tint}, ${tint})`,
                    };
                  }

                  if (isLastTo && boardState.status !== 'wrong' && boardState.status !== 'solved') {
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage: `linear-gradient(0deg, ${
                        isDark ? 'rgba(212, 255, 0, 0.32)' : 'rgba(212, 255, 0, 0.44)'
                      }, ${isDark ? 'rgba(212, 255, 0, 0.32)' : 'rgba(212, 255, 0, 0.44)'})`,
                      boxShadow: isDark
                        ? 'inset 0 0 0 2px rgba(212, 255, 0, 0.52)'
                        : 'inset 0 0 0 2px rgba(132, 168, 0, 0.56)',
                    };
                  }

                  if (isSelected || isHintFrom || isHintTo) {
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage: `linear-gradient(0deg, ${
                        isDark ? 'rgba(212, 255, 0, 0.30)' : 'rgba(212, 255, 0, 0.42)'
                      }, ${isDark ? 'rgba(212, 255, 0, 0.30)' : 'rgba(212, 255, 0, 0.42)'})`,
                      boxShadow: isDark
                        ? 'inset 0 0 0 2.5px rgba(212, 255, 0, 0.85)'
                        : 'inset 0 0 0 2.5px rgba(132, 168, 0, 0.88)',
                    };
                  }

                  if (isSolvedTarget) {
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage:
                        'radial-gradient(circle, rgba(16, 185, 129, 0.48) 0%, rgba(16, 185, 129, 0.26) 70%)',
                      boxShadow: 'inset 0 0 0 2.5px rgba(16, 185, 129, 0.92)',
                    };
                  }

                  if (isWrongFrom) {
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage:
                        'linear-gradient(0deg, rgba(239, 68, 68, 0.24), rgba(239, 68, 68, 0.24))',
                    };
                  }

                  if (isWrongTo) {
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage:
                        'radial-gradient(circle, rgba(239, 68, 68, 0.58) 0%, rgba(225, 29, 72, 0.28) 72%)',
                      boxShadow: 'inset 0 0 0 2.5px rgba(239, 68, 68, 0.95)',
                    };
                  }

                  if (isKingInCheck && !isWrongTo) {
                    squareStyle = {
                      backgroundColor: baseBg,
                      backgroundImage:
                        'radial-gradient(circle, rgba(225, 29, 72, 0.84) 0%, rgba(225, 29, 72, 0.42) 52%, rgba(225, 29, 72, 0.14) 76%)',
                      boxShadow: isSelected
                        ? 'inset 0 0 0 2.5px rgba(212, 255, 0, 0.9)'
                        : 'inset 0 0 0 2px rgba(244, 63, 94, 0.9)',
                    };
                  }

                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleSquareClick(sq)}
                      aria-label={`Square ${sq}`}
                      className="relative flex items-center justify-center transition-colors cursor-pointer hover:brightness-105 focus:outline-none"
                      style={squareStyle}
                    >
                      {/* Edge Coordinates */}
                      {fIdx === 0 && (
                        <span
                          className={`absolute top-0.5 left-1 text-[8px] font-bold leading-none pointer-events-none ${
                            isDarkSquare ? 'text-white/55' : 'text-zinc-900/50'
                          }`}
                        >
                          {rank}
                        </span>
                      )}
                      {rIdx === 7 && (
                        <span
                          className={`absolute bottom-0.5 right-1 text-[8px] font-bold leading-none pointer-events-none ${
                            isDarkSquare ? 'text-white/55' : 'text-zinc-900/50'
                          }`}
                        >
                          {file}
                        </span>
                      )}

                      {/* Legal Empty Square Dot */}
                      {hasLegalMove && !isCaptureTarget && (
                        <span
                          className={`w-3 h-3 rounded-full z-10 ${
                            isDark
                              ? 'bg-[#d4ff00]/80 ring-2 ring-zinc-950/35'
                              : 'bg-zinc-900/28 ring-1 ring-white/25'
                          }`}
                        />
                      )}

                      {/* Hint Target Beacon */}
                      {isHintTo && !hasLegalMove && (
                        <span className="w-3 h-3 rounded-full bg-amber-400 ring-2 ring-zinc-950 animate-ping z-10" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Smooth 60fps Sliding Neo 2D Pieces */}
            <div className="absolute inset-0 pointer-events-none z-20">
              {boardState.pieces.map((p) => {
                const colIdx = orientedFiles.indexOf(p.sq[0] as (typeof FILES)[number]);
                const rowIdx = orientedRanks.indexOf(
                  p.sq[1] as (typeof RANKS_WHITE_BOTTOM)[number]
                );
                const isSelectedPiece = selectedSquare === p.sq;
                const isMovedPiece = boardState.lastMove?.to === p.sq;

                return (
                  <div
                    key={p.id}
                    className="absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                    style={{
                      transform: `translate3d(${colIdx * 100}%, ${rowIdx * 100}%, 0)`,
                      zIndex: isSelectedPiece || isMovedPiece ? 30 : 20,
                    }}
                  >
                    <div
                      className={`w-[86%] h-[86%] transition-transform duration-150 ${
                        isSelectedPiece ? 'scale-110 -translate-y-0.5 drop-shadow-md' : 'scale-100'
                      }`}
                    >
                      {renderNeoPiece(p.type, p.color)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Top-Layer Square Highlight Boxes (Always visible above pieces for Capture Targets, Wrong & Solved Moves!) */}
            <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 35 }}>
              {orientedRanks.map((rank) =>
                orientedFiles.map((file) => {
                  const sq = `${file}${rank}` as Square;
                  const targetMeta = legalTargets.get(sq);
                  const isCaptureTarget = Boolean(targetMeta?.capture);
                  const isLastTo = boardState.lastMove?.to === sq;
                  const isWrongTo = boardState.status === 'wrong' && isLastTo;
                  const isSolvedTo = boardState.status === 'solved' && isLastTo;

                  if (!isCaptureTarget && !isWrongTo && !isSolvedTo) {
                    return <div key={sq} />;
                  }

                  const colIdx = orientedFiles.indexOf(file);
                  const rowIdx = orientedRanks.indexOf(rank);

                  return (
                    <div
                      key={sq}
                      className="absolute top-0 left-0 w-[12.5%] h-[12.5%] p-0.5"
                      style={{
                        transform: `translate3d(${colIdx * 100}%, ${rowIdx * 100}%, 0)`,
                      }}
                    >
                      {isCaptureTarget && (
                        <div
                          className="w-full h-full rounded-lg border-[2.5px] border-[#d4ff00]"
                          style={{
                            boxShadow: '0 0 0 1px rgba(9, 9, 11, 0.35), inset 0 0 0 1px rgba(9, 9, 11, 0.25)',
                          }}
                        />
                      )}

                      {isWrongTo && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md ring-1 ring-white/80">
                          <X className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}

                      {isSolvedTo && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md ring-1 ring-white/80">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Inline Promotion Picker Overlay */}
            {pendingPromotion && (
              <div className="absolute inset-0 z-40 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-3">
                <div className="rounded-2xl bg-[var(--surface)] border-2 border-[#d4ff00] p-3 shadow-2xl">
                  <p className="text-[11px] font-black uppercase tracking-wider text-center text-[var(--text)] mb-2">
                    Choose Promotion
                  </p>
                  <div className="flex items-center gap-2">
                    {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((promoPiece) => (
                      <button
                        key={promoPiece}
                        type="button"
                        onClick={() =>
                          executePlayerMove(
                            pendingPromotion.from,
                            pendingPromotion.to,
                            promoPiece
                          )
                        }
                        className="w-12 h-12 rounded-xl bg-[var(--surface-hover)] hover:bg-[#d4ff00] border border-[var(--border)] p-1.5 transition-transform hover:scale-105 cursor-pointer"
                        aria-label={`Promote to ${promoPiece}`}
                      >
                        {renderNeoPiece(promoPiece, playerColor)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Puzzle Solved Floating Overlay Ribbon */}
            {boardState.status === 'solved' && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute bottom-2.5 inset-x-2.5 z-40 rounded-xl bg-zinc-950/90 border border-[#d4ff00]/80 backdrop-blur-md px-3 py-2 flex items-center justify-between gap-2 shadow-xl"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-4 h-4 text-[#d4ff00] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-black text-white block truncate">
                      Puzzle Solved!
                    </span>
                    <span className="text-[10px] text-zinc-300 block truncate">
                      {isAuthenticated
                        ? `${activePuzzle.theme} • ${totalPuzzlesSolved} solved • Streak ${streak}`
                        : `${activePuzzle.theme} • Sign in to save streak`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleNextPuzzle}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#d4ff00] hover:brightness-95 text-zinc-950 text-[11px] font-black shrink-0 cursor-pointer transition-all"
                >
                  <span>Next Puzzle</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </div>
        </div>

        {/* Live Moves Strip & Progress */}
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 mt-2 rounded-xl bg-[var(--surface-hover)]/70 border border-[var(--border)] min-h-[30px]">
          <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
            {boardState.status === 'wrong' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500">
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                Not the best move — try again!
              </span>
            ) : movePairs.length > 0 ? (
              <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text)] whitespace-nowrap">
                <span className="text-[9px] font-sans font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Moves
                </span>
                {movePairs.map((pair) => (
                  <span key={pair.moveNum} className="inline-flex items-center gap-1">
                    <span className="text-[var(--text-muted)]">{pair.moveNum}.</span>
                    <span className="font-bold">{pair.white}</span>
                    {pair.black && (
                      <span className="font-semibold text-[var(--lime-text)]">{pair.black}</span>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-[11px] font-semibold text-[var(--text-muted)] truncate">
                Find {sideName}&apos;s best move ({activePuzzle.goal})
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {Array.from({ length: totalPlayerMoves }).map((_, idx) => {
              const done = idx < completedPlayerMoves;
              const current = idx === completedPlayerMoves && boardState.status !== 'solved';
              return (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    done
                      ? 'bg-[#d4ff00] border border-zinc-900'
                      : current
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-[var(--border)]'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Bottom Action Bar: Contextual Turn Status + Hint / Reset / Next */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pt-2">
          <span
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-xl text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider border shrink-0 whitespace-nowrap ${
              boardState.status === 'wrong'
                ? 'bg-rose-500/15 text-rose-500 border-rose-500/40'
                : boardState.status === 'solved'
                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                : playerColor === 'w'
                ? 'bg-white text-zinc-950 border-zinc-300 shadow-xs'
                : 'bg-zinc-900 text-[#d4ff00] border-zinc-700 shadow-xs'
            }`}
          >
            {boardState.status === 'solved' ? (
              <>
                <Trophy className="w-3 h-3 shrink-0" />
                <span>Solved</span>
              </>
            ) : boardState.status === 'wrong' ? (
              <>
                <XCircle className="w-3 h-3 shrink-0" />
                <span>Try Again</span>
              </>
            ) : boardState.status === 'replying' ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                <span className="sm:hidden">Reply...</span>
                <span className="hidden sm:inline">Opponent...</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] border border-zinc-900 animate-pulse shrink-0" />
                <span className="sm:hidden">
                  {sideName} • {currentStepNumber}/{totalPlayerMoves}
                </span>
                <span className="hidden sm:inline">
                  {sideName} • Move {currentStepNumber}/{totalPlayerMoves}
                </span>
              </>
            )}
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 ml-auto shrink-0">
            <button
              type="button"
              onClick={handleHint}
              disabled={boardState.status !== 'playing'}
              title="Show hint (tap twice for target square)"
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-amber-400/20 disabled:opacity-45 border border-[var(--border)] text-[10.5px] sm:text-[11px] font-bold text-[var(--text)] transition-colors cursor-pointer"
            >
              <Lightbulb className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{hintLevel === 1 ? 'Target' : 'Hint'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetPuzzle}
              title="Restart current puzzle"
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] border border-[var(--border)] text-[10.5px] sm:text-[11px] font-bold text-[var(--text)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleNextPuzzle}
              title="Next puzzle"
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-[#d4ff00] hover:brightness-95 border border-[var(--lime-btn-border)] text-zinc-950 text-[10.5px] sm:text-[11px] font-black shadow-xs transition-all cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3 h-3 stroke-[2.5] shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
