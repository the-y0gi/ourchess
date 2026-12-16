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

export interface ReplayCapturedItem {
  type: string;
  color: 'w' | 'b';
}

export interface ReplayStepSnapshot {
  captured: {
    w: ReplayCapturedItem[];
    b: ReplayCapturedItem[];
  };
  wasCapture: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
}

/**
 * Computes per-ply captured piece trays and sound hints for full-fidelity match replay.
 */
export const buildReplayStepSnapshots = (rawMoves: RawRoomMove[] = []): ReplayStepSnapshot[] => {
  const chess = new Chess(STARTING_FEN);
  const snapshots: ReplayStepSnapshot[] = [];
  const capW: ReplayCapturedItem[] = [];
  const capB: ReplayCapturedItem[] = [];

  for (const raw of rawMoves) {
    try {
      const applied = raw.san
        ? chess.move(raw.san)
        : raw.from && raw.to
          ? chess.move({ from: raw.from, to: raw.to, promotion: 'q' })
          : null;

      if (!applied) {
        snapshots.push({
          captured: { w: [...capW], b: [...capB] },
          wasCapture: false,
          isCheck: false,
          isCheckmate: false,
        });
        continue;
      }

      if (applied.captured) {
        if (applied.color === 'w') {
          capW.push({ type: applied.captured, color: 'b' });
        } else {
          capB.push({ type: applied.captured, color: 'w' });
        }
      }

      snapshots.push({
        captured: { w: [...capW], b: [...capB] },
        wasCapture: Boolean(applied.captured),
        isCheck: chess.isCheck(),
        isCheckmate: chess.isCheckmate(),
      });
    } catch {
      snapshots.push({
        captured: { w: [...capW], b: [...capB] },
        wasCapture: false,
        isCheck: false,
        isCheckmate: false,
      });
    }
  }

  return snapshots;
};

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
 * Computes active turn, check state & checked king square for any inspected FEN snapshot.
 */
export const inspectFenStatus = (
  targetFen: string
): { turn: 'w' | 'b'; isCheck: boolean; checkedKingSquare: string | null } => {
  try {
    const chess = new Chess(targetFen);
    const turn = chess.turn();
    const isCheck = chess.isCheck();
    let checkedKingSquare: string | null = null;

    if (isCheck) {
      const board = chess.board();
      for (let r = 0; r < 8 && !checkedKingSquare; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = board[r][c];
          if (cell && cell.type === 'k' && cell.color === turn) {
            checkedKingSquare = cell.square;
            break;
          }
        }
      }
    }

    return {
      turn,
      isCheck,
      checkedKingSquare,
    };
  } catch {
    return {
      turn: targetFen.split(' ')[1] === 'b' ? 'b' : 'w',
      isCheck: false,
      checkedKingSquare: null,
    };
  }
};
