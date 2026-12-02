import { Chess, type PieceSymbol, type Square } from 'chess.js';

export interface CheckmateAttackerInfo {
  square: string;
  type: PieceSymbol;
}

export interface CheckmateSupportRay {
  from: string;
  to: string;
  type: PieceSymbol;
}

export interface CheckmateBreakdown {
  kingSquare: string;
  loserColor: 'w' | 'b';
  winnerColor: 'w' | 'b';
  checkingPieces: CheckmateAttackerInfo[];
  supportRays: CheckmateSupportRay[];
  blockedEscapeSquares: string[];
}

const FILES = 'abcdefgh';

const getAdjacentSquares = (sq: string): string[] => {
  const fileIdx = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]);
  if (fileIdx === -1 || Number.isNaN(rank)) return [];

  const neighbors: string[] = [];
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const nf = fileIdx + df;
      const nr = rank + dr;
      if (nf >= 0 && nf < 8 && nr >= 1 && nr <= 8) {
        neighbors.push(`${FILES[nf]}${nr}`);
      }
    }
  }
  return neighbors;
};

/**
 * Computes an exact chess.js breakdown of a checkmate position:
 * - Defeated King square
 * - All pieces directly giving check (including double checks)
 * - Adjacent escape squares controlled by opponent pieces (accounting for King x-rays)
 * - Supporting/cutoff helper rays showing every piece sealing off the King
 */
export const analyzeCheckmatePosition = (fen: string): CheckmateBreakdown | null => {
  try {
    const chess = new Chess(fen);
    if (!chess.isCheckmate()) return null;

    const loserColor = chess.turn();
    const winnerColor = loserColor === 'w' ? 'b' : 'w';

    let kingSquare: string | null = null;
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const cell = board[r][f];
        if (cell?.type === 'k' && cell.color === loserColor) {
          kingSquare = `${FILES[f]}${8 - r}`;
          break;
        }
      }
      if (kingSquare) break;
    }
    if (!kingSquare) return null;

    const directCheckerSquares = chess.attackers(kingSquare as Square, winnerColor);
    const checkingSet = new Set<string>(directCheckerSquares);
    const checkingPieces: CheckmateAttackerInfo[] = directCheckerSquares
      .map((sq) => ({
        square: sq,
        type: chess.get(sq as Square)?.type || 'q',
      }));

    // Remove the defeated King temporarily so slider rays behind the King count accurately on escape squares
    const scratch = new Chess(fen);
    scratch.remove(kingSquare as Square);

    const blockedEscapeSquares: string[] = [];
    const supportRays: CheckmateSupportRay[] = [];
    const seenRayKeys = new Set<string>();
    const seenSupportFrom = new Set<string>();

    for (const adjSq of getAdjacentSquares(kingSquare)) {
      const pieceOnAdj = chess.get(adjSq as Square);
      // Friendly blocking pieces stay clear; inspect empty squares & guarded enemy checking/helper pieces
      if (pieceOnAdj?.color === loserColor) continue;

      const controllers = scratch.attackers(adjSq as Square, winnerColor);
      if (controllers.length === 0) continue;

      blockedEscapeSquares.push(adjSq);

      for (const attSq of controllers) {
        if (attSq === adjSq) continue;
        // Skip redundant cutoff rays from pieces already shooting primary check beams directly at the King
        // unless adjSq holds another attacker being protected
        if (checkingSet.has(attSq) && !pieceOnAdj) continue;

        const key = `${attSq}->${adjSq}`;
        if (seenRayKeys.has(key) || seenSupportFrom.has(attSq)) continue;

        seenRayKeys.add(key);
        seenSupportFrom.add(attSq);
        supportRays.push({
          from: attSq,
          to: adjSq,
          type: chess.get(attSq as Square)?.type || 'q',
        });

        if (supportRays.length >= 6) break;
      }
      if (supportRays.length >= 6) break;
    }

    return {
      kingSquare,
      loserColor,
      winnerColor,
      checkingPieces,
      supportRays,
      blockedEscapeSquares,
    };
  } catch {
    return null;
  }
};
