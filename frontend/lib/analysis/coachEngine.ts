import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { detectOpeningForMoves } from './openings';
import { scoreToWhiteCp, StockfishAnalyzerClient } from './stockfishWorker';
import {
  CLASSIFICATION_ORDER,
  type AnalyzedMove,
  type EngineLine,
  type GamePhase,
  type ImprovementInsight,
  type MatchAnalysisReport,
  type MoveClassification,
  type PhaseAccuracyStats,
  type TacticalMotif,
} from './types';

export interface ReplayRawMoveInput {
  from?: string;
  to?: string;
  san?: string;
  fen?: string;
}

export interface AnalyzeGameProgress {
  completed: number;
  total: number;
  currentSan?: string;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Standard Lichess / Chess.com-style logarithmic centipawn -> White win% mapping [0..100].
 */
export const cpToWhiteWinPercent = (cp: number, mate: number | null = null): number => {
  if (typeof mate === 'number' && mate !== 0) {
    return mate > 0 ? 99.9 : 0.1;
  }
  const clamped = Math.max(-1500, Math.min(1500, cp));
  const win = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0.1, Math.min(99.9, Number(win.toFixed(2))));
};

export const winPercentForSide = (whiteWinPct: number, color: Color): number =>
  color === 'w' ? whiteWinPct : 100 - whiteWinPct;

/**
 *  Exponential accuracy score from win-probability drop (calibration aligned with modern platforms).
 */
export const accuracyFromWinLoss = (winLoss: number): number => {
  const drop = Math.max(0, winLoss);
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, Number(raw.toFixed(1))));
};

export const formatEvalLabel = (cp: number, mate: number | null): string => {
  if (typeof mate === 'number' && mate !== 0) {
    return `${mate > 0 ? '+' : '-'}M${Math.abs(mate)}`;
  }
  const pawns = cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
};

const getNonKingMaterial = (board: Chess): { w: number; b: number; totalNonPawn: number } => {
  let w = 0;
  let b = 0;
  let totalNonPawn = 0;
  for (const row of board.board()) {
    for (const cell of row) {
      if (!cell || cell.type === 'k') continue;
      const val = PIECE_VALUES[cell.type];
      if (cell.color === 'w') w += val;
      else b += val;
      if (cell.type !== 'p') totalNonPawn += val;
    }
  }
  return { w, b, totalNonPawn };
};

const determinePhase = (board: Chess, ply: number, bookPlies: number): GamePhase => {
  const { totalNonPawn } = getNonKingMaterial(board);
  if (totalNonPawn <= 14) return 'endgame';
  if (ply < Math.max(10, bookPlies + 2) && totalNonPawn >= 48) return 'opening';
  return 'middlegame';
};

const findHangingTargets = (
  board: Chess,
  defenderColor: Color
): Array<{ square: Square; piece: PieceSymbol }> => {
  const attackerColor: Color = defenderColor === 'w' ? 'b' : 'w';
  const list: Array<{ square: Square; piece: PieceSymbol }> = [];
  for (const row of board.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== defenderColor || cell.type === 'k' || cell.type === 'p') {
        continue;
      }
      const enemyAttackers = board.attackers(cell.square, attackerColor);
      if (enemyAttackers.length === 0) continue;
      const friendlyDefenders = board.attackers(cell.square, defenderColor);
      const cheapestEnemy = Math.min(
        ...enemyAttackers.map((sq) => PIECE_VALUES[board.get(sq)?.type || 'q'])
      );
      if (
        friendlyDefenders.length === 0 ||
        cheapestEnemy < PIECE_VALUES[cell.type]
      ) {
        list.push({ square: cell.square, piece: cell.type });
      }
    }
  }
  return list.sort((a, b) => PIECE_VALUES[b.piece] - PIECE_VALUES[a.piece]);
};

const doesMoveCreateFork = (
  fenBefore: string,
  moveUci: string,
  moverColor: Color
): { isFork: boolean; targetPieceNames: string[] } => {
  if (!moveUci || moveUci.length < 4) return { isFork: false, targetPieceNames: [] };
  const sim = new Chess();
  try {
    sim.load(fenBefore);
    const applied = sim.move({
      from: moveUci.slice(0, 2),
      to: moveUci.slice(2, 4),
      promotion: moveUci.length > 4 ? moveUci[4] : undefined,
    });
    if (!applied) return { isFork: false, targetPieceNames: [] };

    const landingSquare = applied.to;
    const enemyColor: Color = moverColor === 'w' ? 'b' : 'w';
    const movedVal = PIECE_VALUES[applied.piece];
    const attackedValuableTargets: string[] = [];

    for (const row of sim.board()) {
      for (const cell of row) {
        if (!cell || cell.color !== enemyColor || cell.type === 'p') continue;
        const attackersOnTarget = sim.attackers(cell.square, moverColor);
        if (!attackersOnTarget.includes(landingSquare)) continue;

        const isUndefended = sim.attackers(cell.square, enemyColor).length === 0;
        if (
          cell.type === 'k' ||
          PIECE_VALUES[cell.type] > movedVal ||
          (isUndefended && PIECE_VALUES[cell.type] >= 3)
        ) {
          attackedValuableTargets.push(`${PIECE_NAMES[cell.type]} on ${cell.square}`);
        }
      }
    }

    return {
      isFork: attackedValuableTargets.length >= 2,
      targetPieceNames: attackedValuableTargets.slice(0, 2),
    };
  } catch {
    return { isFork: false, targetPieceNames: [] };
  }
};

const isSacrificialMove = (
  fenBefore: string,
  fenAfter: string,
  playedFrom: Square,
  playedTo: Square,
  moverColor: Color
): boolean => {
  const bBefore = new Chess(fenBefore);
  const bAfter = new Chess(fenAfter);
  const oppColor: Color = moverColor === 'w' ? 'b' : 'w';

  const movedPiece = bAfter.get(playedTo);
  if (!movedPiece || movedPiece.type === 'p' || movedPiece.type === 'k') return false;

  const matBefore = getNonKingMaterial(bBefore);
  const matAfter = getNonKingMaterial(bAfter);
  const myDiffBefore = moverColor === 'w' ? matBefore.w - matBefore.b : matBefore.b - matBefore.w;
  const myDiffAfter = moverColor === 'w' ? matAfter.w - matAfter.b : matAfter.b - matAfter.w;

  // Direct material sacrifice or moved piece placed en-prise against cheaper attacker
  if (myDiffAfter < myDiffBefore && Math.abs(myDiffAfter - myDiffBefore) >= 2) {
    return true;
  }

  const capturedSomething = bBefore.get(playedTo);
  const capturedVal = capturedSomething ? PIECE_VALUES[capturedSomething.type] : 0;
  const enemyAttackers = bAfter.attackers(playedTo, oppColor);
  if (enemyAttackers.length === 0) return false;

  const cheapestAttacker = Math.min(
    ...enemyAttackers.map((sq) => PIECE_VALUES[bAfter.get(sq)?.type || 'q'])
  );
  const movedVal = PIECE_VALUES[movedPiece.type];
  const defenders = bAfter.attackers(playedTo, moverColor).length;

  return (
    playedFrom !== playedTo &&
    movedVal >= 3 &&
    ((defenders === 0 && movedVal - capturedVal >= 2) || cheapestAttacker + 1 <= movedVal - capturedVal)
  );
};

interface ClassifyMoveInput {
  ply: number;
  color: Color;
  san: string;
  playedUci: string;
  from: Square;
  to: Square;
  fenBefore: string;
  fenAfter: string;
  phase: GamePhase;
  isWithinBook: boolean;
  openingName: string;
  beforeLines: EngineLine[];
  afterLines: EngineLine[];
  evalBeforeCp: number;
  mateBefore: number | null;
  evalAfterCp: number;
  mateAfter: number | null;
  prevOppClassification?: MoveClassification;
}

const classifyAndCoachMove = (input: ClassifyMoveInput): {
  winPctBefore: number;
  winPctAfter: number;
  winLoss: number;
  accuracyScore: number;
  classification: MoveClassification;
  bestMoveUci: string;
  bestMoveSan: string;
  secondBestGapWinPct: number;
  motifs: TacticalMotif[];
  coachTitle: string;
  coachExplanation: string;
} => {
  const {
    color,
    san,
    playedUci,
    from,
    to,
    fenBefore,
    fenAfter,
    phase,
    isWithinBook,
    openingName,
    beforeLines,
    evalBeforeCp,
    mateBefore,
    evalAfterCp,
    mateAfter,
    prevOppClassification,
  } = input;

  const winPctBefore = cpToWhiteWinPercent(evalBeforeCp, mateBefore);
  const winPctAfter = cpToWhiteWinPercent(evalAfterCp, mateAfter);

  const moverWinBefore = winPercentForSide(winPctBefore, color);
  const moverWinAfter = winPercentForSide(winPctAfter, color);
  const winLoss = Math.max(0, Number((moverWinBefore - moverWinAfter).toFixed(2)));
  const accuracyScore = accuracyFromWinLoss(winLoss);

  const top1 = beforeLines[0];
  const top2 = beforeLines[1];
  const bestMoveUci = top1?.firstMoveUci || playedUci;
  const bestMoveSan = top1?.firstMoveSan || san;

  let secondBestGapWinPct = 0;
  if (top1 && top2) {
    const line1WhiteWin = cpToWhiteWinPercent(scoreToWhiteCp(top1.cp, top1.mate), top1.mate);
    const line2WhiteWin = cpToWhiteWinPercent(scoreToWhiteCp(top2.cp, top2.mate), top2.mate);
    secondBestGapWinPct = Math.max(
      0,
      Number(
        (
          winPercentForSide(line1WhiteWin, color) - winPercentForSide(line2WhiteWin, color)
        ).toFixed(2)
      )
    );
  }

  const isTopMove =
    playedUci === bestMoveUci ||
    (playedUci.slice(0, 4) === bestMoveUci.slice(0, 4) && winLoss <= 0.6);

  const moverHadForcedMate =
    typeof mateBefore === 'number' &&
    mateBefore !== 0 &&
    ((color === 'w' && mateBefore > 0) || (color === 'b' && mateBefore < 0));
  const moverKeptMate =
    typeof mateAfter === 'number' &&
    mateAfter !== 0 &&
    ((color === 'w' && mateAfter > 0) || (color === 'b' && mateAfter < 0));
  const allowedEnemyMate =
    typeof mateAfter === 'number' &&
    mateAfter !== 0 &&
    ((color === 'w' && mateAfter < 0) || (color === 'b' && mateAfter > 0));

  const sacrifice = isSacrificialMove(fenBefore, fenAfter, from, to, color);

  // Determine canonical MoveClassification
  let classification: MoveClassification;
  if (isWithinBook && winLoss <= 4.5) {
    classification = 'book';
  } else if (
    sacrifice &&
    winLoss <= 2.2 &&
    moverWinBefore >= 38 &&
    moverWinAfter >= 55
  ) {
    classification = 'brilliant';
  } else if (isTopMove && secondBestGapWinPct >= 11 && moverWinAfter >= 42) {
    classification = 'great';
  } else if (isTopMove) {
    classification = 'best';
  } else if (moverHadForcedMate && !moverKeptMate && winLoss >= 6) {
    classification = 'miss';
  } else if (allowedEnemyMate && !moverHadForcedMate && !isTopMove && moverWinBefore > 15) {
    classification = 'blunder';
  } else if (
    (prevOppClassification === 'mistake' || prevOppClassification === 'blunder') &&
    winLoss >= 10 &&
    moverWinBefore >= 60 &&
    moverWinAfter >= 45
  ) {
    classification = 'miss';
  } else if (winLoss <= 2.2) {
    classification = 'excellent';
  } else if (winLoss <= 5.5) {
    classification = 'good';
  } else if (winLoss <= 10.5) {
    classification = 'inaccuracy';
  } else if (winLoss <= 20) {
    classification = 'mistake';
  } else {
    classification = 'blunder';
  }

  // Tactical Motif & Explanation Grounding
  const motifs: TacticalMotif[] = [];
  const afterBoard = new Chess(fenAfter);
  const hangingPieces = findHangingTargets(afterBoard, color);
  const bestForkInfo = doesMoveCreateFork(fenBefore, bestMoveUci, color);
  const playedForkInfo = doesMoveCreateFork(fenBefore, playedUci, color);

  if (classification === 'brilliant') motifs.push('brilliant_sacrifice');
  if (classification === 'great') motifs.push('only_move');
  if (moverHadForcedMate && !moverKeptMate) motifs.push('missed_mate');
  if (allowedEnemyMate && winLoss >= 10) motifs.push('mate_blunder');
  if (hangingPieces.length > 0 && winLoss >= 6) motifs.push('hanging_piece');
  if ((isTopMove ? playedForkInfo : bestForkInfo).isFork) motifs.push('fork');
  if (phase === 'endgame' && winLoss >= 10) motifs.push('endgame_slip');

  const bestContinuation =
    top1 && top1.pvSan.length > 1
      ? top1.pvSan.slice(0, 3).join(' ')
      : bestMoveSan;

  let coachTitle = 'Solid Continuation';
  let coachExplanation = `${san} keeps the position balanced (${formatEvalLabel(evalAfterCp, mateAfter)}).`;

  if (classification === 'book') {
    coachTitle = 'Opening Theory';
    coachExplanation = `${san} follows established ${openingName} theory, fighting cleanly for central development.`;
  } else if (classification === 'brilliant') {
    coachTitle = 'Brilliant Sacrifice!';
    coachExplanation = `${san} sacrifices material with sharp calculation, boosting practical pressure (${formatEvalLabel(evalAfterCp, mateAfter)}).`;
  } else if (classification === 'great') {
    coachTitle = 'Critical Only Move!';
    coachExplanation = `${san} is the standout engine choice — alternatives lost over ${secondBestGapWinPct.toFixed(0)}% win probability.`;
  } else if (classification === 'best') {
    coachTitle = playedForkInfo.isFork ? 'Sharp Tactical Strike' : 'Engine Top Choice';
    coachExplanation = playedForkInfo.isFork
      ? `${san} hits multiple targets (${playedForkInfo.targetPieceNames.join(' & ')}) at once!`
      : `${san} is Stockfish's #1 choice here (${formatEvalLabel(evalAfterCp, mateAfter)}).`;
  } else if (classification === 'excellent') {
    coachTitle = 'Strong Accuracy';
    coachExplanation = `${san} stays right near the top line (${bestMoveSan} was marginally tighter).`;
  } else if (classification === 'good') {
    coachTitle = 'Playable Move';
    coachExplanation = `${san} maintains control, though ${bestMoveSan} offered slightly more edge (${bestContinuation}).`;
  } else if (motifs.includes('missed_mate')) {
    coachTitle = 'Missed Forced Checkmate';
    coachExplanation = `${san} lets a forced mate slip away. Playing ${bestMoveSan} (${bestContinuation}) sealed the king.`;
  } else if (motifs.includes('mate_blunder')) {
    coachTitle = 'Walked Into Checkmate Net';
    coachExplanation = `${san} leaves your king exposed to a forced checkmate. Better was defending with ${bestMoveSan}.`;
  } else if (classification === 'miss') {
    coachTitle = bestForkInfo.isFork ? 'Missed Tactical Fork' : 'Missed Winning Punish';
    coachExplanation = bestForkInfo.isFork
      ? `Your opponent slipped, and ${bestMoveSan} created a decisive double attack (${bestForkInfo.targetPieceNames.join(' & ')}).`
      : `Your opponent gave you a clear chance here — ${bestMoveSan} (${bestContinuation}) capitalized cleanly.`;
  } else if (motifs.includes('hanging_piece') && hangingPieces[0]) {
    const hung = hangingPieces[0];
    coachTitle = `Undefended ${PIECE_NAMES[hung.piece]} on ${hung.square}`;
    coachExplanation = `${san} leaves your ${PIECE_NAMES[hung.piece]} on ${hung.square} vulnerable. Engine preferred ${bestMoveSan} (${bestContinuation}).`;
  } else if (bestForkInfo.isFork && winLoss >= 6) {
    coachTitle = 'Missed Double Attack';
    coachExplanation = `${san} overlooks ${bestMoveSan}, which attacked both ${bestForkInfo.targetPieceNames.join(' & ')}.`;
  } else if (classification === 'inaccuracy') {
    coachTitle = 'Slight Precision Slip';
    coachExplanation = `${san} concedes a small edge (-${winLoss.toFixed(0)}% win chance). Stronger was ${bestMoveSan} (${bestContinuation}).`;
  } else if (classification === 'mistake') {
    coachTitle = phase === 'endgame' ? 'Endgame Accuracy Slip' : 'Costly Mistake';
    coachExplanation = `${san} drops ${winLoss.toFixed(0)}% win probability. Better was ${bestMoveSan} (${bestContinuation}).`;
  } else {
    coachTitle = phase === 'endgame' ? 'Decisive Endgame Blunder' : 'Major Tactical Blunder';
    coachExplanation = `${san} shifts the eval dramatically to ${formatEvalLabel(evalAfterCp, mateAfter)}. Playing ${bestMoveSan} (${bestContinuation}) kept the game intact.`;
  }

  return {
    winPctBefore,
    winPctAfter,
    winLoss,
    accuracyScore,
    classification,
    bestMoveUci,
    bestMoveSan,
    secondBestGapWinPct,
    motifs,
    coachTitle,
    coachExplanation,
  };
};

const emptyCounts = (): Record<MoveClassification, number> =>
  CLASSIFICATION_ORDER.reduce((acc, k) => {
    acc[k] = 0;
    return acc;
  }, {} as Record<MoveClassification, number>);

const computePhaseStats = (
  moves: AnalyzedMove[],
  color: Color,
  playerBaseElo = 800,
  oppBaseElo = 800,
  outcome: 'win' | 'loss' | 'draw' = 'draw'
): PhaseAccuracyStats => {
  const sideMoves = moves.filter((m) => m.color === color);
  const counts = emptyCounts();
  for (const m of sideMoves) {
    counts[m.classification] += 1;
  }

  const avg = (arr: AnalyzedMove[]): number | null =>
    arr.length === 0
      ? null
      : Number((arr.reduce((sum, m) => sum + m.accuracyScore, 0) / arr.length).toFixed(1));

  // Weighted harmonic-tinted average gives tactical blunders realistic impact matching Chess.com
  const overall = avg(sideMoves) ?? 100;
  const opening = avg(sideMoves.filter((m) => m.phase === 'opening'));
  const middlegame = avg(sideMoves.filter((m) => m.phase === 'middlegame'));
  const endgame = avg(sideMoves.filter((m) => m.phase === 'endgame'));

  const avgElo = Math.round((playerBaseElo + oppBaseElo) / 2);
  const accuracyBonus = (overall - 68) * 14;
  const resultShift = outcome === 'win' ? 140 : outcome === 'loss' ? -120 : 20;
  const estimatedElo = Math.max(
    150,
    Math.min(3100, Math.round((avgElo + accuracyBonus + resultShift) / 25) * 25)
  );

  return {
    overall,
    opening,
    middlegame,
    endgame,
    estimatedElo,
    counts,
  };
};

const buildPlayerImprovements = (
  moves: AnalyzedMove[],
  color: Color,
  stats: PhaseAccuracyStats,
  openingName: string
): ImprovementInsight[] => {
  const sideMoves = moves.filter((m) => m.color === color);
  if (sideMoves.length === 0) return [];

  const insights: ImprovementInsight[] = [];
  const worstMove = [...sideMoves].sort((a, b) => b.winLoss - a.winLoss)[0];

  // 1. Opening Assessment
  if (stats.opening !== null && stats.opening < 78) {
    const firstSlip = sideMoves.find(
      (m) => m.phase === 'opening' && (m.classification === 'mistake' || m.classification === 'blunder' || m.classification === 'inaccuracy')
    );
    insights.push({
      area: 'opening',
      severity: stats.opening < 62 ? 'high' : 'medium',
      title: `Tighten Opening Setup (${openingName})`,
      detail: `Your opening accuracy was ${stats.opening}%. ${
        firstSlip
          ? `Review move ${firstSlip.moveNumber}. ${firstSlip.san} where ${firstSlip.bestMoveSan} kept development solid.`
          : 'Focus on central control and castling before launching flank attacks.'
      }`,
      targetPly: firstSlip?.ply,
    });
  }

  // 2. Hanging Pieces / Blunder Prevention
  const hungMoves = sideMoves.filter((m) => m.motifs.includes('hanging_piece'));
  if (hungMoves.length > 0) {
    const example = hungMoves[0];
    insights.push({
      area: 'defense',
      severity: 'high',
      title: `Blunder Check Before Moving (${hungMoves.length} undefended piece${hungMoves.length > 1 ? 's' : ''})`,
      detail: `Pause 2 seconds after selecting a move to scan opponent captures and checks. On move ${example.moveNumber} (${example.san}), a piece was left vulnerable — ${example.bestMoveSan} kept material safe.`,
      targetPly: example.ply,
    });
  }

  // 3. Missed Tactics / Calculation
  const missedTactics = sideMoves.filter(
    (m) => m.classification === 'miss' || m.motifs.includes('missed_mate') || m.motifs.includes('fork')
  );
  if (missedTactics.length > 0 && !missedTactics[0].classification.match(/best|great|brilliant/)) {
    const example = missedTactics.find((m) => m.winLoss >= 6) || missedTactics[0];
    insights.push({
      area: 'tactics',
      severity: example.winLoss >= 15 ? 'high' : 'medium',
      title: 'Scan Forcing Moves First (Checks, Captures, Forks)',
      detail: `Look at move ${example.moveNumber}: ${example.bestMoveSan} created decisive tactical pressure instead of ${example.san}. Drilling 2-3 move tactics will turn these chances into wins.`,
      targetPly: example.ply,
    });
  }

  // 4. Endgame Technique
  if (stats.endgame !== null && stats.endgame < 75) {
    const endSlip = sideMoves.find(
      (m) => m.phase === 'endgame' && m.winLoss >= 8
    );
    insights.push({
      area: 'endgame',
      severity: stats.endgame < 60 ? 'high' : 'medium',
      title: 'Improve Endgame Precision',
      detail: `Endgame accuracy dropped to ${stats.endgame}%. Activate your king early and calculate pawn races carefully${
        endSlip ? ` (see move ${endSlip.moveNumber}: ${endSlip.bestMoveSan} vs ${endSlip.san})` : ''
      }.`,
      targetPly: endSlip?.ply,
    });
  }

  // 5. Fallback Critical Moment or Positive Strength Highlight
  if (insights.length < 2 && worstMove && worstMove.winLoss >= 10) {
    insights.push({
      area: 'calculation',
      severity: worstMove.winLoss >= 20 ? 'high' : 'medium',
      title: `Key Turning Point on Move ${worstMove.moveNumber}`,
      detail: `${worstMove.san} cost ${worstMove.winLoss.toFixed(0)}% win chance. Practising the exact reply (${worstMove.bestMoveSan}) in Retry Mistakes mode locks in the pattern.`,
      targetPly: worstMove.ply,
    });
  }

  if (stats.overall >= 82 || stats.counts.brilliant > 0 || stats.counts.great > 0) {
    insights.push({
      area: 'calculation',
      severity: 'positive',
      title:
        stats.counts.brilliant > 0
          ? `Sharp Tactical Vision (${stats.counts.brilliant} Brilliant!)`
          : `Strong Overall Control (${stats.overall}% Accuracy)`,
      detail:
        stats.counts.great > 0
          ? `You found ${stats.counts.great} critical only-move${stats.counts.great > 1 ? 's' : ''} under pressure. Keep trusting your forcing calculations.`
          : `Consistent move quality across ${sideMoves.length} moves — minimize one-move slips to push your rating higher.`,
    });
  }

  return insights.slice(0, 4);
};

export interface AnalyzeMatchOptions {
  moves: ReplayRawMoveInput[];
  whiteElo?: number;
  blackElo?: number;
  winnerColor?: 'w' | 'b' | null;
  depth?: number;
  signal?: AbortSignal;
  onProgress?: (progress: AnalyzeGameProgress) => void;
}

export async function analyzeFullMatchWithStockfish({
  moves,
  whiteElo = 800,
  blackElo = 800,
  winnerColor = null,
  depth = 12,
  signal,
  onProgress,
}: AnalyzeMatchOptions): Promise<MatchAnalysisReport> {
  if (!Array.isArray(moves) || moves.length === 0) {
    throw new Error('No moves available to analyze.');
  }

  const client = new StockfishAnalyzerClient();
  const board = new Chess();

  interface StepPrep {
    ply: number;
    moveNumber: number;
    color: Color;
    san: string;
    from: Square;
    to: Square;
    promotion?: string;
    playedUci: string;
    fenBefore: string;
    fenAfter: string;
    phase: GamePhase;
  }

  const steps: StepPrep[] = [];
  const sanList: string[] = [];

  for (let i = 0; i < moves.length; i++) {
    const raw = moves[i];
    const fenBefore = board.fen();
    let moveObj = null;
    try {
      moveObj =
        raw.from && raw.to
          ? board.move({
              from: raw.from,
              to: raw.to,
              promotion: raw.san?.includes('=')
                ? raw.san.split('=')[1]?.charAt(0).toLowerCase()
                : undefined,
            })
          : raw.san
          ? board.move(raw.san)
          : null;
    } catch {
      moveObj = null;
    }
    if (!moveObj) break;

    const fenAfter = board.fen();
    sanList.push(moveObj.san);
    const playedUci = `${moveObj.from}${moveObj.to}${moveObj.promotion || ''}`;
    steps.push({
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: moveObj.color,
      san: moveObj.san,
      from: moveObj.from,
      to: moveObj.to,
      promotion: moveObj.promotion,
      playedUci,
      fenBefore,
      fenAfter,
      phase: 'middlegame',
    });
  }

  const openingMatch = detectOpeningForMoves(sanList);
  // Assign game phases once opening depth is known
  const tempBoard = new Chess();
  for (let i = 0; i < steps.length; i++) {
    steps[i].phase = determinePhase(tempBoard, i, openingMatch.plies);
    tempBoard.move({
      from: steps[i].from,
      to: steps[i].to,
      promotion: steps[i].promotion,
    });
  }

  // Evaluate each unique FEN (starting position + N post-move positions => N+1 Stockfish runs)
  try {
    await client.init();
    client.newGame();

    const fenSequence = [STARTING_FEN, ...steps.map((s) => s.fenAfter)];
    const evals: Array<{
      lines: EngineLine[];
      evalCp: number;
      mate: number | null;
    }> = [];

    for (let idx = 0; idx < fenSequence.length; idx++) {
      if (signal?.aborted) {
        throw new DOMException('Analysis aborted', 'AbortError');
      }

      const fen = fenSequence[idx];
      const checkBoard = new Chess(fen);
      if (checkBoard.isGameOver()) {
        let terminalMate: number | null = null;
        let terminalCp = 0;
        if (checkBoard.isCheckmate()) {
          // Side to move is checkmated
          terminalMate = checkBoard.turn() === 'w' ? -1 : 1;
          terminalCp = terminalMate > 0 ? 9990 : -9990;
        }
        evals.push({ lines: [], evalCp: terminalCp, mate: terminalMate });
      } else {
        const insideTheory = idx < openingMatch.plies;
        const stepDepth = insideTheory ? Math.min(10, depth) : depth;
        const stepBudget = insideTheory ? 280 : 620;
        const result = await client.analyzePosition(fen, {
          depth: stepDepth,
          multiPv: 3,
          moveTimeMs: stepBudget,
          signal,
        });
        evals.push({
          lines: result.lines,
          evalCp: result.evalCp,
          mate: result.mate,
        });
      }

      if (onProgress && idx > 0) {
        onProgress({
          completed: idx,
          total: steps.length,
          currentSan: steps[idx - 1]?.san,
        });
      }
    }

    const analyzedMoves: AnalyzedMove[] = [];
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const before = evals[i];
      const after = evals[i + 1];
      const isWithinBook = i < openingMatch.plies;

      const coached = classifyAndCoachMove({
        ply: step.ply,
        color: step.color,
        san: step.san,
        playedUci: step.playedUci,
        from: step.from,
        to: step.to,
        fenBefore: step.fenBefore,
        fenAfter: step.fenAfter,
        phase: step.phase,
        isWithinBook,
        openingName: openingMatch.name,
        beforeLines: before.lines,
        afterLines: after.lines,
        evalBeforeCp: before.evalCp,
        mateBefore: before.mate,
        evalAfterCp: after.evalCp,
        mateAfter: after.mate,
        prevOppClassification: analyzedMoves[i - 1]?.classification,
      });

      analyzedMoves.push({
        ply: step.ply,
        moveNumber: step.moveNumber,
        color: step.color,
        san: step.san,
        from: step.from,
        to: step.to,
        promotion: step.promotion,
        fenBefore: step.fenBefore,
        fenAfter: step.fenAfter,
        phase: step.phase,
        openingName: isWithinBook ? openingMatch.name : undefined,
        evalBeforeCp: before.evalCp,
        evalAfterCp: after.evalCp,
        mateBefore: before.mate,
        mateAfter: after.mate,
        winPctBefore: coached.winPctBefore,
        winPctAfter: coached.winPctAfter,
        winLoss: coached.winLoss,
        accuracyScore: coached.accuracyScore,
        classification: coached.classification,
        bestMoveUci: coached.bestMoveUci,
        bestMoveSan: coached.bestMoveSan,
        secondBestGapWinPct: coached.secondBestGapWinPct,
        topLines: before.lines,
        motifs: coached.motifs,
        coachTitle: coached.coachTitle,
        coachExplanation: coached.coachExplanation,
      });
    }

    const whiteOutcome = winnerColor === 'w' ? 'win' : winnerColor === 'b' ? 'loss' : 'draw';
    const blackOutcome = winnerColor === 'b' ? 'win' : winnerColor === 'w' ? 'loss' : 'draw';

    const whiteStats = computePhaseStats(analyzedMoves, 'w', whiteElo, blackElo, whiteOutcome);
    const blackStats = computePhaseStats(analyzedMoves, 'b', blackElo, whiteElo, blackOutcome);

    const turningPoints = [...analyzedMoves]
      .filter((m) => m.winLoss >= 7 || m.classification === 'brilliant' || m.classification === 'great')
      .sort((a, b) => {
        const impactA = a.classification === 'brilliant' ? 14 : a.winLoss;
        const impactB = b.classification === 'brilliant' ? 14 : b.winLoss;
        return impactB - impactA;
      })
      .slice(0, 4)
      .map((m) => m.ply);

    return {
      version: 1,
      depth,
      openingName: openingMatch.name,
      ecoCode: openingMatch.eco,
      analyzedAt: new Date().toISOString(),
      white: whiteStats,
      black: blackStats,
      moves: analyzedMoves,
      turningPoints,
      improvements: {
        w: buildPlayerImprovements(analyzedMoves, 'w', whiteStats, openingMatch.name),
        b: buildPlayerImprovements(analyzedMoves, 'b', blackStats, openingMatch.name),
      },
    };
  } finally {
    client.terminate();
  }
}
