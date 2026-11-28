'use client';

import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';
import { customSpiralPieces } from './SpiralChessPieces';
import { useTheme } from '@/context/ThemeContext';

interface ChessBoardContainerProps {
  fen: string;
  playerColor?: 'w' | 'b' | 'spectator';
  isCheck?: boolean;
  turn?: 'w' | 'b';
  possibleMoves: string[];
  selectedSquare: Square | null;
  onPieceDrop: (sourceSquare: Square, targetSquare: Square, piece: string) => boolean;
  onSquareClick: (square: Square) => void;
}

export const ChessBoardContainer = ({
  fen,
  playerColor = 'w',
  isCheck = false,
  turn = 'w',
  possibleMoves,
  selectedSquare,
  onPieceDrop,
  onSquareClick,
}: ChessBoardContainerProps) => {
  const { theme } = useTheme();
  const boardOrientation = playerColor === 'b' ? 'black' : 'white';

  // Highlight Styles with Acid-Lime Accent (#d4ff00) from Image 3 & 4
  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    // Selected Square Highlight: Soft Neon Acid-Lime glow
    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(212, 255, 0, 0.35)',
        boxShadow: 'inset 0 0 12px rgba(212, 255, 0, 0.5)',
      };
    }

    // Legal Move Dots: Crisp Acid-Lime dot with radial aura
    possibleMoves.forEach((sq) => {
      styles[sq] = {
        background: 'radial-gradient(circle, #d4ff00 24%, rgba(212, 255, 0, 0.25) 28%, transparent 55%)',
        borderRadius: '50%',
      };
    });

    return styles;
  }, [selectedSquare, possibleMoves]);

  // Dynamic Theme Colors for board squares
  const isDark = theme === 'dark';
  const darkSquareColor = isDark ? '#181b22' : '#8c97a8';
  const lightSquareColor = isDark ? '#2c3240' : '#d8dde6';

  return (
    <div className="relative rounded-3xl overflow-hidden border-2 border-border shadow-2xl bg-surface max-w-[560px] w-full aspect-square mx-auto p-1 transition-colors duration-200">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: boardOrientation,
          pieces: customSpiralPieces, // Image 1 Sculpted Spiral Pieces!
          onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
            if (!targetSquare) return false;
            return onPieceDrop(sourceSquare as Square, targetSquare as Square, piece.pieceType);
          },
          onSquareClick: ({ square }) => {
            onSquareClick(square as Square);
          },
          squareStyles: customSquareStyles,
          boardStyle: {
            borderRadius: '20px',
            overflow: 'hidden',
          },
          darkSquareStyle: { backgroundColor: darkSquareColor },
          lightSquareStyle: { backgroundColor: lightSquareColor },
          animationDurationInMs: 220,
          allowDragging: playerColor !== 'spectator',
        }}
      />

      {/* Check Alert indicator */}
      {isCheck && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-rose-600/90 text-white text-xs font-black uppercase tracking-widest rounded-full shadow-lg border border-rose-400 animate-pulse pointer-events-none">
          Check!
        </div>
      )}
    </div>
  );
};
