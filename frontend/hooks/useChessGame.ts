'use client';

import { useState, useCallback, useMemo } from 'react';
import { Chess, Square } from 'chess.js';

interface UseChessGameProps {
  initialFen?: string;
  playerColor?: 'w' | 'b' | 'spectator';
  onMoveAttempt?: (move: { from: string; to: string; promotion?: string }) => void;
}

export const useChessGame = ({
  initialFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  playerColor = 'w',
  onMoveAttempt,
}: UseChessGameProps) => {
  const [chess, setChess] = useState(() => new Chess(initialFen));
  const [fen, setFen] = useState(initialFen);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<string[]>([]);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);

  // Sync FEN when server updates state
  const syncFen = useCallback((newFen: string) => {
    try {
      const newGame = new Chess(newFen);
      setChess(newGame);
      setFen(newFen);
      setSelectedSquare(null);
      setPossibleMoves([]);
    } catch (e) {
      console.error('Invalid FEN update:', e);
    }
  }, []);

  // Compute Legal Move target squares for clicked piece
  const getPossibleMovesForSquare = useCallback(
    (square: Square): string[] => {
      const moves = chess.moves({ square, verbose: true });
      return moves.map((m) => m.to);
    },
    [chess]
  );

  // Square Click Handler (for Mobile tap-to-move & desktop click)
  const onSquareClick = useCallback(
    (square: Square) => {
      if (playerColor === 'spectator') return;

      const isMyTurn = chess.turn() === playerColor;

      // If it's NOT our turn -> Register Premove
      if (!isMyTurn) {
        if (!selectedSquare) {
          const piece = chess.get(square);
          if (piece && piece.color === playerColor) {
            setSelectedSquare(square);
          }
        } else {
          setPremove({ from: selectedSquare, to: square });
          setSelectedSquare(null);
        }
        return;
      }

      // If already selected a square, try moving
      if (selectedSquare) {
        const moves = getPossibleMovesForSquare(selectedSquare);
        if (moves.includes(square)) {
          // Valid move clicked!
          onMoveAttempt?.({ from: selectedSquare, to: square, promotion: 'q' });
          setSelectedSquare(null);
          setPossibleMoves([]);
          return;
        }
      }

      // Select new piece
      const piece = chess.get(square);
      if (piece && piece.color === playerColor) {
        setSelectedSquare(square);
        const legalDests = getPossibleMovesForSquare(square);
        setPossibleMoves(legalDests);
      } else {
        setSelectedSquare(null);
        setPossibleMoves([]);
      }
    },
    [chess, playerColor, selectedSquare, getPossibleMovesForSquare, onMoveAttempt]
  );

  // Drag and drop drop handler for react-chessboard
  const onPieceDrop = useCallback(
    (sourceSquare: Square, targetSquare: Square, piece: string): boolean => {
      if (playerColor === 'spectator') return false;

      const isMyTurn = chess.turn() === playerColor;
      if (!isMyTurn) return false;

      // Attempt move locally or emit to server
      onMoveAttempt?.({
        from: sourceSquare,
        to: targetSquare,
        promotion: 'q',
      });

      setSelectedSquare(null);
      setPossibleMoves([]);
      return true;
    },
    [chess, playerColor, onMoveAttempt]
  );

  const isCheck = useMemo(() => chess.isCheck(), [chess]);
  const turn = useMemo(() => chess.turn(), [chess]);

  return {
    chess,
    fen,
    turn,
    isCheck,
    selectedSquare,
    possibleMoves,
    premove,
    syncFen,
    onSquareClick,
    onPieceDrop,
    clearPremove: () => setPremove(null),
  };
};
