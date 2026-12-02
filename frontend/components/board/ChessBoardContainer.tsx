'use client';

import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';
import { customSpiralPieces } from './SpiralChessPieces';
import { useTheme } from '@/context/ThemeContext';
import type { CaptureEvent } from '@/components/3d/CaptureShowdown';
import { CaptureShowdown } from '@/components/3d/CaptureShowdown';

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
  enable3DCapture?: boolean;
  onCaptureComplete?: () => void;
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
  enable3DCapture = true,
  onCaptureComplete,
}: ChessBoardContainerProps) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const boardOrientation = playerColor === 'b' ? 'black' : 'white';
  const visibleCapture = enable3DCapture ? activeCapture : null;

  // Balanced slate/pearl contrast tuned so both White & Black spiral pieces stay crisp in both themes
  const darkSquareColor = isDark ? '#3a4152' : '#7c879b';
  const lightSquareColor = isDark ? '#838da3' : '#e3e7f0';

  // Subtle Legal Move Dots, Capture Rings, Check King Glow & Selection Highlight
  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    const { occupied: occupiedSquares, whiteKing, blackKing } = analyzeBoardFen(fen);
    const checkedKingSquare = isCheck && !visibleCapture ? (turn === 'w' ? whiteKing : blackKing) : null;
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
  }, [fen, isCheck, visibleCapture, turn, selectedSquare, possibleMoves, isDark]);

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
            !visibleCapture &&
            isGameActive &&
            playerColor !== 'spectator' &&
            turn === playerColor &&
            piece.pieceType.startsWith(playerColor),
          onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
            if (!targetSquare || visibleCapture) return false;
            return onPieceDrop(sourceSquare as Square, targetSquare as Square, piece.pieceType);
          },
          onSquareClick: ({ square }) => {
            if (visibleCapture) return;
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
          allowDragging: !visibleCapture && playerColor !== 'spectator' && isGameActive,
        }}
      />

      {/* Pre-warmed Seamless In-Board 3D Slow-Motion Shatter Arena */}
      {onCaptureComplete && (
        <CaptureShowdown
          capture={visibleCapture}
          playerPerspective={playerColor === 'b' ? 'b' : 'w'}
          onComplete={onCaptureComplete}
        />
      )}
    </div>
  );
};
