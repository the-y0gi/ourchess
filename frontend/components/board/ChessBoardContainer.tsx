'use client';

import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';
import { Eye, RotateCcw, Trophy, X } from 'lucide-react';
import { customSpiralPieces } from './SpiralChessPieces';
import { useTheme } from '@/context/ThemeContext';
import type { CaptureEvent, CheckmateShowcaseEvent } from '@/components/3d/CaptureShowdown';
import { CaptureShowdown } from '@/components/3d/CaptureShowdown';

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
  isCheck?: boolean;
  isGameActive?: boolean;
  turn?: 'w' | 'b';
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
}

export const ChessBoardContainer = ({
  fen,
  playerColor = 'w',
  isCheck = false,
  isGameActive = true,
  turn = 'w',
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
}: ChessBoardContainerProps) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const boardOrientation = playerColor === 'b' ? 'black' : 'white';
  const visibleCapture = enable3DCapture ? activeCapture : null;
  const visibleCheckmate = enable3DCapture ? activeCheckmate : null;
  const hasActive3D = Boolean(visibleCapture || visibleCheckmate);

  // Balanced slate/pearl contrast tuned so both White & Black spiral pieces stay crisp in both themes
  const darkSquareColor = isDark ? '#3a4152' : '#7c879b';
  const lightSquareColor = isDark ? '#838da3' : '#e3e7f0';

  // Subtle Legal Move Dots, Capture Rings, Check King Glow & Selection Highlight
  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    const { occupied: occupiedSquares, whiteKing, blackKing } = analyzeBoardFen(fen);
    const checkedKingSquare = isCheck && !hasActive3D ? (turn === 'w' ? whiteKing : blackKing) : null;
    const dotColor = isDark ? 'rgba(212, 255, 0, 0.28)' : 'rgba(15, 23, 42, 0.17)';
    const ringColor = isDark ? 'rgba(212, 255, 0, 0.36)' : 'rgba(15, 23, 42, 0.22)';

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(212, 255, 0, 0.22)',
        boxShadow: isDark
          ? 'inset 0 0 0 2px rgba(212, 255, 0, 0.42)'
          : 'inset 0 0 0 2px rgba(154, 196, 0, 0.45)',
      };
    }

    if (checkedKingSquare) {
      styles[checkedKingSquare] = {
        background:
          'radial-gradient(circle, rgba(225, 29, 72, 0.82) 0%, rgba(225, 29, 72, 0.42) 52%, rgba(225, 29, 72, 0.14) 76%)',
        boxShadow:
          selectedSquare === checkedKingSquare
            ? 'inset 0 0 0 2px rgba(212, 255, 0, 0.85)'
            : 'inset 0 0 0 2px rgba(244, 63, 94, 0.85)',
      };
    }

    possibleMoves.forEach((sq) => {
      if (occupiedSquares.has(sq)) {
        styles[sq] = {
          background: `radial-gradient(circle, transparent 54%, ${ringColor} 56%, ${ringColor} 63%, transparent 65%)`,
        };
      } else {
        styles[sq] = {
          background: `radial-gradient(circle, ${dotColor} 13%, transparent 14.8%)`,
        };
      }
    });

    return styles;
  }, [fen, isCheck, hasActive3D, turn, selectedSquare, possibleMoves, isDark]);

  return (
    <div
      className="chess-arena-board relative rounded-none sm:rounded-2xl overflow-hidden border-y sm:border border-[var(--border)] bg-[var(--surface)] shadow-md aspect-square mx-auto p-0.5 sm:p-1.5 transition-colors duration-200 touch-none select-none"
    >
      <Chessboard
        options={{
          id: 'live-match-board',
          position: fen,
          boardOrientation,
          pieces: customSpiralPieces,
          dragActivationDistance: 6,
          canDragPiece: ({ piece }) =>
            !hasActive3D &&
            isGameActive &&
            playerColor !== 'spectator' &&
            turn === playerColor &&
            piece.pieceType.startsWith(playerColor),
          onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
            if (!targetSquare || hasActive3D) return false;
            return onPieceDrop(sourceSquare as Square, targetSquare as Square, piece.pieceType);
          },
          onSquareClick: ({ square }) => {
            if (hasActive3D) return;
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
          allowDragging: !hasActive3D && playerColor !== 'spectator' && isGameActive,
        }}
      />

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
          {showGameOverCard && !isInspectingBoard && (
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
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
