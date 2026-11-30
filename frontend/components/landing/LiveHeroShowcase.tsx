'use client';

import { useState, useMemo, useCallback, useSyncExternalStore } from 'react';
import { Chess, Square } from 'chess.js';
import { motion } from 'framer-motion';
import { Mic, MousePointerClick, Shuffle, Swords } from 'lucide-react';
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
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

// Diverse mid-game positions with scattered pieces alternating White Move / Black Move
const RANDOM_MIDGAME_FENS = [
  'r2q1rk1/pp2bppp/2n1pn2/2bp4/3NP3/2N1BP2/PPPQ2PP/2KR1B1R w - - 0 10',
  'r1b2rk1/1pq2ppp/p1np1n2/4p3/2B1P3/2NP1N2/PPPQ1PPP/R3R1K1 b - - 2 11',
  '2rq1rk1/pb1nbppp/1p2pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQR1K1 w - - 4 11',
  '2r2rk1/pp1bqppp/3p1n2/2pPn3/4P3/2N2N2/PPQ1BPPP/R2R2K1 b - - 1 14',
  'r4rk1/1bq1bppp/p2p1n2/1ppNp3/4P3/1BNP1N2/PPP2PPP/R2Q1RK1 w - - 0 12',
  '3r2k1/1p3ppp/p1n2n2/2b1p3/4P3/1PN1BP2/P1P2P1P/2KR2R1 b - - 0 18',
  'r2qr1k1/1b1nbppp/p2p1n2/1p2p3/3PP3/1BN2N2/PPPBQPPP/R3R1K1 w - - 2 13',
  '2kr3r/ppqb1ppp/2n1pn2/3p4/1bPP4/2N1PN2/PP1B1PPP/R2QKB1R b KQ - 4 9',
];

const CLIENT_INITIAL_INDEX =
  typeof window !== 'undefined' ? Math.floor(Math.random() * RANDOM_MIDGAME_FENS.length) : 0;

const emptySubscribe = () => () => {};
const getClientInitialIndex = () => CLIENT_INITIAL_INDEX;
const getServerInitialIndex = () => 0;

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

export const LiveHeroShowcase = ({ username }: LiveHeroShowcaseProps) => {
  const initialIdx = useSyncExternalStore(
    emptySubscribe,
    getClientInitialIndex,
    getServerInitialIndex
  );

  const [boardState, setBoardState] = useState<{
    idx: number;
    fen: string;
    moveCount: number;
    lastMove: { from: Square; to: Square } | null;
  } | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const sounds = useSoundEffects();

  const activeIdx = boardState ? boardState.idx : initialIdx;
  const activeFen = boardState ? boardState.fen : RANDOM_MIDGAME_FENS[initialIdx];
  const moveCount = boardState ? boardState.moveCount : 0;
  const lastMove = boardState ? boardState.lastMove : null;

  const game = useMemo(() => new Chess(activeFen), [activeFen]);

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

  // Interactive square click handler using chess.js
  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (isCheckmate || isDraw) return;

      if (selectedSquare && legalTargets.has(sq)) {
        const nextGame = new Chess(activeFen);
        const move = nextGame.move({ from: selectedSquare, to: sq, promotion: 'q' });
        if (move) {
          setBoardState({
            idx: activeIdx,
            fen: nextGame.fen(),
            moveCount: moveCount + 1,
            lastMove: { from: selectedSquare, to: sq },
          });
          setSelectedSquare(null);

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

      const piece = game.get(sq);
      if (piece && piece.color === currentTurn) {
        setSelectedSquare((prev) => (prev === sq ? null : sq));
      } else {
        setSelectedSquare(null);
      }
    },
    [
      isCheckmate,
      isDraw,
      selectedSquare,
      legalTargets,
      activeFen,
      activeIdx,
      moveCount,
      game,
      currentTurn,
      sounds,
    ]
  );

  // Pick a random scattered board position (alternating White Move / Black Move)
  const handleShuffleBoard = () => {
    let nextIdx = Math.floor(Math.random() * RANDOM_MIDGAME_FENS.length);
    if (nextIdx === activeIdx) {
      nextIdx = (activeIdx + 1) % RANDOM_MIDGAME_FENS.length;
    }
    setBoardState({
      idx: nextIdx,
      fen: RANDOM_MIDGAME_FENS[nextIdx],
      moveCount: 0,
      lastMove: null,
    });
    setSelectedSquare(null);
    sounds.playMove(true);
  };

  const turnLabel = currentTurn === 'w' ? 'White Move' : 'Black Move';
  const statusText = isCheckmate
    ? `Checkmate! ${currentTurn === 'w' ? 'Black' : 'White'} wins`
    : isDraw
    ? 'Draw'
    : isCheck
    ? `Check — ${turnLabel}`
    : `Tap ${currentTurn === 'w' ? 'White' : 'Black'} piece to play`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 }}
      className="relative w-full max-w-[440px] xl:max-w-[465px] mx-auto"
    >
      {/* Ambient Glow Behind Arena Card */}
      <div className="absolute -inset-6 bg-[#d4ff00]/12 blur-3xl rounded-full pointer-events-none" />

      {/* Main Playable Board Card */}
      <div
        className="relative z-10 rounded-[1.85rem] bg-[var(--surface)] border-2 border-[var(--border)] p-3.5 sm:p-4"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Top Bar (Black Side + Randomize Board Button) */}
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-2xl border mb-2.5 transition-colors ${
            currentTurn === 'b' && !isCheckmate && !isDraw
              ? 'bg-[#d4ff00]/16 border-[#d4ff00]/60'
              : 'bg-[var(--surface-hover)] border-[var(--border)]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {/* High-Contrast Neutral Backing so Black King Reads Sharply */}
            <div className="w-7 h-7 rounded-lg bg-[#e4e4e7] border border-zinc-300 flex items-center justify-center p-0.5 shadow-xs">
              <SpiralKing color="b" />
            </div>
            <div>
              <span className="text-xs font-extrabold tracking-tight block text-[var(--text)]">
                Black Pieces
              </span>
              {currentTurn === 'b' && !isCheckmate && !isDraw ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[var(--lime-text)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] border border-zinc-900 animate-pulse" />
                  Black Move
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Waiting
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleShuffleBoard}
            title="Load another random chess position"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface)] hover:bg-[#d4ff00] hover:text-zinc-950 border border-[var(--border)] text-[11px] font-bold text-[var(--text)] transition-colors cursor-pointer"
          >
            <Shuffle className="w-3 h-3" />
            <span>Randomize</span>
          </button>
        </div>

        {/* Interactive 8x8 Random Chessboard */}
        <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] aspect-square w-full grid grid-cols-8 grid-rows-8 select-none shadow-inner">
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const sq = `${file}${rank}` as Square;
              const isDarkSquare = (rIdx + fIdx) % 2 === 1;
              const piece = game.get(sq);
              const isSelected = selectedSquare === sq;
              const isLastMoveSq = lastMove?.from === sq || lastMove?.to === sq;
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
                      ? 'rgba(212, 255, 0, 0.48)'
                      : isLastMoveSq
                      ? 'rgba(212, 255, 0, 0.24)'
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

        {/* Unmistakable Turn Banner (White Move / Black Move) + Status */}
        <div className="flex items-center justify-between gap-2 px-1.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border shrink-0 ${
                currentTurn === 'w'
                  ? 'bg-white text-zinc-950 border-zinc-300 shadow-xs'
                  : 'bg-zinc-900 text-[#d4ff00] border-zinc-700 shadow-xs'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full border ${
                  currentTurn === 'w'
                    ? 'bg-zinc-100 border-zinc-500'
                    : 'bg-[#d4ff00] border-zinc-950'
                }`}
              />
              {turnLabel}
            </span>

            <span className="flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)] truncate">
              <MousePointerClick className="w-3 h-3 text-[var(--lime-text)] shrink-0" />
              <span className="truncate">{statusText}</span>
            </span>
          </div>

          <span className="font-mono text-[10px] text-[var(--lime-text)] font-bold shrink-0">
            {moveCount > 0 ? `${moveCount} ${moveCount === 1 ? 'ply' : 'plies'}` : 'Interactive'}
          </span>
        </div>

        {/* Bottom Bar (White Side) */}
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-2xl border transition-colors ${
            currentTurn === 'w' && !isCheckmate && !isDraw
              ? 'bg-[#d4ff00]/16 border-[#d4ff00]/60'
              : 'bg-[var(--surface-hover)] border-[var(--border)]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white border border-zinc-300 flex items-center justify-center p-0.5 shadow-xs">
              <SpiralKing color="w" />
            </div>
            <div>
              <span className="text-xs font-extrabold tracking-tight block text-[var(--text)]">
                {displayName} (White)
              </span>
              {currentTurn === 'w' && !isCheckmate && !isDraw ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[var(--lime-text)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] border border-zinc-900 animate-pulse" />
                  White Move
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Waiting
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#d4ff00] border border-[var(--lime-btn-border)] text-zinc-950 text-[11px] font-black shadow-sm">
            <Mic className="w-3 h-3 stroke-[2.5]" />
            <span>Voice Ready</span>
          </div>
        </div>
      </div>

      {/* Bottom-Left Feature Badge */}
      <motion.div
        animate={{ y: [0, 3, 0] }}
        transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
        className="hidden sm:flex absolute -bottom-3.5 left-5 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-950 text-[#d4ff00] border-2 border-[var(--surface)] shadow-xl text-[11px] font-extrabold tracking-tight"
      >
        <Swords className="w-3.5 h-3.5" />
        <span>Voice &amp; 3D Captures Inside Every Match</span>
      </motion.div>
    </motion.div>
  );
};
