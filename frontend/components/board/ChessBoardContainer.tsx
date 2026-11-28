'use client';

import { useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Square } from 'chess.js';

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
  const boardOrientation = playerColor === 'b' ? 'black' : 'white';

  // Highlight Styles for selected square and legal destination dots
  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    // Selected Square Highlight
    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(245, 158, 11, 0.45)', // Amber selected
      };
    }

    // Legal Move Dots
    possibleMoves.forEach((sq) => {
      styles[sq] = {
        background: 'radial-gradient(circle, rgba(16, 185, 129, 0.7) 25%, transparent 28%)',
        borderRadius: '50%',
      };
    });

    return styles;
  }, [selectedSquare, possibleMoves]);

  return (
    <div className="relative rounded-2xl overflow-hidden border-4 border-slate-800 shadow-2xl shadow-black/80 bg-slate-900 max-w-[560px] w-full aspect-square mx-auto">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: boardOrientation,
          onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
            if (!targetSquare) return false;
            return onPieceDrop(sourceSquare as Square, targetSquare as Square, piece.pieceType);
          },
          onSquareClick: ({ square }) => {
            onSquareClick(square as Square);
          },
          squareStyles: customSquareStyles,
          boardStyle: {
            borderRadius: '12px',
          },
          darkSquareStyle: { backgroundColor: '#2d3748' },
          lightSquareStyle: { backgroundColor: '#718096' },
          animationDurationInMs: 200,
          allowDragging: playerColor !== 'spectator',
        }}
      />

      {/* Check Alert indicator */}
      {isCheck && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 bg-rose-600/90 text-white text-xs font-extrabold uppercase tracking-widest rounded-full shadow-lg border border-rose-400 animate-pulse pointer-events-none">
          Check!
        </div>
      )}
    </div>
  );
};
