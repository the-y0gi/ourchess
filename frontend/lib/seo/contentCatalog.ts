import { Chess } from 'chess.js';
import { CURATED_PUZZLES, type ChessPuzzle } from '@/lib/puzzles/chessPuzzles';
import { ECO_OPENING_BOOK } from '@/lib/analysis/openings';

export function slugifyText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Canonical original puzzles (excluding color/mirror duplicates) so every
 * /puzzles/[slug] page offers unique, non-duplicated tactical value to crawlers.
 */
export const CANONICAL_PUZZLES: ChessPuzzle[] = CURATED_PUZZLES.filter(
  (p) => !/-(?:f|m|fm)$/.test(p.id)
);

export interface PuzzleGuideEntry {
  slug: string;
  puzzle: ChessPuzzle;
  sideToMove: 'White' | 'Black';
  solutionSan: string[];
  description: string;
}

const uciSolutionToSan = (fen: string, solutionUci: string[]): string[] => {
  const board = new Chess(fen);
  const san: string[] = [];
  for (const uci of solutionUci) {
    try {
      const m = board.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined,
      });
      if (m) san.push(m.san);
    } catch {
      break;
    }
  }
  return san;
};

export const PUZZLE_CATALOG: PuzzleGuideEntry[] = CANONICAL_PUZZLES.map((puzzle) => {
  const sideToMove = puzzle.fen.split(' ')[1] === 'b' ? 'Black' : 'White';
  const solutionSan = uciSolutionToSan(puzzle.fen, puzzle.solution);
  return {
    slug: puzzle.id,
    puzzle,
    sideToMove,
    solutionSan,
    description: `Solve "${puzzle.title}", a ${puzzle.rating}-rated ${puzzle.theme} chess puzzle (${puzzle.goal}, ${sideToMove} to move) directly on Our Chess.`,
  };
});

export function getPuzzleBySlug(slug: string): PuzzleGuideEntry | undefined {
  return PUZZLE_CATALOG.find((item) => item.slug === slug);
}

export interface OpeningGuideEntry {
  slug: string;
  eco: string;
  name: string;
  moves: string[];
  pgnLine: string;
  finalFen: string;
  stepFens: { san: string; fen: string }[];
  category: 'Open Game (1. e4 e5)' | 'Semi-Open (1. e4 ...)' | 'Closed & Indian (1. d4 ...)' | 'Flank Opening';
  summary: string;
  keyIdeas: string[];
  variations: { eco: string; moves: string[]; pgnLine: string }[];
}

const formatPgnMoves = (moves: string[]): string => {
  const chunks: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const num = Math.floor(i / 2) + 1;
    chunks.push(moves[i + 1] ? `${num}. ${moves[i]} ${moves[i + 1]}` : `${num}. ${moves[i]}`);
  }
  return chunks.join(' ');
};

const categorizeOpening = (eco: string, moves: string[]): OpeningGuideEntry['category'] => {
  if (moves[0] === 'e4' && moves[1] === 'e5') return 'Open Game (1. e4 e5)';
  if (moves[0] === 'e4') return 'Semi-Open (1. e4 ...)';
  if (moves[0] === 'd4' || eco.startsWith('D') || eco.startsWith('E')) {
    return 'Closed & Indian (1. d4 ...)';
  }
  return 'Flank Opening';
};

const OPENING_IDEAS_BY_PREFIX: Record<string, string[]> = {
  'Ruy Lopez': [
    'Pressures the c6 knight defending Black’s e5 center pawn.',
    'Prepares rapid kingside castling and central pawn tension with c3 and d4.',
    'Classic grandmaster battleground rich in long-term positional strategy.',
  ],
  'Italian Game': [
    'Targets Black’s vulnerable f7 square immediately with Bc4.',
    'Develops kingside pieces rapidly while contesting the d4/d5 center.',
    'Leads to sharp tactical pin traps and attacking middlegames.',
  ],
  'Sicilian Defense': [
    'Creates an asymmetrical pawn structure right from move 1 to fight for a win with Black.',
    'Trades Black’s c-pawn for White’s central d-pawn for an extra central pawn.',
    'Opens the c-file for Black’s heavy pieces and queenside counterplay.',
  ],
  'French Defense': [
    'Builds a rock-solid pawn chain on e6 and d5 to challenge White’s e4 center.',
    'Black immediately undermines White’s center with ...c5 and ...Nc6.',
    'Produces clear strategic battles around locked vs fluid central pawns.',
  ],
  'Caro-Kann Defense': [
    'Supports ...d5 with ...c6 without blocking in Black’s light-squared c8 bishop.',
    'Delivers strong endgame pawn structure and minimal tactical weaknesses.',
    'Ideal for players seeking solid positional control against 1. e4.',
  ],
  "Queen's Gambit": [
    'Uses the c4 wing pawn to challenge Black’s d5 center and gain central space.',
    'Controls the open c-file and creates pressure on queenside dark squares.',
    'One of the highest-scoring classical openings across amateur and GM chess.',
  ],
  'London System': [
    'Develops the dark-squared bishop to f4 before sealing the pawn chain with e3 and c3.',
    'Offers an easy-to-learn universal setup against almost any Black defense.',
    'Centers around controlling the e5 outpost and building a kingside attack.',
  ],
  "King's Indian": [
    'Lets White build a broad pawn center before striking back with ...e5 or ...c5.',
    'Fianchettoes the dark-squared bishop onto g7 for long-diagonal pressure.',
    'Generates fierce kingside pawn storms in sharp middlegames.',
  ],
};

const getOpeningIdeas = (name: string, pgnLine: string): string[] => {
  for (const [prefix, ideas] of Object.entries(OPENING_IDEAS_BY_PREFIX)) {
    if (name.includes(prefix)) return ideas;
  }
  return [
    `Starts with the ECO sequence ${pgnLine || '1. e4 / 1. d4'} to claim early central influence.`,
    'Prioritizes quick minor-piece development and timely King safety via castling.',
    'Practice this exact line in Blitz or Rapid games on Our Chess and verify accuracy with Stockfish 19.',
  ];
};

const buildOpeningCatalog = (): OpeningGuideEntry[] => {
  const bySlug = new Map<string, OpeningGuideEntry>();

  for (const entry of ECO_OPENING_BOOK) {
    if (entry.moves.length === 0) continue;
    const slug = slugifyText(entry.name);
    const pgnLine = formatPgnMoves(entry.moves);

    const existing = bySlug.get(slug);
    if (existing) {
      existing.variations.push({ eco: entry.eco, moves: entry.moves, pgnLine });
      if (entry.moves.length > existing.moves.length) {
        const board = new Chess();
        const stepFens: { san: string; fen: string }[] = [];
        for (const san of entry.moves) {
          board.move(san);
          stepFens.push({ san, fen: board.fen() });
        }
        existing.eco = entry.eco;
        existing.moves = entry.moves;
        existing.pgnLine = pgnLine;
        existing.finalFen = board.fen();
        existing.stepFens = stepFens;
      }
      continue;
    }

    const board = new Chess();
    const stepFens: { san: string; fen: string }[] = [];
    for (const san of entry.moves) {
      board.move(san);
      stepFens.push({ san, fen: board.fen() });
    }

    const category = categorizeOpening(entry.eco, entry.moves);
    bySlug.set(slug, {
      slug,
      eco: entry.eco,
      name: entry.name,
      moves: entry.moves,
      pgnLine,
      finalFen: board.fen(),
      stepFens,
      category,
      summary: `${entry.name} (ECO ${entry.eco}) is a classic chess ${category.toLowerCase()} beginning with ${pgnLine}. Explore every move, tactical idea, and practice it live on Our Chess.`,
      keyIdeas: getOpeningIdeas(entry.name, pgnLine),
      variations: [{ eco: entry.eco, moves: entry.moves, pgnLine }],
    });
  }

  return Array.from(bySlug.values());
};

export const OPENING_CATALOG: OpeningGuideEntry[] = buildOpeningCatalog();

export function getOpeningBySlug(slug: string): OpeningGuideEntry | undefined {
  return OPENING_CATALOG.find((item) => item.slug === slug);
}
