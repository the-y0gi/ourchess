'use client';

import { useMemo, type ReactNode } from 'react';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';
import { Eye, FastForward, RotateCcw, Trophy, X } from 'lucide-react';
import { customNeoPieces } from './NeoChessPieces';
import { useTheme } from '@/context/ThemeContext';
import { GoogleMark } from '@/components/ui/GoogleMark';
import type { CaptureEvent, CheckmateShowcaseEvent } from '@/components/3d/CaptureShowdown';
import { CaptureShowdown } from '@/components/3d/CaptureShowdown';
import { ClassificationIcon } from '@/components/analysis/ClassificationIcon';
import type { MoveClassification } from '@/lib/analysis/types';

export interface BoardGameOverInfo {
  status: string;
  winner: string | null;
  reason: string;
}

interface BoardSquaresSummary {
  occupied: Set<string>;
  whiteKing: string | null;
  blackKing: string | null;
}

const analyzeBoardFen = (fen: string): BoardSquaresSummary => {
  const occupied = new Set<string>();
  let whiteKing: string | null = null;
  let blackKing: string | null = null;

  const placement = fen.split(' ')[0];
  if (!placement) return { occupied, whiteKing, blackKing };

  const files = 'abcdefgh';
  placement.split('/').forEach((rankStr, rankIdx) => {
    const rank = 8 - rankIdx;
    let fileIdx = 0;
    for (const ch of rankStr) {
      const emptyCount = Number(ch);
      if (Number.isInteger(emptyCount) && emptyCount > 0) {
        fileIdx += emptyCount;
      } else {
        if (fileIdx < 8) {
          const sq = `${files[fileIdx]}${rank}`;
          occupied.add(sq);
          if (ch === 'K') whiteKing = sq;
          else if (ch === 'k') blackKing = sq;
        }
        fileIdx += 1;
      }
    }
  });

  return { occupied, whiteKing, blackKing };
};

interface ChessBoardContainerProps {
  fen: string;
  playerColor?: 'w' | 'b' | 'spectator';
  boardOrientationOverride?: 'w' | 'b';
  isCheck?: boolean;
  isGameActive?: boolean;
  turn?: 'w' | 'b';
  lastMove?: { from: string; to: string } | null;
  isReviewing?: boolean;
  reviewLabel?: string;
  reviewActionLabel?: string;
  onJumpToLive?: () => void;
  possibleMoves: string[];
  selectedSquare: Square | null;
  onPieceDrop: (sourceSquare: Square, targetSquare: Square, piece: string) => boolean;
  onSquareClick: (square: Square) => void;
  activeCapture?: CaptureEvent | null;
  activeCheckmate?: CheckmateShowcaseEvent | null;
  enable3DCapture?: boolean;
  onCaptureComplete?: () => void;
  onCheckmateComplete?: () => void;
  gameOverResult?: BoardGameOverInfo | null;
  showGameOverCard?: boolean;
  isInspectingBoard?: boolean;
  onToggleInspectBoard?: (inspect: boolean) => void;
  rematchState?: 'idle' | 'sent' | 'received';
  onRequestRematch?: () => void;
  onAcceptRematch?: () => void;
  onBackHome?: () => void;
  isGuestSession?: boolean;
  onSignInToSave?: () => void;
  gameOverExtraSlot?: ReactNode;
  boardArrows?: Array<{ startSquare: string; endSquare: string; color: string }>;
  squareBadge?: {
    square: string;
    classification: MoveClassification;
    bgColor: string;
    label: string;
  } | null;
  extraSquareStyles?: Record<string, React.CSSProperties>;
  allowInteractiveExplore?: boolean;
  allowExploreColor?: 'w' | 'b' | 'both';
}

export const ChessBoardContainer = ({
  fen,
  playerColor = 'w',
  boardOrientationOverride,
  isCheck = false,
  isGameActive = true,
  turn = 'w',
  lastMove = null,
  isReviewing = false,
  reviewLabel,
  reviewActionLabel = 'Live',
  onJumpToLive,
  possibleMoves,
  selectedSquare,
  onPieceDrop,
  onSquareClick,
  activeCapture = null,
  activeCheckmate = null,
  enable3DCapture = true,
  onCaptureComplete,
  onCheckmateComplete,
  gameOverResult = null,
  showGameOverCard = false,
  isInspectingBoard = false,
  onToggleInspectBoard,
  rematchState = 'idle',
  onRequestRematch,
  onAcceptRematch,
  onBackHome,
  isGuestSession = false,
  onSignInToSave,
  gameOverExtraSlot,
  boardArrows,
  squareBadge = null,
  extraSquareStyles,
  allowInteractiveExplore = false,
  allowExploreColor = 'both',
}: ChessBoardContainerProps) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const effectiveOrientationSide =
    boardOrientationOverride ?? (playerColor === 'b' ? 'b' : 'w');
  const boardOrientation = effectiveOrientationSide === 'b' ? 'black' : 'white';
  const visibleCapture = enable3DCapture ? activeCapture : null;
  const visibleCheckmate = enable3DCapture ? activeCheckmate : null;
  const hasActive3D = Boolean(visibleCapture || visibleCheckmate);

  // Balanced slate/pearl contrast tuned so both White & Black spiral pieces stay crisp in both themes
  const darkSquareColor = isDark ? '#3a4152' : '#7c879b';
  const lightSquareColor = isDark ? '#838da3' : '#e3e7f0';

  // Last-Move Highlights, Legal Move Dots, Capture Rings, Check King Glow & Selection Highlight
  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    const { occupied: occupiedSquares, whiteKing, blackKing } = analyzeBoardFen(fen);
    const checkedKingSquare = isCheck && !hasActive3D ? (turn === 'w' ? whiteKing : blackKing) : null;
    const dotColor = isDark ? 'rgba(212, 255, 0, 0.28)' : 'rgba(15, 23, 42, 0.17)';
    const ringColor = isDark ? 'rgba(212, 255, 0, 0.36)' : 'rgba(15, 23, 42, 0.22)';

    // Highlight origin & destination squares of the latest/inspected move cleanly
    if (lastMove?.from) {
      styles[lastMove.from] = {
        backgroundColor: isDark ? 'rgba(212, 255, 0, 0.20)' : 'rgba(212, 255, 0, 0.32)',
      };
    }

    if (lastMove?.to) {
      styles[lastMove.to] = {
        backgroundColor: isDark ? 'rgba(212, 255, 0, 0.33)' : 'rgba(212, 255, 0, 0.46)',
        boxShadow: isDark
          ? 'inset 0 0 0 1.5px rgba(212, 255, 0, 0.32)'
          : 'inset 0 0 0 1.5px rgba(132, 168, 0, 0.34)',
      };
    }

    if (!isReviewing && selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(212, 255, 0, 0.26)',
        boxShadow: isDark
          ? 'inset 0 0 0 2px rgba(212, 255, 0, 0.5)'
          : 'inset 0 0 0 2px rgba(154, 196, 0, 0.55)',
      };
    }

    if (checkedKingSquare) {
      styles[checkedKingSquare] = {
        ...styles[checkedKingSquare],
        background:
          'radial-gradient(circle, rgba(225, 29, 72, 0.82) 0%, rgba(225, 29, 72, 0.42) 52%, rgba(225, 29, 72, 0.14) 76%)',
        boxShadow:
          !isReviewing && selectedSquare === checkedKingSquare
            ? 'inset 0 0 0 2px rgba(212, 255, 0, 0.85)'
            : 'inset 0 0 0 2px rgba(244, 63, 94, 0.85)',
      };
    }

    if (extraSquareStyles) {
      for (const [sq, extraStyle] of Object.entries(extraSquareStyles)) {
        styles[sq] = { ...styles[sq], ...extraStyle };
      }
    }

    if (!isReviewing || allowInteractiveExplore) {
      possibleMoves.forEach((sq) => {
        if (occupiedSquares.has(sq)) {
          styles[sq] = {
            ...styles[sq],
            background: `radial-gradient(circle, transparent 54%, ${ringColor} 56%, ${ringColor} 63%, transparent 65%)`,
          };
        } else {
          styles[sq] = {
            ...styles[sq],
            background: `radial-gradient(circle, ${dotColor} 13%, transparent 14.8%)`,
          };
        }
      });
    }

    return styles;
  }, [
    fen,
    isCheck,
    hasActive3D,
    turn,
    lastMove,
    isReviewing,
    selectedSquare,
    possibleMoves,
    isDark,
    extraSquareStyles,
    allowInteractiveExplore,
  ]);

  const badgeOverlayCoords = useMemo(() => {
    if (!squareBadge?.square || squareBadge.square.length < 2) return null;
    const fileIdx = 'abcdefgh'.indexOf(squareBadge.square[0].toLowerCase());
    const rankNum = Number(squareBadge.square[1]);
    if (fileIdx < 0 || !Number.isInteger(rankNum) || rankNum < 1 || rankNum > 8) return null;
    const rankIdxFromTop = 8 - rankNum; // 0 = rank 8, 7 = rank 1
    const col = boardOrientation === 'black' ? 7 - fileIdx : fileIdx;
    const row = boardOrientation === 'black' ? 7 - rankIdxFromTop : rankIdxFromTop;
    return {
      leftPct: (col + 1) * 12.5,
      topPct: row * 12.5,
    };
  }, [squareBadge, boardOrientation]);

  const canInteractBoard = allowInteractiveExplore
    ? !hasActive3D
    : !isReviewing && !hasActive3D && playerColor !== 'spectator' && isGameActive;

  return (
    <div
      className="chess-arena-board relative rounded-none sm:rounded-2xl overflow-hidden border-y sm:border border-[var(--border)] bg-[var(--surface)] shadow-md aspect-square mx-auto p-0.5 sm:p-1.5 transition-colors duration-200 touch-none select-none"
    >
      <div className="relative w-full h-full">
        <Chessboard
          options={{
            id: 'live-match-board',
            position: fen,
            boardOrientation,
            pieces: customNeoPieces,
            dragActivationDistance: 6,
            allowDrawingArrows: true,
            arrows: boardArrows,
            canDragPiece: ({ piece }) => {
              if (!canInteractBoard) return false;
              if (allowInteractiveExplore) {
                return allowExploreColor === 'both'
                  ? piece.pieceType.startsWith(turn)
                  : piece.pieceType.startsWith(allowExploreColor) && turn === allowExploreColor;
              }
              return (
                playerColor !== 'spectator' &&
                turn === playerColor &&
                piece.pieceType.startsWith(playerColor)
              );
            },
            onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
              if (!canInteractBoard || !targetSquare) return false;
              return onPieceDrop(sourceSquare as Square, targetSquare as Square, piece.pieceType);
            },
            onSquareClick: ({ square }) => {
              if (!canInteractBoard) return;
              onSquareClick(square as Square);
            },
            squareStyles: customSquareStyles,
            boardStyle: {
              borderRadius: '6px',
              overflow: 'hidden',
            },
            darkSquareStyle: { backgroundColor: darkSquareColor },
            lightSquareStyle: { backgroundColor: lightSquareColor },
            animationDurationInMs: 200,
            allowDragging: canInteractBoard,
          }}
        />

        {squareBadge && badgeOverlayCoords && !hasActive3D && (
          <div
            title={`${squareBadge.label} (${squareBadge.square})`}
            style={{
              left: `${badgeOverlayCoords.leftPct}%`,
              top: `${badgeOverlayCoords.topPct}%`,
              backgroundColor: squareBadge.bgColor,
            }}
            className="pointer-events-none absolute z-[15] -translate-x-[82%] translate-y-[12%] w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] rounded-full border-[1.5px] border-[var(--surface)] text-white flex items-center justify-center shadow-md leading-none"
          >
            <ClassificationIcon
              classification={squareBadge.classification}
              className="w-2.5 h-2.5 sm:w-3 sm:h-3"
              strokeWidth={2.75}
            />
          </div>
        )}
      </div>

      {/* Non-Blocking Move Review Indicator Pill with One-Tap Live Return */}
      {isReviewing && !hasActive3D && (
        <div className="absolute inset-x-3 top-2.5 z-20 flex justify-center pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-950/88 backdrop-blur-md border border-[#d4ff00]/45 shadow-lg text-[11px] font-bold text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]" />
            <span>{reviewLabel || 'Reviewing move'}</span>
            {onJumpToLive && (
              <button
                type="button"
                onClick={onJumpToLive}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 text-[10px] font-black cursor-pointer transition-colors"
              >
                <FastForward className="w-3 h-3 fill-current" />
                <span>{reviewActionLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pre-warmed Seamless In-Board 3D Slow-Motion Shatter & Checkmate Breakdown Arena */}
      {(onCaptureComplete || onCheckmateComplete) && (
        <CaptureShowdown
          capture={visibleCapture}
          checkmate={visibleCheckmate}
          playerPerspective={playerColor === 'b' ? 'b' : 'w'}
          onComplete={onCaptureComplete || (() => {})}
          onCheckmateComplete={onCheckmateComplete}
        />
      )}

      {/* Non-Blocking In-Board Checkmate / Game Over Experience */}
      {gameOverResult && !hasActive3D && (
        <>
          {/* Phase 1 (first ~900ms on checkmate) or Inspect mode: board stays 100% open & readable */}
          {(!showGameOverCard || isInspectingBoard) && (
            <div className="absolute inset-x-3 bottom-2.5 z-20 flex justify-center pointer-events-none">
              <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] shadow-lg text-[11px] sm:text-xs font-extrabold text-[var(--text)]">
                <Trophy className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                <span className="truncate max-w-[200px] sm:max-w-[280px]">
                  {gameOverResult.reason}
                </span>
                {showGameOverCard && onToggleInspectBoard && (
                  <button
                    type="button"
                    onClick={() => onToggleInspectBoard(false)}
                    className="px-2 py-0.5 rounded-full bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 text-[10px] font-black cursor-pointer transition-colors shrink-0"
                  >
                    Result
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Phase 2: Compact floating result card right inside the chessboard */}
          {showGameOverCard && !isInspectingBoard && !isReviewing && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-3 pointer-events-none">
              <div
                className="pointer-events-auto relative bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] px-4 py-4 sm:px-5 sm:py-5 rounded-2xl w-full max-w-[248px] sm:max-w-[290px] text-center shadow-2xl"
                style={{ boxShadow: 'var(--card-shadow)' }}
              >
                {onToggleInspectBoard && (
                  <button
                    type="button"
                    onClick={() => onToggleInspectBoard(true)}
                    title="View Board"
                    aria-label="Inspect board"
                    className="absolute top-2.5 right-2.5 p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/40 flex items-center justify-center text-[var(--lime-text)] mx-auto mb-2.5">
                  <Trophy className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
                </div>

                <h2 className="text-lg sm:text-xl font-black text-[var(--text)] leading-tight">
                  {!gameOverResult.winner
                    ? 'Draw'
                    : playerColor === 'spectator'
                    ? `${gameOverResult.winner === 'w' ? 'White' : 'Black'} Wins!`
                    : gameOverResult.winner === playerColor
                    ? 'You Win!'
                    : 'You Lost'}
                </h2>
                <p className="text-[11px] sm:text-xs font-bold text-[var(--lime-text)] mt-0.5 mb-3.5">
                  {gameOverResult.reason}
                </p>

                <div className="flex flex-col gap-1.5 sm:gap-2">
                  {playerColor !== 'spectator' && (
                    rematchState === 'received' ? (
                      <button
                        type="button"
                        onClick={onAcceptRematch}
                        className="w-full py-2 sm:py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-extrabold text-xs shadow-sm cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Accept Rematch</span>
                      </button>
                    ) : rematchState === 'sent' ? (
                      <div className="w-full py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--text-muted)] font-bold text-xs">
                        Rematch Requested...
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onRequestRematch}
                        className="w-full py-2 sm:py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-extrabold text-xs shadow-sm cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Request Rematch</span>
                      </button>
                    )
                  )}

                  <div className="flex gap-1.5">
                    {onToggleInspectBoard && (
                      <button
                        type="button"
                        onClick={() => onToggleInspectBoard(true)}
                        className="flex-1 py-1.5 sm:py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] font-bold text-[11px] border border-[var(--border)] cursor-pointer transition-colors flex items-center justify-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View Board</span>
                      </button>
                    )}
                    {onBackHome && (
                      <button
                        type="button"
                        onClick={onBackHome}
                        className="flex-1 py-1.5 sm:py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] font-semibold text-[11px] border border-[var(--border)] cursor-pointer transition-colors"
                      >
                        Home
                      </button>
                    )}
                  </div>

                  {gameOverExtraSlot && (
                    <div className="mt-0.5 flex justify-center empty:hidden">
                      {gameOverExtraSlot}
                    </div>
                  )}

                  {isGuestSession && playerColor !== 'spectator' && onSignInToSave && (
                    <button
                      type="button"
                      onClick={onSignInToSave}
                      className="mt-0.5 w-full py-1.5 px-2.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[10px] sm:text-[11px] font-bold text-[var(--text)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <GoogleMark className="w-3 h-3 shrink-0" />
                      <span>Sign in to save future stats</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
