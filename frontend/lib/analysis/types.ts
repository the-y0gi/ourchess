export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export type GamePhase = 'opening' | 'middlegame' | 'endgame';

export type TacticalMotif =
  | 'brilliant_sacrifice'
  | 'only_move'
  | 'missed_mate'
  | 'mate_blunder'
  | 'hanging_piece'
  | 'fork'
  | 'missed_tactic'
  | 'king_exposure'
  | 'passed_pawn'
  | 'endgame_slip'
  | 'opening_deviation';

export interface EngineLine {
  multipv: number;
  depth: number;
  /** Signed evaluation in centipawns from White's perspective (+ = White better). */
  cp: number | null;
  /** Signed mate distance from White's perspective (+N = White mates in N, -N = Black mates in N). */
  mate: number | null;
  pvUci: string[];
  pvSan: string[];
  firstMoveUci: string;
  firstMoveSan: string;
}

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  phase: GamePhase;
  openingName?: string;
  /** Centipawns from White perspective (mates mapped to +/-10000). */
  evalBeforeCp: number;
  evalAfterCp: number;
  mateBefore: number | null;
  mateAfter: number | null;
  /** White win probability 0..100 before & after the move. */
  winPctBefore: number;
  winPctAfter: number;
  /** Mover's win probability drop >= 0. */
  winLoss: number;
  /** Move accuracy 0..100. */
  accuracyScore: number;
  classification: MoveClassification;
  bestMoveUci: string;
  bestMoveSan: string;
  secondBestGapWinPct: number;
  topLines: EngineLine[];
  motifs: TacticalMotif[];
  coachTitle: string;
  coachExplanation: string;
}

export interface PhaseAccuracyStats {
  overall: number;
  opening: number | null;
  middlegame: number | null;
  endgame: number | null;
  estimatedElo: number;
  counts: Record<MoveClassification, number>;
}

export interface ImprovementInsight {
  area: 'opening' | 'tactics' | 'defense' | 'endgame' | 'calculation';
  severity: 'high' | 'medium' | 'positive';
  title: string;
  detail: string;
  targetPly?: number;
}

export interface MatchAnalysisReport {
  version: number;
  depth: number;
  openingName: string;
  ecoCode: string;
  analyzedAt: string;
  white: PhaseAccuracyStats;
  black: PhaseAccuracyStats;
  moves: AnalyzedMove[];
  turningPoints: number[];
  improvements: {
    w: ImprovementInsight[];
    b: ImprovementInsight[];
  };
}

export interface ClassificationVisualMeta {
  key: MoveClassification;
  label: string;
  glyph: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeBg: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationVisualMeta> = {
  brilliant: {
    key: 'brilliant',
    label: 'Brilliant',
    glyph: '!!',
    color: '#06b6d4',
    bgClass: 'bg-cyan-500/10 dark:bg-cyan-500/15',
    textClass: 'text-cyan-700 dark:text-cyan-400',
    borderClass: 'border-cyan-500/35 dark:border-cyan-500/45',
    badgeBg: '#06b6d4',
  },
  great: {
    key: 'great',
    label: 'Great',
    glyph: '!',
    color: '#3b82f6',
    bgClass: 'bg-blue-500/10 dark:bg-blue-500/15',
    textClass: 'text-blue-700 dark:text-blue-400',
    borderClass: 'border-blue-500/35 dark:border-blue-500/45',
    badgeBg: '#3b82f6',
  },
  best: {
    key: 'best',
    label: 'Best',
    glyph: '★',
    color: '#10b981',
    bgClass: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    borderClass: 'border-emerald-500/35 dark:border-emerald-500/45',
    badgeBg: '#10b981',
  },
  excellent: {
    key: 'excellent',
    label: 'Excellent',
    glyph: '✓',
    color: '#22c55e',
    bgClass: 'bg-green-500/10 dark:bg-green-500/15',
    textClass: 'text-green-700 dark:text-green-400',
    borderClass: 'border-green-500/35 dark:border-green-500/40',
    badgeBg: '#22c55e',
  },
  good: {
    key: 'good',
    label: 'Good',
    glyph: '•',
    color: '#84cc16',
    bgClass: 'bg-lime-500/10 dark:bg-lime-500/15',
    textClass: 'text-[var(--lime-text)]',
    borderClass: 'border-lime-600/30 dark:border-lime-500/40',
    badgeBg: '#84cc16',
  },
  book: {
    key: 'book',
    label: 'Book',
    glyph: '📖',
    color: '#a855f7',
    bgClass: 'bg-amber-500/10 dark:bg-amber-500/12',
    textClass: 'text-amber-700 dark:text-amber-400',
    borderClass: 'border-amber-500/35 dark:border-amber-500/40',
    badgeBg: '#d97706',
  },
  inaccuracy: {
    key: 'inaccuracy',
    label: 'Inaccuracy',
    glyph: '?!',
    color: '#eab308',
    bgClass: 'bg-amber-500/10 dark:bg-yellow-500/15',
    textClass: 'text-amber-700 dark:text-yellow-400',
    borderClass: 'border-amber-500/35 dark:border-yellow-500/45',
    badgeBg: '#eab308',
  },
  mistake: {
    key: 'mistake',
    label: 'Mistake',
    glyph: '?',
    color: '#f97316',
    bgClass: 'bg-orange-500/10 dark:bg-orange-500/15',
    textClass: 'text-orange-700 dark:text-orange-400',
    borderClass: 'border-orange-500/35 dark:border-orange-500/45',
    badgeBg: '#f97316',
  },
  miss: {
    key: 'miss',
    label: 'Miss',
    glyph: '✕',
    color: '#fb7185',
    bgClass: 'bg-rose-500/10 dark:bg-rose-400/15',
    textClass: 'text-rose-700 dark:text-rose-400',
    borderClass: 'border-rose-500/35 dark:border-rose-400/45',
    badgeBg: '#f43f5e',
  },
  blunder: {
    key: 'blunder',
    label: 'Blunder',
    glyph: '??',
    color: '#ef4444',
    bgClass: 'bg-rose-500/10 dark:bg-rose-500/18',
    textClass: 'text-rose-700 dark:text-rose-400',
    borderClass: 'border-rose-500/35 dark:border-rose-500/50',
    badgeBg: '#ef4444',
  },
};

export const CLASSIFICATION_ORDER: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];
