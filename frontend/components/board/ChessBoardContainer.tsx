'use client';

import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';
import { customSpiralPieces } from './SpiralChessPieces';
import { useTheme } from '@/context/ThemeContext';
import { CaptureShowdown, CaptureEvent } from '@/components/3d/CaptureShowdown';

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
  const boardOrientation = playerColor === 'b' ? 'black' : 'white';
  const visibleCapture = enable3DCapture ? activeCapture : null;

  // Acid-Lime Square & Legal Move Highlights
  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(212, 255, 0, 0.36)',
        boxShadow: 'inset 0 0 12px rgba(212, 255, 0, 0.55)',
      };
    }

    possibleMoves.forEach((sq) => {
      styles[sq] = {
        background:
          'radial-gradient(circle, #d4ff00 24%, rgba(212, 255, 0, 0.25) 28%, transparent 55%)',
        borderRadius: '50%',
      };
    });

    return styles;
  }, [selectedSquare, possibleMoves]);

  // Balanced slate/pearl contrast tuned so both White & Black spiral pieces stay crisp in both themes
  const isDark = theme === 'dark';
  const darkSquareColor = isDark ? '#3a4152' : '#7c879b';
  const lightSquareColor = isDark ? '#838da3' : '#e3e7f0';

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

      {/* Check Pill */}
      {isCheck && !visibleCapture && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 bg-rose-600/95 text-white text-[11px] font-black uppercase tracking-widest rounded-full shadow-lg border border-rose-400 animate-pulse pointer-events-none">
          Check!
        </div>
      )}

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
