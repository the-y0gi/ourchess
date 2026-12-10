'use client';

import { useState, useCallback, useMemo, useRef } from 'react';
import { Chess, Square } from 'chess.js';

interface UseChessGameProps {
  initialFen?: string;
  playerColor?: 'w' | 'b' | 'spectator';
  isGameActive?: boolean;
  onMoveAttempt?: (move: {
    from: string;
    to: string;
    promotion?: string;
    san?: string;
    fenAfter?: string;
  }) => void;
}

export const useChessGame = ({
  initialFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  playerColor = 'w',
  isGameActive = true,
  onMoveAttempt,
}: UseChessGameProps) => {
  const [chess, setChess] = useState(() => new Chess(initialFen));
  const [fen, setFen] = useState(initialFen);
  const fenRef = useRef(initialFen);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<string[]>([]);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);

  // Sync FEN when server updates state (skip no-op syncs so active clicks aren't cleared)
  const syncFen = useCallback((newFen: string) => {
    if (!newFen || newFen === fenRef.current) return;
    try {
      const newGame = new Chess(newFen);
      fenRef.current = newFen;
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

  // Validate locally, apply optimistically so drag/click never rubber-bands, and emit to server
  const executeLocalMove = useCallback(
    (from: Square, to: Square): boolean => {
      try {
        const nextGame = new Chess(chess.fen());
        const legalVerbose = nextGame.moves({ square: from, verbose: true });
        const matched = legalVerbose.find((m) => m.to === to);
        if (!matched) return false;

        const moveResult = nextGame.move({
          from,
          to,
          promotion: matched.promotion ? 'q' : undefined,
        });
        if (!moveResult) return false;

        const nextFen = nextGame.fen();
        fenRef.current = nextFen;
        setChess(nextGame);
        setFen(nextFen);
        setSelectedSquare(null);
        setPossibleMoves([]);

        onMoveAttempt?.({
          from,
          to,
          promotion: moveResult.promotion,
          san: moveResult.san,
          fenAfter: nextFen,
        });
        return true;
      } catch {
        return false;
      }
    },
    [chess, onMoveAttempt]
  );

  // Square Click Handler (for Mobile tap-to-move & desktop click)
  const onSquareClick = useCallback(
    (square: Square) => {
      if (playerColor === 'spectator' || !isGameActive) return;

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
      if (selectedSquare && selectedSquare !== square) {
        if (executeLocalMove(selectedSquare, square)) {
          return;
        }
      }

      // Toggle off if re-clicking same square, or select own piece
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setPossibleMoves([]);
        return;
      }

      const piece = chess.get(square);
      if (piece && piece.color === playerColor) {
        setSelectedSquare(square);
        setPossibleMoves(getPossibleMovesForSquare(square));
      } else {
        setSelectedSquare(null);
        setPossibleMoves([]);
      }
    },
    [chess, playerColor, isGameActive, selectedSquare, getPossibleMovesForSquare, executeLocalMove]
  );

  // Drag-and-drop handler for react-chessboard
  const onPieceDrop = useCallback(
    (sourceSquare: Square, targetSquare: Square): boolean => {
      if (playerColor === 'spectator' || !isGameActive) return false;

      if (chess.turn() !== playerColor) return false;

      // Tiny mouse jitter on click should act as a click-select rather than an invalid drop
      if (sourceSquare === targetSquare) {
        onSquareClick(sourceSquare);
        return false;
      }

      return executeLocalMove(sourceSquare, targetSquare);
    },
    [chess, playerColor, isGameActive, executeLocalMove, onSquareClick]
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
