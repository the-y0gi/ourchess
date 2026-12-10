import { Chess } from 'chess.js';

export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface MoveTimelineEntry {
  san: string;
  from: string;
  to: string;
  fen: string;
}

export interface RawRoomMove {
  san?: string;
  from?: string;
  to?: string;
  fen?: string;
}

/**
 * Reconstructs a consistent move-by-move timeline (with guaranteed from/to/fen per ply)
 * from initial room join payloads, safely handling partial or legacy move records.
 */
export const buildTimelineFromMoves = (rawMoves: RawRoomMove[] = []): MoveTimelineEntry[] => {
  const chess = new Chess(STARTING_FEN);
  const timeline: MoveTimelineEntry[] = [];

  for (const raw of rawMoves) {
    if (raw.from && raw.to && raw.san && raw.fen) {
      timeline.push({
        san: raw.san,
        from: raw.from,
        to: raw.to,
        fen: raw.fen,
      });
      try {
        chess.load(raw.fen);
      } catch {
        // Ignore non-standard FEN mid-loop; fallback branch handles replay if needed
      }
      continue;
    }

    try {
      const applied = raw.san
        ? chess.move(raw.san)
        : raw.from && raw.to
          ? chess.move({ from: raw.from, to: raw.to, promotion: 'q' })
          : null;
      if (applied) {
        timeline.push({
          san: applied.san,
          from: applied.from,
          to: applied.to,
          fen: chess.fen(),
        });
      }
    } catch {
      // Skip malformed entry safely rather than breaking live room render
    }
  }

  return timeline;
};

/**
 * Computes active turn & check state for any inspected FEN snapshot.
 */
export const inspectFenStatus = (targetFen: string): { turn: 'w' | 'b'; isCheck: boolean } => {
  try {
    const chess = new Chess(targetFen);
    return {
      turn: chess.turn(),
      isCheck: chess.isCheck(),
    };
  } catch {
    return {
      turn: targetFen.split(' ')[1] === 'b' ? 'b' : 'w',
      isCheck: false,
    };
  }
};
