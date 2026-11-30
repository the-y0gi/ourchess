'use client';

import { useState, useMemo, useCallback } from 'react';
import { Chess, Square } from 'chess.js';
import { motion } from 'framer-motion';
import { Eye, Mic, Swords, RotateCcw, MousePointerClick } from 'lucide-react';
import {
  SpiralKing,
  SpiralQueen,
  SpiralRook,
  SpiralBishop,
  SpiralKnight,
  SpiralPawn,
} from '@/components/board/SpiralChessPieces';
import { useSoundEffects } from '@/hooks/useSoundEffects';

interface LiveHeroShowcaseProps {
  username: string;
  liveRoomsCount: number;
  onJoinFirstLiveRoom?: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const renderPiece = (type: string, color: 'w' | 'b') => {
  switch (type) {
    case 'k':
      return <SpiralKing color={color} />;
    case 'q':
      return <SpiralQueen color={color} />;
    case 'r':
      return <SpiralRook color={color} />;
    case 'b':
      return <SpiralBishop color={color} />;
    case 'n':
      return <SpiralKnight color={color} />;
    default:
      return <SpiralPawn color={color} />;
  }
};

export const LiveHeroShowcase = ({
  username,
  liveRoomsCount,
  onJoinFirstLiveRoom,
}: LiveHeroShowcaseProps) => {
  const [game, setGame] = useState(() => new Chess());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const sounds = useSoundEffects();

  const displayName = (username || '').trim() || 'You';
  const currentTurn = game.turn(); // 'w' or 'b'
  const isCheck = game.isCheck();
  const isCheckmate = game.isCheckmate();
  const isDraw = game.isDraw();

  // Compute legal destinations for selected square
  const legalTargets = useMemo(() => {
    if (!selectedSquare) return new Map<string, boolean>();
    const moves = game.moves({ square: selectedSquare, verbose: true });
    const map = new Map<string, boolean>();
    moves.forEach((m) => {
      map.set(m.to, Boolean(m.captured));
    });
    return map;
  }, [game, selectedSquare]);

  // Real playable square click handler using chess.js
  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (isCheckmate || isDraw) return;

      // Attempt move if clicking a legal destination
      if (selectedSquare && legalTargets.has(sq)) {
        const nextGame = new Chess(game.fen());
        const move = nextGame.move({ from: selectedSquare, to: sq, promotion: 'q' });
        if (move) {
          setGame(nextGame);
          setSelectedSquare(null);
          setMoveCount((c) => c + 1);

          if (nextGame.isCheckmate()) {
            sounds.playCheckmate(true);
          } else if (nextGame.isCheck()) {
            sounds.playCheck(true);
          } else if (move.captured) {
            sounds.playCapture(true);
          } else {
            sounds.playMove(true);
          }
          return;
        }
      }

      // Select piece belonging to active turn
      const piece = game.get(sq);
      if (piece && piece.color === currentTurn) {
        setSelectedSquare((prev) => (prev === sq ? null : sq));
      } else {
        setSelectedSquare(null);
      }
    },
    [game, selectedSquare, legalTargets, currentTurn, isCheckmate, isDraw, sounds]
  );

  const handleReset = () => {
    setGame(new Chess());
    setSelectedSquare(null);
    setMoveCount(0);
  };

  const statusText = isCheckmate
    ? `Checkmate! ${currentTurn === 'w' ? 'Black' : 'White'} wins`
    : isDraw
    ? 'Draw'
    : isCheck
    ? `Check — ${currentTurn === 'w' ? 'White' : 'Black'} to move`
    : `${currentTurn === 'w' ? 'White' : 'Black'} to move`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 }}
      className="relative w-full max-w-[440px] xl:max-w-[465px] mx-auto"
    >
      {/* Ambient Glow Behind Arena Card */}
      <div className="absolute -inset-6 bg-[#d4ff00]/12 blur-3xl rounded-full pointer-events-none" />

      {/* Top-Right Status Pill (Real Live Room Count or Warm-Up label) */}
      <motion.div
        animate={{ y: [0, -3, 0] }}
        transition={{ repeat: Infinity, duration: 3.5, ease: 'easeInOut' }}
        onClick={liveRoomsCount > 0 ? onJoinFirstLiveRoom : undefined}
        className={`hidden sm:flex absolute -top-3.5 right-5 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-950 text-white border-2 border-[var(--surface)] shadow-xl text-[11px] font-bold tracking-tight ${
          liveRoomsCount > 0 ? 'cursor-pointer hover:border-[#d4ff00]' : ''
        }`}
      >
        <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse shadow-sm shadow-[#d4ff00]" />
        <Eye className="w-3.5 h-3.5 text-[#d4ff00]" />
        <span>
          {liveRoomsCount > 0
            ? `${liveRoomsCount} Live ${liveRoomsCount === 1 ? 'Match' : 'Matches'}`
            : 'Warm-Up Board'}
        </span>
      </motion.div>

      {/* Main Playable Board Card */}
      <div
        className="relative z-10 rounded-[1.85rem] bg-[var(--surface)] border-2 border-[var(--border)] p-3.5 sm:p-4"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Top Bar (Black Player Side) */}
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-2xl border mb-2.5 transition-colors ${
            currentTurn === 'b' && !isCheckmate && !isDraw
              ? 'bg-[#d4ff00]/12 border-[#d4ff00]/45'
              : 'bg-[var(--surface-hover)] border-[var(--border)]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center p-0.5">
              <SpiralKing color="b" />
            </div>
            <div>
              <span className="text-xs font-extrabold tracking-tight block">Black Pieces</span>
              <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                {currentTurn === 'b' && !isCheckmate ? 'Your move (tap to play)' : 'Waiting'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            title="Reset board"
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--surface)] hover:bg-[#d4ff00] hover:text-zinc-950 border border-[var(--border)] text-[11px] font-bold text-[var(--text-muted)] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        {/* Real Interactive 8x8 Chessboard powered by chess.js */}
        <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] aspect-square w-full grid grid-cols-8 grid-rows-8 select-none shadow-inner">
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const sq = `${file}${rank}` as Square;
              const isDarkSquare = (rIdx + fIdx) % 2 === 1;
              const piece = game.get(sq);
              const isSelected = selectedSquare === sq;
              const hasLegalMove = legalTargets.has(sq);
              const isCaptureTarget = legalTargets.get(sq) === true;
              const isKingInCheck = isCheck && piece?.type === 'k' && piece.color === currentTurn;

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  aria-label={`Square ${sq}`}
                  className="relative flex items-center justify-center transition-colors cursor-pointer hover:brightness-110"
                  style={{
                    backgroundColor: isKingInCheck
                      ? 'rgba(244, 63, 94, 0.55)'
                      : isSelected
                      ? 'rgba(212, 255, 0, 0.45)'
                      : isDarkSquare
                      ? 'var(--board-dark)'
                      : 'var(--board-light)',
                  }}
                >
                  {piece && (
                    <div className="w-[88%] h-[88%] relative z-10">
                      {renderPiece(piece.type, piece.color)}
                    </div>
                  )}

                  {/* Legal Move Dot */}
                  {hasLegalMove && !isCaptureTarget && (
                    <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#d4ff00] shadow-md ring-2 ring-zinc-950/35 z-20" />
                  )}

                  {/* Capture Target Ring */}
                  {isCaptureTarget && (
                    <span className="absolute inset-1 rounded-full border-[2.5px] border-[#d4ff00] ring-1 ring-zinc-950/30 animate-pulse z-20" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Clean Status Bar Between Board & White Bar */}
        <div className="flex items-center justify-between px-2 py-1.5 text-[10px] font-semibold text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5">
            <MousePointerClick className="w-3 h-3 text-[var(--lime-text)]" />
            {moveCount === 0 ? 'Tap any White piece to try a move' : statusText}
          </span>
          <span className="font-mono text-[var(--lime-text)] font-bold">
            {moveCount > 0 ? `${moveCount} ${moveCount === 1 ? 'ply' : 'plies'}` : 'Playable'}
          </span>
        </div>

        {/* Bottom Bar (White Player Side) */}
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-2xl border transition-colors ${
            currentTurn === 'w' && !isCheckmate && !isDraw
              ? 'bg-[#d4ff00]/15 border-[#d4ff00]/45'
              : 'bg-[var(--surface-hover)] border-[var(--border)]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white border border-zinc-300 flex items-center justify-center p-0.5">
              <SpiralKing color="w" />
            </div>
            <div>
              <span className="text-xs font-extrabold tracking-tight block">{displayName} (White)</span>
              <span className="text-[10px] font-bold text-[var(--lime-text)]">
                {currentTurn === 'w' && !isCheckmate ? 'White to move' : 'White'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#d4ff00] border border-[var(--lime-btn-border)] text-zinc-950 text-[11px] font-black shadow-sm">
            <Mic className="w-3 h-3 stroke-[2.5]" />
            <span>Voice Ready</span>
          </div>
        </div>
      </div>

      {/* Bottom-Left Real Feature Badge */}
      <motion.div
        animate={{ y: [0, 3, 0] }}
        transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
        className="hidden sm:flex absolute -bottom-3.5 left-5 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-950 text-[#d4ff00] border-2 border-[var(--surface)] shadow-xl text-[11px] font-extrabold tracking-tight"
      >
        <Swords className="w-3.5 h-3.5" />
        <span>Voice & 3D Captures Inside Every Match</span>
      </motion.div>
    </motion.div>
  );
};
