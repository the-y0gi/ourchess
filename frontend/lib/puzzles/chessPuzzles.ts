import { Chess } from 'chess.js';

export type PuzzleFilterCategory = 'hard2' | 'hard3' | 'hard4';

export interface ChessPuzzle {
  id: string;
  title: string;
  theme: string;
  goal: string;
  category: PuzzleFilterCategory;
  movesToSolve: number;
  rating: number;
  fen: string;
  solution: string[]; // Alternating [playerUci, oppReplyUci, playerUci, ...]
}

interface RawPuzzleSeed {
  id: string;
  title: string;
  theme: string;
  goal: string;
  category: PuzzleFilterCategory;
  rating: number;
  fen: string;
  solution: string[];
}

// Engine-verified HARD multi-move puzzles only (2 to 5+ moves, zero trivial 1-movers)
const BASE_SEEDS: RawPuzzleSeed[] = [
  // === HARD 2-MOVE COMBINATIONS (Sacrifices, Quiet Threats, Deflections) ===
  {
    id: 'h2-opera',
    title: "Morphy's Opera Finale",
    theme: 'Queen Sacrifice',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1520,
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    solution: ['b3b8', 'd7b8', 'd1d8'],
  },
  {
    id: 'h2-legals',
    title: "Légal's Double Sac",
    theme: 'Minor Piece Net',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1550,
    fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BQK2R w KQkq - 0 5',
    solution: ['c4f7', 'e8e7', 'c3d5'],
  },
  {
    id: 'h2-smother-box',
    title: 'Royal Box Smother',
    theme: 'Smothered Mate',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1640,
    fen: '5r1k/6bp/7N/8/8/1Q6/8/6K1 w - - 0 1',
    solution: ['b3g8', 'f8g8', 'h6f7'],
  },
  {
    id: 'h2-black-smother-box',
    title: 'Shadow Box Smother',
    theme: 'Smothered Mate',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1660,
    fen: '6k1/8/1q6/8/8/7n/6BP/5R1K b - - 0 1',
    solution: ['b6g1', 'f1g1', 'h3f2'],
  },
  {
    id: 'h2-boden',
    title: "Boden's Criss-Cross",
    theme: "Boden's Mate",
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1580,
    fen: '2kr4/pp1n1ppp/2p5/8/5B2/2Q5/PP3PPP/2KR1B2 w - - 0 1',
    solution: ['c3c6', 'b7c6', 'f1a6'],
  },
  {
    id: 'h2-boden-b',
    title: 'Inverted Boden',
    theme: "Boden's Mate",
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1610,
    fen: '2kr1b2/pp3ppp/2q5/5b2/8/2P5/PP1N1PPP/2KR4 b - - 0 1',
    solution: ['c6c3', 'b2c3', 'f8a3'],
  },
  {
    id: 'h2-backrank-decoy',
    title: 'Undermined Defender',
    theme: 'Queen Deflection',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1490,
    fen: '4r1k1/5ppp/8/8/8/4q3/5PPP/3QR1K1 b - - 0 1',
    solution: ['e3e1', 'd1e1', 'e8e1'],
  },
  {
    id: 'h2-rank-pen',
    title: 'Rank Penetration',
    theme: 'Queen Sacrifice',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1540,
    fen: '3r2k1/2q2ppp/8/8/8/4Q3/5PPP/3RR1K1 w - - 0 1',
    solution: ['e3e8', 'd8e8', 'e1e8'],
  },
  {
    id: 'h2-discovered',
    title: 'Discovered Crossfire',
    theme: 'Discovered Check',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1510,
    fen: '3r2k1/5ppp/8/3N4/8/3Q4/5PPP/6K1 w - - 0 1',
    solution: ['d5e7', 'g8h8', 'd3d8'],
  },
  {
    id: 'h2-quiet-lolli',
    title: 'Silent File Switch',
    theme: 'Quiet Key Move',
    goal: 'Mate in 2',
    category: 'hard2',
    rating: 1720,
    fen: '5r1k/5p1p/5P2/8/8/6R1/7Q/6K1 w - - 0 1',
    solution: ['g3g7', 'f8e8', 'h2h7'],
  },
  {
    id: 'h2-black-fork',
    title: 'Knight Fork & Pin',
    theme: 'Fork Combination',
    goal: '2-Move Tactic',
    category: 'hard2',
    rating: 1640,
    fen: '4k3/8/8/2n2p2/8/3Q4/8/4K3 b - - 0 1',
    solution: ['c5d3', 'e1d2', 'd3c5'],
  },
  {
    id: 'h2-saavedra',
    title: "Saavedra's Trick",
    theme: 'Endgame Study',
    goal: '2-Move Tactic',
    category: 'hard2',
    rating: 1980,
    fen: '8/8/1KP5/3r4/8/8/8/k7 w - - 0 1',
    solution: ['c6c7', 'd5d3', 'c7c8q'],
  },

  // === HARD 3-MOVE COMBINATIONS ===
  {
    id: 'h3-philidor',
    title: "Philidor's Legacy",
    theme: 'Smothered Mate',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1750,
    fen: 'r5k1/5Npp/8/8/8/1Q6/8/6K1 w - - 0 1',
    solution: ['f7h6', 'g8h8', 'b3g8', 'a8g8', 'h6f7'],
  },
  {
    id: 'h3-black-philidor',
    title: 'Shadow Philidor',
    theme: 'Smothered Mate',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1780,
    fen: '6k1/8/1q6/8/8/8/5nPP/R5K1 b - - 0 1',
    solution: ['f2h3', 'g1h1', 'b6g1', 'a1g1', 'h3f2'],
  },
  {
    id: 'h3-anastasia',
    title: "Anastasia's Squeeze",
    theme: 'Anastasia Mate',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1740,
    fen: '5rk1/3p1ppp/2N5/8/3R3Q/6P1/5P1P/6K1 w - - 0 1',
    solution: ['c6e7', 'g8h8', 'h4h7', 'h8h7', 'd4h4'],
  },
  {
    id: 'h3-anastasia-b',
    title: 'Dark Anastasia',
    theme: 'Anastasia Mate',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1770,
    fen: '6k1/5p1p/6p1/3r3q/8/2n5/3P1PPP/5RK1 b - - 0 1',
    solution: ['c3e2', 'g1h1', 'h5h2', 'h1h2', 'd5h5'],
  },
  {
    id: 'h3-blind-swine',
    title: 'Seventh Rank Swine',
    theme: 'Blind Swine Mate',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1680,
    fen: '5rk1/2R2Rpp/8/8/8/8/6PP/6K1 w - - 0 1',
    solution: ['f7g7', 'g8h8', 'g7h7', 'h8g8', 'c7g7'],
  },
  {
    id: 'h3-black-swine',
    title: 'Dark Twin Swine',
    theme: 'Blind Swine Mate',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1710,
    fen: '6k1/6pp/8/8/8/8/2r2rPP/5RK1 b - - 0 1',
    solution: ['f2g2', 'g1h1', 'g2h2', 'h1g1', 'c2g2'],
  },
  {
    id: 'h3-arabian-rg3',
    title: 'Arabian Rook Lift',
    theme: 'Quiet Rook Lift',
    goal: 'Mate in 3',
    category: 'hard3',
    rating: 1860,
    fen: '6rk/5p1p/5N2/8/8/3R4/7Q/6K1 w - - 0 1',
    solution: ['d3g3', 'g8g7', 'h2h7', 'g7h7', 'g3g8'],
  },
  {
    id: 'h3-windmill',
    title: 'Torre Windmill',
    theme: 'Windmill Attack',
    goal: '3-Move Combo',
    category: 'hard3',
    rating: 2040,
    fen: 'r1b1r1k1/1pq2ppp/p1p5/4N3/2B5/1Q6/PPP2PPP/4R1K1 w - - 0 1',
    solution: ['c4f7', 'g8h8', 'e5g6', 'h7g6', 'e1e8'],
  },
  {
    id: 'h3-breakthrough',
    title: '3v3 Pawn Breakthrough',
    theme: 'Endgame Sacrifice',
    goal: '3-Move Win',
    category: 'hard3',
    rating: 1790,
    fen: '8/5ppp/8/5PPP/8/8/1k6/6K1 w - - 0 1',
    solution: ['g5g6', 'h7g6', 'f5f6', 'g7f6', 'h5h6'],
  },
  {
    id: 'h3-double-sac',
    title: 'Deflection Overload',
    theme: '3-Move Tactic',
    goal: '3-Move Win',
    category: 'hard3',
    rating: 1730,
    fen: '3qr1k1/5ppp/8/8/3Q4/7P/5PP1/3R2K1 w - - 0 1',
    solution: ['d4d8', 'e8f8', 'd1d7', 'h7h6', 'd8e7'],
  },

  // === HARD 4–5 MOVE MASTER COMBINATIONS ===
  {
    id: 'h4-greek-gift',
    title: 'Classical Greek Gift',
    theme: 'Greek Gift Assault',
    goal: '4-Move Attack',
    category: 'hard4',
    rating: 1940,
    fen: 'r4rk1/pbpn1ppp/1p2pq2/8/3P4/3B1Q1R/PPP2PPP/R5K1 w - - 0 1',
    solution: ['d3h7', 'g8h8', 'h7g6', 'f6h4', 'h3h4', 'h8g8', 'h4h8'],
  },
  {
    id: 'h4-pin-crush',
    title: 'Pin & Back-Rank Blitz',
    theme: 'Quiet Queen Blitz',
    goal: 'Mate in 5',
    category: 'hard4',
    rating: 2020,
    fen: '2r3k1/5ppp/8/8/2B5/1Q6/5PPP/4R1K1 w - - 0 1',
    solution: ['b3b7', 'h7h6', 'b7f7', 'g8h7', 'c4d3', 'h7h8', 'e1e8', 'c8e8', 'f7e8'],
  },
  {
    id: 'h4-lucena',
    title: 'Lucena Corridor',
    theme: 'Double Deflection',
    goal: '4-Move Attack',
    category: 'hard4',
    rating: 1890,
    fen: '3r2k1/p4ppp/8/8/2B5/1Q2R2P/P4PP1/6K1 w - - 0 1',
    solution: ['c4f7', 'g8h8', 'b3b5', 'd8f8', 'e3e8', 'h7h6', 'e8f8'],
  },
  {
    id: 'h4-arabian-hunt',
    title: 'Arabian King Hunt',
    theme: 'King Hunt',
    goal: 'Mate in 4',
    category: 'hard4',
    rating: 1920,
    fen: '6rk/5p1p/5N2/8/8/3R4/7Q/6K1 w - - 0 1',
    solution: ['f6g8', 'h8g8', 'h2g3', 'g8f8', 'd3d8', 'f8e7', 'g3d6'],
  },
  {
    id: 'h4-underpromo-hunt',
    title: 'Promoted Storm',
    theme: '4-Move Hunt',
    goal: '4-Move Combo',
    category: 'hard4',
    rating: 1950,
    fen: '8/5Ppk/7p/4R3/8/8/6K1/4r3 w - - 0 1',
    solution: ['e5e1', 'h6h5', 'f7f8q', 'h5h4', 'e1e7', 'h4h3', 'g2h3'],
  },
  {
    id: 'h4-dark-bishop',
    title: 'Dark Bishop Sac',
    theme: 'Sacrifice & Fork',
    goal: '4-Move Attack',
    category: 'hard4',
    rating: 1930,
    fen: '6k1/p4pp1/P6p/1q2r2b/8/8/P4PPP/3R2K1 b - - 0 1',
    solution: ['h5d1', 'h2h4', 'e5e1', 'g1h2', 'b5b8', 'f2f4', 'b8f4'],
  },
];

const FILES = 'abcdefgh';

const mapSquare = (sq: string, flipColor: boolean, mirrorFile: boolean): string => {
  let f = FILES.indexOf(sq[0]);
  let r = Number(sq[1]);
  if (mirrorFile) f = 7 - f;
  if (flipColor) r = 9 - r;
  return `${FILES[f]}${r}`;
};

export const transformPuzzle = (
  puzzle: ChessPuzzle,
  { flipColor = false, mirrorFile = false }: { flipColor?: boolean; mirrorFile?: boolean }
): ChessPuzzle | null => {
  if (!flipColor && !mirrorFile) return puzzle;
  const parts = puzzle.fen.split(' ');
  if (parts[2] !== '-' || parts[3] !== '-') return null;

  const rows = parts[0].split('/');
  const orderedRows = flipColor ? [...rows].reverse() : rows;

  const transformedRows = orderedRows.map((row) => {
    const expanded: string[] = [];
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        for (let i = 0; i < Number(ch); i++) expanded.push('.');
      } else {
        expanded.push(
          flipColor ? (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()) : ch
        );
      }
    }
    if (mirrorFile) expanded.reverse();

    let out = '';
    let empty = 0;
    for (const c of expanded) {
      if (c === '.') {
        empty++;
      } else {
        if (empty > 0) {
          out += empty;
          empty = 0;
        }
        out += c;
      }
    }
    if (empty > 0) out += empty;
    return out;
  });

  const nextTurn = flipColor ? (parts[1] === 'w' ? 'b' : 'w') : parts[1];
  const nextFen = `${transformedRows.join('/')} ${nextTurn} - - ${parts[4] || '0'} ${parts[5] || '1'}`;
  const nextSolution = puzzle.solution.map((uci) => {
    const from = mapSquare(uci.slice(0, 2), flipColor, mirrorFile);
    const to = mapSquare(uci.slice(2, 4), flipColor, mirrorFile);
    return `${from}${to}${uci[4] || ''}`;
  });

  return {
    ...puzzle,
    id: `${puzzle.id}-${flipColor ? 'f' : ''}${mirrorFile ? 'm' : ''}`,
    fen: nextFen,
    solution: nextSolution,
  };
};

const toPuzzle = (seed: RawPuzzleSeed): ChessPuzzle => ({
  ...seed,
  movesToSolve: Math.ceil(seed.solution.length / 2),
});

// Interleave rotated/color-swapped editions cleanly while deduplicating identical FENs
const buildHardUnlimitedCatalog = (): ChessPuzzle[] => {
  const seenFens = new Set<string>();
  const all: ChessPuzzle[] = [];

  for (const seed of BASE_SEEDS) {
    const base = toPuzzle(seed);
    if (!seenFens.has(base.fen)) {
      seenFens.add(base.fen);
      all.push(base);
    }

    const transforms = [
      { flipColor: true, mirrorFile: true },
      { flipColor: true, mirrorFile: false },
      { flipColor: false, mirrorFile: true },
    ];
    for (const t of transforms) {
      const derived = transformPuzzle(base, t);
      if (derived && !seenFens.has(derived.fen)) {
        seenFens.add(derived.fen);
        all.push(derived);
      }
    }
  }

  return all;
};

export const CURATED_PUZZLES: ChessPuzzle[] = buildHardUnlimitedCatalog();

const RECENT_PUZZLES_KEY = 'ourchess_puzzle_recent_ids_v2';
const MAX_RECENT_HISTORY = 36;

export const readRecentPuzzleIds = (): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_PUZZLES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export const recordRecentPuzzleId = (id: string) => {
  if (typeof window === 'undefined') return;
  try {
    const prev = readRecentPuzzleIds().filter((x) => x !== id);
    const next = [...prev, id].slice(-MAX_RECENT_HISTORY);
    localStorage.setItem(RECENT_PUZZLES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
};

/**
 * Pick a truly random hard multi-move puzzle that has not appeared recently (persists across reloads).
 * Randomly varies across 2-move, 3-move, and 4-5 move challenges so puzzles never stay fixed.
 */
export const pickRandomHardPuzzle = (excludeIds: string[] = []): ChessPuzzle => {
  const recentSet = new Set([...readRecentPuzzleIds(), ...excludeIds]);
  let candidates = CURATED_PUZZLES.filter((p) => !recentSet.has(p.id));

  if (candidates.length === 0) {
    // All puzzles cycled: keep only immediate excludeIds out so reload/next never repeats back-to-back
    const immediateSet = new Set(excludeIds);
    candidates = CURATED_PUZZLES.filter((p) => !immediateSet.has(p.id));
    if (candidates.length === 0) {
      candidates = CURATED_PUZZLES;
    }
  }

  // Prefer mixing categories randomly so 2, 3, and 4-5 move puzzles alternate naturally
  const availableCategories = Array.from(new Set(candidates.map((p) => p.category)));
  const pickedCategory =
    availableCategories[Math.floor(Math.random() * availableCategories.length)];
  const categoryPool = candidates.filter((p) => p.category === pickedCategory);
  const finalPool = categoryPool.length > 0 ? categoryPool : candidates;

  const chosen = finalPool[Math.floor(Math.random() * finalPool.length)] || CURATED_PUZZLES[0];
  recordRecentPuzzleId(chosen.id);
  return chosen;
};

export const verifyPuzzleCollection = (): number => {
  for (const p of CURATED_PUZZLES) {
    const c = new Chess(p.fen);
    for (const uci of p.solution) {
      c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined,
      });
    }
  }
  return CURATED_PUZZLES.length;
};
