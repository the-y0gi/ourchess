import { Chess } from 'chess.js';

// Piece encoding: low 3 bits = type (1..6), bit 3 = color (0 = white, 8 = black)
export const EMPTY = 0;
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export const WHITE = 0;
export const BLACK = 1;

const MATE_SCORE = 30000;
const MATE_THRESHOLD = 28500;
const MAX_PLY = 96;
const MAX_Q_PLY = 16;

// Move flags packed into bits 14..23 of 32-bit integer move
const FLAG_EP = 1 << 21;
const FLAG_CASTLE = 1 << 22;
const FLAG_DBL_PAWN = 1 << 23;

const CASTLE_WK = 1;
const CASTLE_WQ = 2;
const CASTLE_BK = 4;
const CASTLE_BQ = 8;

const PROMO_CHARS = ['', '', 'n', 'b', 'r', 'q'];
const FILES = 'abcdefgh';

// PeSTO middlegame & endgame values indexed by piece type 1..6 (0..5 after -1)
const MG_VALUE = [0, 82, 337, 365, 477, 1025, 0];
const EG_VALUE = [0, 94, 281, 297, 512, 936, 0];
const PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0];
const SEE_VALUES = [0, 100, 320, 330, 500, 900, 20000];

// PeSTO piece-square tables indexed 0..63 from White perspective (index 0 = a8, 63 = h1)
// prettier-ignore
const MG_PST = [
  null,
  [
      0,   0,   0,   0,   0,   0,  0,   0,
     98, 134,  61,  95,  68, 126, 34, -11,
     -6,   7,  26,  31,  65,  56, 25, -20,
    -14,  13,   6,  21,  23,  12, 17, -23,
    -27,  -2,  -5,  12,  17,   6, 10, -25,
    -26,  -4,  -4, -10,   3,   3, 33, -12,
    -35,  -1, -20, -23, -15,  24, 38, -22,
      0,   0,   0,   0,   0,   0,  0,   0,
  ],
  [
    -167, -89, -34, -49,  61, -97, -15, -107,
     -73, -41,  72,  36,  23,  62,   7,  -17,
     -47,  60,  37,  65,  84, 129,  73,   44,
      -9,  17,  19,  53,  37,  69,  18,   22,
     -13,   4,  16,  13,  28,  19,  21,   -8,
     -23,  -9,  12,  10,  19,  17,  25,  -16,
     -29, -53, -12,  -3,  -1,  18, -14,  -19,
    -105, -21, -58, -33, -17, -28, -19,  -23,
  ],
  [
    -29,   4, -82, -37, -25, -42,   7,  -8,
    -26,  16, -18, -13,  30,  59,  18, -47,
    -16,  37,  43,  40,  35,  50,  37,  -2,
     -4,   5,  19,  50,  37,  37,   7,  -2,
     -6,  13,  13,  26,  34,  12,  10,   4,
      0,  15,  15,  15,  14,  27,  18,  10,
      4,  15,  16,   0,   7,  21,  33,   1,
    -33,  -3, -14, -21, -13, -12, -39, -21,
  ],
  [
     32,  42,  32,  51, 63,  9,  31,  43,
     27,  32,  58,  62, 80, 67,  26,  44,
     -5,  19,  26,  36, 17, 45,  61,  16,
    -24, -11,   7,  26, 24, 35,  -8, -20,
    -36, -26, -12,  -1,  9, -7,   6, -23,
    -45, -25, -16, -17,  3,  0,  -5, -33,
    -44, -16, -20,  -9, -1, 11,  -6, -71,
    -19, -13,   1,  17, 16,  7, -37, -26,
  ],
  [
    -28,   0,  29,  12,  59,  44,  43,  45,
    -24, -39,  -5,   1, -16,  57,  28,  54,
    -13, -17,   7,   8,  29,  56,  47,  57,
    -27, -27, -16, -16,  -1,  17,  -2,   1,
     -9, -26,  -9, -10,  -2,  -4,   3,  -3,
    -14,   2, -11,  -2,  -5,   2,  14,   5,
    -35,  -8,  11,   2,   8,  15,  -3,   1,
     -1, -18,  -9,  10, -15, -25, -31, -50,
  ],
  [
    -65,  23,  16, -15, -56, -34,   2,  13,
     29,  -1, -20,  -7,  -8,  -4, -38, -29,
     -9,  24,   2, -16, -20,   6,  22, -22,
    -17, -20, -12, -27, -30, -25, -14, -36,
    -49,  -1, -27, -39, -46, -44, -33, -51,
    -14, -14, -22, -46, -44, -30, -15, -27,
      1,   7,  -8, -64, -43, -16,   9,   8,
    -15,  36,  12, -54,   8, -28,  24,  14,
  ],
];

// prettier-ignore
const EG_PST = [
  null,
  [
      0,   0,   0,   0,   0,   0,   0,   0,
    178, 173, 158, 134, 147, 132, 165, 187,
     94, 100,  85,  67,  56,  53,  82,  84,
     32,  24,  13,   5,  -2,   4,  17,  17,
     13,   9,  -3,  -7,  -7,  -8,   3,  -1,
      4,   7,  -6,   1,   0,  -5,  -1,  -8,
     13,   8,   8,  10,  13,   0,   2,  -7,
      0,   0,   0,   0,   0,   0,   0,   0,
  ],
  [
    -58, -38, -13, -28, -31, -27, -63, -99,
    -25,  -8, -25,  -2,  -9, -25, -24, -52,
    -24, -20,  10,   9,  -1,  -9, -19, -41,
    -17,   3,  22,  22,  22,  11,   8, -18,
    -18,  -6,  16,  25,  16,  17,   4, -18,
    -23,  -3,  -1,  15,  10,  -3, -20, -22,
    -42, -20, -10,  -5,  -2, -20, -23, -44,
    -29, -51, -23, -15, -22, -18, -50, -64,
  ],
  [
    -14, -21, -11,  -8, -7,  -9, -17, -24,
     -8,  -4,   7, -12, -3, -13,  -4, -14,
      2,  -8,   0,  -1, -2,   6,   0,   4,
     -3,   9,  12,   9, 14,  10,   3,   2,
     -6,   3,  13,  19,  7,  10,  -3,  -9,
    -12,  -3,   8,  10, 13,   3,  -7, -15,
    -14, -18,  -7,  -1,  4,  -9, -15, -27,
    -23,  -9, -23,  -5, -9, -16,  -5, -17,
  ],
  [
    13, 10, 18, 15, 12,  12,   8,   5,
    11, 13, 13, 11, -3,   3,   8,   3,
     7,  7,  7,  5,  4,  -3,  -5,  -3,
     4,  3, 13,  1,  2,   1,  -1,   2,
     3,  5,  8,  4, -5,  -6,  -8, -11,
    -4,  0, -5, -1, -7, -12,  -8, -16,
    -6, -6,  0,  2, -9,  -9, -11,  -3,
    -9,  2,  3, -1, -5, -13,   4, -20,
  ],
  [
     -9,  22,  22,  27,  27,  19,  10,  20,
    -17,  20,  32,  41,  58,  25,  30,   0,
    -20,   6,   9,  49,  47,  35,  19,   9,
      3,  22,  24,  45,  57,  40,  57,  36,
    -18,  28,  19,  47,  31,  34,  39,  23,
    -16, -27,  15,   6,   9,  17,  10,   5,
    -22, -23, -30, -16, -16, -23, -36, -32,
    -33, -28, -22, -43,  -5, -32, -20, -41,
  ],
  [
    -74, -35, -18, -18, -11,  15,   4, -17,
    -12,  17,  14,  17,  17,  38,  23,  11,
     10,  17,  23,  15,  20,  45,  44,  13,
     -8,  22,  24,  27,  26,  33,  26,   3,
    -18,  -4,  21,  24,  27,  23,   9, -11,
    -19,  -3,  11,  21,  23,  16,   7,  -9,
    -27, -11,   4,  13,  14,   4,  -5, -17,
    -53, -34, -21, -11, -28, -14, -24, -43,
  ],
];

// Combined material + PST tables indexed by [piece (1..14)][sq64 (0..63)]
const MG_TABLE = Array.from({ length: 15 }, () => new Int32Array(64));
const EG_TABLE = Array.from({ length: 15 }, () => new Int32Array(64));
for (let type = 1; type <= 6; type++) {
  for (let sq64 = 0; sq64 < 64; sq64++) {
    MG_TABLE[type][sq64] = MG_VALUE[type] + MG_PST[type][sq64];
    EG_TABLE[type][sq64] = EG_VALUE[type] + EG_PST[type][sq64];
    MG_TABLE[type | 8][sq64] = MG_VALUE[type] + MG_PST[type][sq64 ^ 56];
    EG_TABLE[type | 8][sq64] = EG_VALUE[type] + EG_PST[type][sq64 ^ 56];
  }
}

// Passed pawn rank bonuses (rank 1..6 from own side)
const PASSED_MG = [0, 5, 12, 22, 42, 78, 125, 0];
const PASSED_EG = [0, 12, 22, 40, 72, 122, 190, 0];

// Knight/bishop/rook/queen attack and step offsets in 0x88
const N_OFFSETS = [-33, -31, -18, -14, 14, 18, 31, 33];
const B_OFFSETS = [-17, -15, 15, 17];
const R_OFFSETS = [-16, -1, 1, 16];
const K_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];
const Q_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];

// Castling masks by 0x88 square
const CASTLE_MASK = new Uint8Array(128);
CASTLE_MASK.fill(0x0f);
CASTLE_MASK[0x74] &= ~(CASTLE_WK | CASTLE_WQ);
CASTLE_MASK[0x77] &= ~CASTLE_WK;
CASTLE_MASK[0x70] &= ~CASTLE_WQ;
CASTLE_MASK[0x04] &= ~(CASTLE_BK | CASTLE_BQ);
CASTLE_MASK[0x07] &= ~CASTLE_BK;
CASTLE_MASK[0x00] &= ~CASTLE_BQ;

// Precomputed deterministic 64-bit (2x32-bit) Zobrist tables
const createSeededRng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
};

const rand32 = createSeededRng(0x9e3779b9);
const ZOBRIST_PIECE_LO = Array.from({ length: 15 }, () => new Uint32Array(64));
const ZOBRIST_PIECE_HI = Array.from({ length: 15 }, () => new Uint32Array(64));
for (let p = 1; p <= 14; p++) {
  if (p === 7 || p === 8) continue;
  for (let sq64 = 0; sq64 < 64; sq64++) {
    ZOBRIST_PIECE_LO[p][sq64] = rand32();
    ZOBRIST_PIECE_HI[p][sq64] = rand32();
  }
}
const ZOBRIST_SIDE_LO = rand32();
const ZOBRIST_SIDE_HI = rand32();
const ZOBRIST_CASTLE_LO = new Uint32Array(16);
const ZOBRIST_CASTLE_HI = new Uint32Array(16);
for (let c = 0; c < 16; c++) {
  ZOBRIST_CASTLE_LO[c] = rand32();
  ZOBRIST_CASTLE_HI[c] = rand32();
}
const ZOBRIST_EP_LO = new Uint32Array(8);
const ZOBRIST_EP_HI = new Uint32Array(8);
for (let f = 0; f < 8; f++) {
  ZOBRIST_EP_LO[f] = rand32();
  ZOBRIST_EP_HI[f] = rand32();
}

export const sqToStr = (sq) => FILES[sq & 7] + String(8 - (sq >> 4));
export const strToSq = (s) => ((8 - Number(s[1])) << 4) | FILES.indexOf(s[0]);
export const sqTo64 = (sq) => ((sq & 0x70) >> 1) | (sq & 7);
export const sq64To0x88 = (sq64) => ((sq64 & 56) << 1) | (sq64 & 7);

export const encodeMove = (from, to, cap = 0, promo = 0, flags = 0) =>
  from | (to << 7) | (cap << 14) | (promo << 18) | flags;

export const decodeMove = (mv) => ({
  from: sqToStr(mv & 0x7f),
  to: sqToStr((mv >>> 7) & 0x7f),
  promotion: PROMO_CHARS[(mv >>> 18) & 0x7] || undefined,
});

export const moveKeyMatch = (a, b) => (a & 0x1c3fff) === (b & 0x1c3fff);

const PIECE_FROM_FEN = {
  P: PAWN,
  N: KNIGHT,
  B: BISHOP,
  R: ROOK,
  Q: QUEEN,
  K: KING,
  p: PAWN | 8,
  n: KNIGHT | 8,
  b: BISHOP | 8,
  r: ROOK | 8,
  q: QUEEN | 8,
  k: KING | 8,
};

// Curated strong Grandmaster opening lines compiled into a FEN map once at startup
const GM_OPENING_LINES = [
  // Open games - Ruy Lopez & Italian & Scotch
  { w: 28, line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3'] },
  { w: 20, line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Nxe4', 'd4', 'b5', 'Bb3'] },
  { w: 18, line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6', 'Bxc6'] },
  { w: 22, line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O'] },
  { w: 18, line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7', 'O-O', 'O-O', 'Re1', 'd6'] },
  { w: 14, line: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6', 'c3'] },
  { w: 14, line: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5', 'Bd3'] },

  // Sicilian Defense
  { w: 32, line: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5'] },
  { w: 20, line: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Bg5', 'e6'] },
  { w: 24, line: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5', 'Ndb5', 'd6'] },
  { w: 20, line: ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5', 'g6', 'O-O', 'Bg7', 'Re1', 'Nf6', 'Nc3'] },
  { w: 18, line: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'a6', 'Bd3', 'Bc5'] },

  // French & Caro-Kann & Scandinavian
  { w: 18, line: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'e5', 'Nfd7', 'f4', 'c5', 'Nf3', 'Nc6'] },
  { w: 14, line: ['e4', 'e6', 'd4', 'd5', 'Nd2', 'Nf6', 'e5', 'Nfd7', 'Bd3', 'c5', 'c3'] },
  { w: 22, line: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6'] },
  { w: 16, line: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5'] },
  { w: 10, line: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'Bf5'] },

  // d4 Openings - QGD, Slav, Nimzo-Indian, King's Indian, Grunfeld
  { w: 28, line: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'h6'] },
  { w: 20, line: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5', 'Bg5', 'Be7', 'e3', 'O-O'] },
  { w: 24, line: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6'] },
  { w: 18, line: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'e6', 'e3', 'Nbd7', 'Bd3', 'dxc4'] },
  { w: 26, line: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5'] },
  { w: 20, line: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'd5', 'g3', 'Be7', 'Bg2', 'O-O', 'O-O', 'dxc4'] },
  { w: 22, line: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5'] },
  { w: 16, line: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3', 'bxc3', 'Bg7'] },
  { w: 16, line: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6'] },

  // English & Reti
  { w: 16, line: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2'] },
  { w: 14, line: ['c4', 'Nf6', 'Nc3', 'e6', 'Nf3', 'd5', 'd4', 'Be7', 'Bf4', 'O-O'] },
  { w: 14, line: ['Nf3', 'd5', 'd4', 'Nf6', 'c4', 'e6', 'g3', 'Be7', 'Bg2', 'O-O'] },
];

const normalizeFenKey = (fen) => fen.split(' ').slice(0, 4).join(' ');

const buildOpeningBook = () => {
  const book = new Map();
  for (const entry of GM_OPENING_LINES) {
    const c = new Chess();
    for (const san of entry.line) {
      const key = normalizeFenKey(c.fen());
      const mv = c.move(san);
      if (!mv) break;
      const uci = `${mv.from}${mv.to}${mv.promotion || ''}`;
      let list = book.get(key);
      if (!list) {
        list = [];
        book.set(key, list);
      }
      const existing = list.find((item) => item.uci === uci);
      if (existing) {
        existing.weight += entry.w;
      } else {
        list.push({ uci, weight: entry.w });
      }
    }
  }
  return book;
};

const OPENING_BOOK = buildOpeningBook();

export const pickOpeningBookMove = (fen) => {
  const key = normalizeFenKey(fen);
  const candidates = OPENING_BOOK.get(key);
  if (!candidates || candidates.length === 0) return null;

  let totalWeight = 0;
  for (const c of candidates) totalWeight += c.weight;
  let roll = Math.random() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll <= 0) {
      return {
        from: c.uci.slice(0, 2),
        to: c.uci.slice(2, 4),
        promotion: c.uci[4] || undefined,
      };
    }
  }
  const first = candidates[0];
  return {
    from: first.uci.slice(0, 2),
    to: first.uci.slice(2, 4),
    promotion: first.uci[4] || undefined,
  };
};

// TT flags and fixed power-of-two table sizing (2^18 = 262,144 slots ~ 5.5 MB per worker)
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;
const TT_BITS = 18;
const TT_SIZE = 1 << TT_BITS;
const TT_MASK = TT_SIZE - 1;

export class ChessEngine {
  constructor() {
    this.board = new Int8Array(128);
    this.side = WHITE;
    this.castle = 0;
    this.epSq = -1;
    this.halfMove = 0;
    this.kingSq = new Int32Array(2);
    this.keyLo = 0;
    this.keyHi = 0;

    // Incremental evaluation accumulators & game phase
    this.mg = new Int32Array(2);
    this.eg = new Int32Array(2);
    this.phase = 0;
    this.pieceCounts = new Int32Array(15);

    // Undo & repetition stack
    this.sp = 0;
    this.undoMove = new Int32Array(256);
    this.undoCastle = new Int32Array(256);
    this.undoEp = new Int32Array(256);
    this.undoHalf = new Int32Array(256);
    this.undoKeyLo = new Uint32Array(256);
    this.undoKeyHi = new Uint32Array(256);

    // Game + search repetition history keys
    this.repLen = 0;
    this.repKeyLo = new Uint32Array(1024);
    this.repKeyHi = new Uint32Array(1024);

    // Pre-allocated move lists per ply
    this.moveLists = Array.from({ length: MAX_PLY + MAX_Q_PLY + 8 }, () => new Int32Array(256));
    this.scoreLists = Array.from({ length: MAX_PLY + MAX_Q_PLY + 8 }, () => new Int32Array(256));

    // Killer & history heuristics
    this.killer1 = new Int32Array(MAX_PLY + 8);
    this.killer2 = new Int32Array(MAX_PLY + 8);
    this.history = [new Int32Array(64 * 64), new Int32Array(64 * 64)];

    // Transposition Table (struct of arrays for zero GC)
    this.ttKeyLo = new Uint32Array(TT_SIZE);
    this.ttKeyHi = new Uint32Array(TT_SIZE);
    this.ttMove = new Int32Array(TT_SIZE);
    this.ttScore = new Int32Array(TT_SIZE);
    this.ttDepth = new Int8Array(TT_SIZE);
    this.ttFlag = new Uint8Array(TT_SIZE);

    // SEE scratch buffers (zero allocation)
    this.seeGain = new Int32Array(32);
    this.seeSq = new Int32Array(32);
    this.seePiece = new Int32Array(32);

    this.nodes = 0;
    this.deadlineMs = Infinity;
    this.stopped = false;
    this.rootBestMove = 0;
  }

  clearSearchTables() {
    this.killer1.fill(0);
    this.killer2.fill(0);
    // Decay history between searches instead of wiping completely
    for (let s = 0; s < 2; s++) {
      const hist = this.history[s];
      for (let i = 0; i < hist.length; i++) {
        hist[i] >>= 2;
      }
    }
  }

  loadFen(fen) {
    this.board.fill(EMPTY);
    this.mg.fill(0);
    this.eg.fill(0);
    this.pieceCounts.fill(0);
    this.phase = 0;
    this.sp = 0;
    this.repLen = 0;
    this.keyLo = 0;
    this.keyHi = 0;

    const parts = fen.trim().split(/\s+/);
    const ranks = parts[0].split('/');
    for (let row = 0; row < 8; row++) {
      let col = 0;
      const line = ranks[row];
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch >= '1' && ch <= '8') {
          col += Number(ch);
        } else {
          const piece = PIECE_FROM_FEN[ch];
          if (piece) {
            const sq = (row << 4) | col;
            const sq64 = (row << 3) | col;
            const type = piece & 7;
            const color = (piece >> 3) & 1;

            this.board[sq] = piece;
            this.pieceCounts[piece]++;
            this.mg[color] += MG_TABLE[piece][sq64];
            this.eg[color] += EG_TABLE[piece][sq64];
            this.phase += PHASE_WEIGHT[type];
            if (type === KING) {
              this.kingSq[color] = sq;
            }
            this.keyLo ^= ZOBRIST_PIECE_LO[piece][sq64];
            this.keyHi ^= ZOBRIST_PIECE_HI[piece][sq64];
          }
          col++;
        }
      }
    }

    this.side = parts[1] === 'b' ? BLACK : WHITE;
    if (this.side === BLACK) {
      this.keyLo ^= ZOBRIST_SIDE_LO;
      this.keyHi ^= ZOBRIST_SIDE_HI;
    }

    let castle = 0;
    const castleStr = parts[2] || '-';
    if (castleStr.includes('K')) castle |= CASTLE_WK;
    if (castleStr.includes('Q')) castle |= CASTLE_WQ;
    if (castleStr.includes('k')) castle |= CASTLE_BK;
    if (castleStr.includes('q')) castle |= CASTLE_BQ;
    this.castle = castle;
    this.keyLo ^= ZOBRIST_CASTLE_LO[castle];
    this.keyHi ^= ZOBRIST_CASTLE_HI[castle];

    if (parts[3] && parts[3] !== '-') {
      this.epSq = strToSq(parts[3]);
      this.keyLo ^= ZOBRIST_EP_LO[this.epSq & 7];
      this.keyHi ^= ZOBRIST_EP_HI[this.epSq & 7];
    } else {
      this.epSq = -1;
    }

    this.halfMove = Number(parts[4] || 0);
    this.keyLo >>>= 0;
    this.keyHi >>>= 0;
  }

  loadPositionWithHistory(fen, historyFens = []) {
    this.repLen = 0;
    const preKeys = [];
    for (let i = 0; i < historyFens.length; i++) {
      this.loadFen(historyFens[i]);
      preKeys.push([this.keyLo, this.keyHi]);
    }
    this.loadFen(fen);
    for (let i = 0; i < preKeys.length; i++) {
      this.repKeyLo[this.repLen] = preKeys[i][0];
      this.repKeyHi[this.repLen] = preKeys[i][1];
      this.repLen++;
    }
    this.repKeyLo[this.repLen] = this.keyLo;
    this.repKeyHi[this.repLen] = this.keyHi;
    this.repLen++;
  }

  isRepetition() {
    const start = Math.max(0, this.repLen - 1 - this.halfMove);
    for (let i = this.repLen - 3; i >= start; i -= 2) {
      if (this.repKeyLo[i] === this.keyLo && this.repKeyHi[i] === this.keyHi) {
        return true;
      }
    }
    return false;
  }

  isInsufficientMaterial() {
    if (
      this.pieceCounts[PAWN] ||
      this.pieceCounts[PAWN | 8] ||
      this.pieceCounts[ROOK] ||
      this.pieceCounts[ROOK | 8] ||
      this.pieceCounts[QUEEN] ||
      this.pieceCounts[QUEEN | 8]
    ) {
      return false;
    }
    const wn = this.pieceCounts[KNIGHT];
    const wb = this.pieceCounts[BISHOP];
    const bn = this.pieceCounts[KNIGHT | 8];
    const bb = this.pieceCounts[BISHOP | 8];
    const wMinors = wn + wb;
    const bMinors = bn + bb;

    if (wMinors === 0 && bMinors === 0) return true;
    if ((wMinors === 1 && bMinors === 0) || (bMinors === 1 && wMinors === 0)) return true;
    return false;
  }

  putPiece(sq, piece) {
    const sq64 = sqTo64(sq);
    const type = piece & 7;
    const color = (piece >> 3) & 1;
    this.board[sq] = piece;
    this.pieceCounts[piece]++;
    this.mg[color] += MG_TABLE[piece][sq64];
    this.eg[color] += EG_TABLE[piece][sq64];
    this.phase += PHASE_WEIGHT[type];
    this.keyLo = (this.keyLo ^ ZOBRIST_PIECE_LO[piece][sq64]) >>> 0;
    this.keyHi = (this.keyHi ^ ZOBRIST_PIECE_HI[piece][sq64]) >>> 0;
  }

  removePiece(sq) {
    const piece = this.board[sq];
    const sq64 = sqTo64(sq);
    const type = piece & 7;
    const color = (piece >> 3) & 1;
    this.board[sq] = EMPTY;
    this.pieceCounts[piece]--;
    this.mg[color] -= MG_TABLE[piece][sq64];
    this.eg[color] -= EG_TABLE[piece][sq64];
    this.phase -= PHASE_WEIGHT[type];
    this.keyLo = (this.keyLo ^ ZOBRIST_PIECE_LO[piece][sq64]) >>> 0;
    this.keyHi = (this.keyHi ^ ZOBRIST_PIECE_HI[piece][sq64]) >>> 0;
    return piece;
  }

  movePiece(from, to) {
    const piece = this.board[from];
    const from64 = sqTo64(from);
    const to64 = sqTo64(to);
    const color = (piece >> 3) & 1;

    this.board[from] = EMPTY;
    this.board[to] = piece;
    this.mg[color] += MG_TABLE[piece][to64] - MG_TABLE[piece][from64];
    this.eg[color] += EG_TABLE[piece][to64] - EG_TABLE[piece][from64];
    this.keyLo = (this.keyLo ^ ZOBRIST_PIECE_LO[piece][from64] ^ ZOBRIST_PIECE_LO[piece][to64]) >>> 0;
    this.keyHi = (this.keyHi ^ ZOBRIST_PIECE_HI[piece][from64] ^ ZOBRIST_PIECE_HI[piece][to64]) >>> 0;
    if ((piece & 7) === KING) {
      this.kingSq[color] = to;
    }
  }

  makeMove(mv) {
    const sp = this.sp++;
    this.undoMove[sp] = mv;
    this.undoCastle[sp] = this.castle;
    this.undoEp[sp] = this.epSq;
    this.undoHalf[sp] = this.halfMove;
    this.undoKeyLo[sp] = this.keyLo;
    this.undoKeyHi[sp] = this.keyHi;

    const from = mv & 0x7f;
    const to = (mv >>> 7) & 0x7f;
    const cap = (mv >>> 14) & 0xf;
    const promo = (mv >>> 18) & 0x7;
    const movingPiece = this.board[from];
    const movingType = movingPiece & 7;
    const color = this.side;

    if (this.epSq !== -1) {
      this.keyLo = (this.keyLo ^ ZOBRIST_EP_LO[this.epSq & 7]) >>> 0;
      this.keyHi = (this.keyHi ^ ZOBRIST_EP_HI[this.epSq & 7]) >>> 0;
      this.epSq = -1;
    }

    if (cap !== 0 || movingType === PAWN) {
      this.halfMove = 0;
    } else {
      this.halfMove++;
    }

    if ((mv & FLAG_EP) !== 0) {
      const capSq = color === WHITE ? to + 16 : to - 16;
      this.removePiece(capSq);
      this.movePiece(from, to);
    } else {
      if (cap !== 0) {
        this.removePiece(to);
      }
      if (promo !== 0) {
        this.removePiece(from);
        this.putPiece(to, promo | (color << 3));
      } else {
        this.movePiece(from, to);
      }

      if ((mv & FLAG_CASTLE) !== 0) {
        if (to === 0x76) this.movePiece(0x77, 0x75);
        else if (to === 0x72) this.movePiece(0x70, 0x73);
        else if (to === 0x06) this.movePiece(0x07, 0x05);
        else if (to === 0x02) this.movePiece(0x00, 0x03);
      } else if ((mv & FLAG_DBL_PAWN) !== 0) {
        this.epSq = (from + to) >> 1;
        this.keyLo = (this.keyLo ^ ZOBRIST_EP_LO[this.epSq & 7]) >>> 0;
        this.keyHi = (this.keyHi ^ ZOBRIST_EP_HI[this.epSq & 7]) >>> 0;
      }
    }

    const newCastle = this.castle & CASTLE_MASK[from] & CASTLE_MASK[to];
    if (newCastle !== this.castle) {
      this.keyLo =
        (this.keyLo ^ ZOBRIST_CASTLE_LO[this.castle] ^ ZOBRIST_CASTLE_LO[newCastle]) >>> 0;
      this.keyHi =
        (this.keyHi ^ ZOBRIST_CASTLE_HI[this.castle] ^ ZOBRIST_CASTLE_HI[newCastle]) >>> 0;
      this.castle = newCastle;
    }

    this.side ^= 1;
    this.keyLo = (this.keyLo ^ ZOBRIST_SIDE_LO) >>> 0;
    this.keyHi = (this.keyHi ^ ZOBRIST_SIDE_HI) >>> 0;

    this.repKeyLo[this.repLen] = this.keyLo;
    this.repKeyHi[this.repLen] = this.keyHi;
    this.repLen++;
  }

  unmakeMove() {
    this.repLen--;
    const sp = --this.sp;
    const mv = this.undoMove[sp];
    const from = mv & 0x7f;
    const to = (mv >>> 7) & 0x7f;
    const cap = (mv >>> 14) & 0xf;
    const promo = (mv >>> 18) & 0x7;

    this.side ^= 1;
    const color = this.side;

    if ((mv & FLAG_EP) !== 0) {
      this.movePiece(to, from);
      const capSq = color === WHITE ? to + 16 : to - 16;
      this.putPiece(capSq, cap);
    } else {
      if ((mv & FLAG_CASTLE) !== 0) {
        if (to === 0x76) this.movePiece(0x75, 0x77);
        else if (to === 0x72) this.movePiece(0x73, 0x70);
        else if (to === 0x06) this.movePiece(0x05, 0x07);
        else if (to === 0x02) this.movePiece(0x03, 0x00);
      }

      if (promo !== 0) {
        this.removePiece(to);
        this.putPiece(from, PAWN | (color << 3));
      } else {
        this.movePiece(to, from);
      }

      if (cap !== 0) {
        this.putPiece(to, cap);
      }
    }

    this.castle = this.undoCastle[sp];
    this.epSq = this.undoEp[sp];
    this.halfMove = this.undoHalf[sp];
    this.keyLo = this.undoKeyLo[sp];
    this.keyHi = this.undoKeyHi[sp];
  }

  makeNullMove() {
    const sp = this.sp++;
    this.undoMove[sp] = 0;
    this.undoCastle[sp] = this.castle;
    this.undoEp[sp] = this.epSq;
    this.undoHalf[sp] = this.halfMove;
    this.undoKeyLo[sp] = this.keyLo;
    this.undoKeyHi[sp] = this.keyHi;

    if (this.epSq !== -1) {
      this.keyLo = (this.keyLo ^ ZOBRIST_EP_LO[this.epSq & 7]) >>> 0;
      this.keyHi = (this.keyHi ^ ZOBRIST_EP_HI[this.epSq & 7]) >>> 0;
      this.epSq = -1;
    }
    this.halfMove++;
    this.side ^= 1;
    this.keyLo = (this.keyLo ^ ZOBRIST_SIDE_LO) >>> 0;
    this.keyHi = (this.keyHi ^ ZOBRIST_SIDE_HI) >>> 0;
    this.repKeyLo[this.repLen] = this.keyLo;
    this.repKeyHi[this.repLen] = this.keyHi;
    this.repLen++;
  }

  unmakeNullMove() {
    this.repLen--;
    const sp = --this.sp;
    this.side ^= 1;
    this.castle = this.undoCastle[sp];
    this.epSq = this.undoEp[sp];
    this.halfMove = this.undoHalf[sp];
    this.keyLo = this.undoKeyLo[sp];
    this.keyHi = this.undoKeyHi[sp];
  }

  isSquareAttacked(sq, byColor) {
    const board = this.board;
    const col8 = byColor << 3;

    // Pawns
    if (byColor === WHITE) {
      const p1 = sq + 15;
      const p2 = sq + 17;
      if ((p1 & 0x88) === 0 && board[p1] === PAWN) return true;
      if ((p2 & 0x88) === 0 && board[p2] === PAWN) return true;
    } else {
      const p1 = sq - 15;
      const p2 = sq - 17;
      if ((p1 & 0x88) === 0 && board[p1] === (PAWN | 8)) return true;
      if ((p2 & 0x88) === 0 && board[p2] === (PAWN | 8)) return true;
    }

    // Knights
    const enemyN = KNIGHT | col8;
    for (let i = 0; i < 8; i++) {
      const s = sq + N_OFFSETS[i];
      if ((s & 0x88) === 0 && board[s] === enemyN) return true;
    }

    // Kings
    const enemyK = KING | col8;
    for (let i = 0; i < 8; i++) {
      const s = sq + K_OFFSETS[i];
      if ((s & 0x88) === 0 && board[s] === enemyK) return true;
    }

    // Diagonal rays (Bishops & Queens)
    const enemyB = BISHOP | col8;
    const enemyQ = QUEEN | col8;
    for (let i = 0; i < 4; i++) {
      const step = B_OFFSETS[i];
      let s = sq + step;
      while ((s & 0x88) === 0) {
        const p = board[s];
        if (p !== 0) {
          if (p === enemyB || p === enemyQ) return true;
          break;
        }
        s += step;
      }
    }

    // Orthogonal rays (Rooks & Queens)
    const enemyR = ROOK | col8;
    for (let i = 0; i < 4; i++) {
      const step = R_OFFSETS[i];
      let s = sq + step;
      while ((s & 0x88) === 0) {
        const p = board[s];
        if (p !== 0) {
          if (p === enemyR || p === enemyQ) return true;
          break;
        }
        s += step;
      }
    }

    return false;
  }

  inCheck() {
    return this.isSquareAttacked(this.kingSq[this.side], this.side ^ 1);
  }

  generatePseudoMoves(outList, capturesOnly = false) {
    const board = this.board;
    const side = this.side;
    const stm8 = side << 3;
    const enemy8 = (side ^ 1) << 3;
    const ep = this.epSq;
    let count = 0;

    for (let row = 0; row < 8; row++) {
      const rowBase = row << 4;
      for (let col = 0; col < 8; col++) {
        const sq = rowBase | col;
        const p = board[sq];
        if (p === 0 || (p & 8) !== stm8) continue;

        const type = p & 7;
        if (type === PAWN) {
          if (side === WHITE) {
            const up = sq - 16;
            const isPromo = row === 1;
            if (board[up] === 0) {
              if (isPromo) {
                outList[count++] = encodeMove(sq, up, 0, QUEEN);
                if (!capturesOnly) {
                  outList[count++] = encodeMove(sq, up, 0, KNIGHT);
                  outList[count++] = encodeMove(sq, up, 0, ROOK);
                  outList[count++] = encodeMove(sq, up, 0, BISHOP);
                }
              } else if (!capturesOnly) {
                outList[count++] = encodeMove(sq, up);
                if (row === 6) {
                  const up2 = sq - 32;
                  if (board[up2] === 0) {
                    outList[count++] = encodeMove(sq, up2, 0, 0, FLAG_DBL_PAWN);
                  }
                }
              }
            }
            for (let d = 0; d < 2; d++) {
              const capSq = sq + (d === 0 ? -17 : -15);
              if ((capSq & 0x88) !== 0) continue;
              const target = board[capSq];
              if (target !== 0 && (target & 8) === enemy8) {
                if (isPromo) {
                  outList[count++] = encodeMove(sq, capSq, target, QUEEN);
                  outList[count++] = encodeMove(sq, capSq, target, KNIGHT);
                  outList[count++] = encodeMove(sq, capSq, target, ROOK);
                  outList[count++] = encodeMove(sq, capSq, target, BISHOP);
                } else {
                  outList[count++] = encodeMove(sq, capSq, target);
                }
              } else if (capSq === ep && ep !== -1) {
                outList[count++] = encodeMove(sq, capSq, PAWN | 8, 0, FLAG_EP);
              }
            }
          } else {
            const dn = sq + 16;
            const isPromo = row === 6;
            if (board[dn] === 0) {
              if (isPromo) {
                outList[count++] = encodeMove(sq, dn, 0, QUEEN);
                if (!capturesOnly) {
                  outList[count++] = encodeMove(sq, dn, 0, KNIGHT);
                  outList[count++] = encodeMove(sq, dn, 0, ROOK);
                  outList[count++] = encodeMove(sq, dn, 0, BISHOP);
                }
              } else if (!capturesOnly) {
                outList[count++] = encodeMove(sq, dn);
                if (row === 1) {
                  const dn2 = sq + 32;
                  if (board[dn2] === 0) {
                    outList[count++] = encodeMove(sq, dn2, 0, 0, FLAG_DBL_PAWN);
                  }
                }
              }
            }
            for (let d = 0; d < 2; d++) {
              const capSq = sq + (d === 0 ? 15 : 17);
              if ((capSq & 0x88) !== 0) continue;
              const target = board[capSq];
              if (target !== 0 && (target & 8) === enemy8) {
                if (isPromo) {
                  outList[count++] = encodeMove(sq, capSq, target, QUEEN);
                  outList[count++] = encodeMove(sq, capSq, target, KNIGHT);
                  outList[count++] = encodeMove(sq, capSq, target, ROOK);
                  outList[count++] = encodeMove(sq, capSq, target, BISHOP);
                } else {
                  outList[count++] = encodeMove(sq, capSq, target);
                }
              } else if (capSq === ep && ep !== -1) {
                outList[count++] = encodeMove(sq, capSq, PAWN, 0, FLAG_EP);
              }
            }
          }
        } else if (type === KNIGHT) {
          for (let i = 0; i < 8; i++) {
            const to = sq + N_OFFSETS[i];
            if ((to & 0x88) !== 0) continue;
            const target = board[to];
            if (target === 0) {
              if (!capturesOnly) outList[count++] = encodeMove(sq, to);
            } else if ((target & 8) === enemy8) {
              outList[count++] = encodeMove(sq, to, target);
            }
          }
        } else if (type === KING) {
          for (let i = 0; i < 8; i++) {
            const to = sq + K_OFFSETS[i];
            if ((to & 0x88) !== 0) continue;
            const target = board[to];
            if (target === 0) {
              if (!capturesOnly) outList[count++] = encodeMove(sq, to);
            } else if ((target & 8) === enemy8) {
              outList[count++] = encodeMove(sq, to, target);
            }
          }
          if (!capturesOnly) {
            if (side === WHITE && sq === 0x74) {
              if (
                (this.castle & CASTLE_WK) !== 0 &&
                board[0x75] === 0 &&
                board[0x76] === 0 &&
                !this.isSquareAttacked(0x74, BLACK) &&
                !this.isSquareAttacked(0x75, BLACK) &&
                !this.isSquareAttacked(0x76, BLACK)
              ) {
                outList[count++] = encodeMove(0x74, 0x76, 0, 0, FLAG_CASTLE);
              }
              if (
                (this.castle & CASTLE_WQ) !== 0 &&
                board[0x73] === 0 &&
                board[0x72] === 0 &&
                board[0x71] === 0 &&
                !this.isSquareAttacked(0x74, BLACK) &&
                !this.isSquareAttacked(0x73, BLACK) &&
                !this.isSquareAttacked(0x72, BLACK)
              ) {
                outList[count++] = encodeMove(0x74, 0x72, 0, 0, FLAG_CASTLE);
              }
            } else if (side === BLACK && sq === 0x04) {
              if (
                (this.castle & CASTLE_BK) !== 0 &&
                board[0x05] === 0 &&
                board[0x06] === 0 &&
                !this.isSquareAttacked(0x04, WHITE) &&
                !this.isSquareAttacked(0x05, WHITE) &&
                !this.isSquareAttacked(0x06, WHITE)
              ) {
                outList[count++] = encodeMove(0x04, 0x06, 0, 0, FLAG_CASTLE);
              }
              if (
                (this.castle & CASTLE_BQ) !== 0 &&
                board[0x03] === 0 &&
                board[0x02] === 0 &&
                board[0x01] === 0 &&
                !this.isSquareAttacked(0x04, WHITE) &&
                !this.isSquareAttacked(0x03, WHITE) &&
                !this.isSquareAttacked(0x02, WHITE)
              ) {
                outList[count++] = encodeMove(0x04, 0x02, 0, 0, FLAG_CASTLE);
              }
            }
          }
        } else {
          const offsets = type === BISHOP ? B_OFFSETS : type === ROOK ? R_OFFSETS : Q_OFFSETS;
          for (let i = 0; i < offsets.length; i++) {
            const step = offsets[i];
            let to = sq + step;
            while ((to & 0x88) === 0) {
              const target = board[to];
              if (target === 0) {
                if (!capturesOnly) outList[count++] = encodeMove(sq, to);
              } else {
                if ((target & 8) === enemy8) {
                  outList[count++] = encodeMove(sq, to, target);
                }
                break;
              }
              to += step;
            }
          }
        }
      }
    }

    return count;
  }

  generateLegalMoves() {
    const buf = this.moveLists[0];
    const pseudoCount = this.generatePseudoMoves(buf, false);
    const legal = [];
    const moverColor = this.side;
    for (let i = 0; i < pseudoCount; i++) {
      const mv = buf[i];
      this.makeMove(mv);
      if (!this.isSquareAttacked(this.kingSq[moverColor], moverColor ^ 1)) {
        legal.push(mv);
      }
      this.unmakeMove();
    }
    return legal;
  }

  // Static Exchange Evaluation on target square using simplified fast swap loop (sufficient for ordering & Q-pruning)
  see(mv) {
    const from = mv & 0x7f;
    const to = (mv >>> 7) & 0x7f;
    const promo = (mv >>> 18) & 0x7;
    const cap = (mv >>> 14) & 0xf;
    let firstGain = SEE_VALUES[cap & 7];
    if (promo !== 0) {
      firstGain += SEE_VALUES[promo] - SEE_VALUES[PAWN];
    }
    if ((mv & FLAG_EP) !== 0) return firstGain;

    const attackerType = promo !== 0 ? promo : this.board[from] & 7;
    const attackerVal = SEE_VALUES[attackerType];
    if (firstGain >= attackerVal) {
      return firstGain; // Capturing higher/equal value piece cannot lose material before swaps, check enemy undefended fast anyway? Wait: QxQ defended is 0, PxR is +400!
    }

    // Only run full ray/attacker check when capturing equal/higher risk (e.g. PxP or NxB or QxP)
    const board = this.board;
    const origFrom = board[from];
    board[from] = EMPTY;

    const gain = this.seeGain;
    const remSq = this.seeSq;
    const remPiece = this.seePiece;
    let remCount = 0;
    let d = 0;
    gain[0] = firstGain;
    let side = this.side ^ 1;
    let nextVictimVal = attackerVal;

    const findSmallestAttacker = (targetSq, color) => {
      const col8 = color << 3;
      const pTarget = color === WHITE ? PAWN : PAWN | 8;
      if (color === WHITE) {
        const p1 = targetSq + 15;
        const p2 = targetSq + 17;
        if ((p1 & 0x88) === 0 && board[p1] === pTarget) return p1;
        if ((p2 & 0x88) === 0 && board[p2] === pTarget) return p2;
      } else {
        const p1 = targetSq - 15;
        const p2 = targetSq - 17;
        if ((p1 & 0x88) === 0 && board[p1] === pTarget) return p1;
        if ((p2 & 0x88) === 0 && board[p2] === pTarget) return p2;
      }

      const nTarget = KNIGHT | col8;
      for (let i = 0; i < 8; i++) {
        const s = targetSq + N_OFFSETS[i];
        if ((s & 0x88) === 0 && board[s] === nTarget) return s;
      }

      const bTarget = BISHOP | col8;
      for (let i = 0; i < 4; i++) {
        const step = B_OFFSETS[i];
        let s = targetSq + step;
        while ((s & 0x88) === 0) {
          const p = board[s];
          if (p !== 0) {
            if (p === bTarget) return s;
            break;
          }
          s += step;
        }
      }

      const rTarget = ROOK | col8;
      for (let i = 0; i < 4; i++) {
        const step = R_OFFSETS[i];
        let s = targetSq + step;
        while ((s & 0x88) === 0) {
          const p = board[s];
          if (p !== 0) {
            if (p === rTarget) return s;
            break;
          }
          s += step;
        }
      }

      const qTarget = QUEEN | col8;
      for (let i = 0; i < 8; i++) {
        const step = Q_OFFSETS[i];
        let s = targetSq + step;
        while ((s & 0x88) === 0) {
          const p = board[s];
          if (p !== 0) {
            if (p === qTarget) return s;
            break;
          }
          s += step;
        }
      }

      const kTarget = KING | col8;
      for (let i = 0; i < 8; i++) {
        const s = targetSq + K_OFFSETS[i];
        if ((s & 0x88) === 0 && board[s] === kTarget) return s;
      }

      return -1;
    };

    while (d < 30) {
      d++;
      const atkSq = findSmallestAttacker(to, side);
      if (atkSq === -1) break;
      gain[d] = nextVictimVal - gain[d - 1];
      if (Math.max(-gain[d - 1], gain[d]) < 0) break;
      nextVictimVal = SEE_VALUES[board[atkSq] & 7];
      remSq[remCount] = atkSq;
      remPiece[remCount] = board[atkSq];
      remCount++;
      board[atkSq] = EMPTY;
      side ^= 1;
    }

    for (let i = 0; i < remCount; i++) {
      board[remSq[i]] = remPiece[i];
    }
    board[from] = origFrom;

    while (--d > 0) {
      gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
    }
    return gain[0];
  }

  evaluate() {
    const board = this.board;
    let mgW = this.mg[WHITE];
    let mgB = this.mg[BLACK];
    let egW = this.eg[WHITE];
    let egB = this.eg[BLACK];

    // Bishop pair bonus
    if (this.pieceCounts[BISHOP] >= 2) {
      mgW += 30;
      egW += 45;
    }
    if (this.pieceCounts[BISHOP | 8] >= 2) {
      mgB += 30;
      egB += 45;
    }

    // Track pawn counts and extreme pawn rows by file for structure + passed + rook-file checks
    let wPawnMask = 0;
    let bPawnMask = 0;
    const wFilePawns = [0, 0, 0, 0, 0, 0, 0, 0];
    const bFilePawns = [0, 0, 0, 0, 0, 0, 0, 0];
    const wMinRow = [8, 8, 8, 8, 8, 8, 8, 8]; // most advanced White pawn (smallest row)
    const wMaxRow = [-1, -1, -1, -1, -1, -1, -1, -1]; // least advanced White pawn (blocks Black passers)
    const bMaxRow = [-1, -1, -1, -1, -1, -1, -1, -1]; // most advanced Black pawn (largest row)
    const bMinRow = [8, 8, 8, 8, 8, 8, 8, 8]; // least advanced Black pawn (blocks White passers)

    for (let row = 1; row <= 6; row++) {
      const base = row << 4;
      for (let col = 0; col < 8; col++) {
        const p = board[base | col];
        if (p === PAWN) {
          wFilePawns[col]++;
          wPawnMask |= 1 << col;
          if (row < wMinRow[col]) wMinRow[col] = row;
          if (row > wMaxRow[col]) wMaxRow[col] = row;
        } else if (p === (PAWN | 8)) {
          bFilePawns[col]++;
          bPawnMask |= 1 << col;
          if (row > bMaxRow[col]) bMaxRow[col] = row;
          if (row < bMinRow[col]) bMinRow[col] = row;
        }
      }
    }

    // Pawn structure & passed pawns + king proximity
    const wKingSq = this.kingSq[WHITE];
    const bKingSq = this.kingSq[BLACK];
    const wKingRow = wKingSq >> 4;
    const wKingCol = wKingSq & 7;
    const bKingRow = bKingSq >> 4;
    const bKingCol = bKingSq & 7;

    for (let col = 0; col < 8; col++) {
      // Doubled pawns
      if (wFilePawns[col] > 1) {
        const pen = 12 * (wFilePawns[col] - 1);
        mgW -= pen;
        egW -= pen + 6 * (wFilePawns[col] - 1);
      }
      if (bFilePawns[col] > 1) {
        const pen = 12 * (bFilePawns[col] - 1);
        mgB -= pen;
        egB -= pen + 6 * (bFilePawns[col] - 1);
      }

      // Isolated pawns
      const adjMask = (col > 0 ? 1 << (col - 1) : 0) | (col < 7 ? 1 << (col + 1) : 0);
      if (wFilePawns[col] > 0 && (wPawnMask & adjMask) === 0) {
        mgW -= 14 * wFilePawns[col];
        egW -= 18 * wFilePawns[col];
      }
      if (bFilePawns[col] > 0 && (bPawnMask & adjMask) === 0) {
        mgB -= 14 * bFilePawns[col];
        egB -= 18 * bFilePawns[col];
      }

      // Passed White pawns (on wMinRow[col]): no Black pawn anywhere with row < r on col-1..col+1
      if (wFilePawns[col] > 0) {
        const r = wMinRow[col];
        const blocked =
          bMinRow[col] < r ||
          (col > 0 && bMinRow[col - 1] < r) ||
          (col < 7 && bMinRow[col + 1] < r);
        if (!blocked) {
          const adv = 7 - r;
          mgW += PASSED_MG[adv];
          egW += PASSED_EG[adv];
          if (board[((r - 1) << 4) | col] === EMPTY) egW += adv * 4;
          const distFriendly = Math.max(Math.abs(wKingRow - r), Math.abs(wKingCol - col));
          const distEnemy = Math.max(Math.abs(bKingRow - (r - 1)), Math.abs(bKingCol - col));
          egW += distEnemy * 5 - distFriendly * 3 + (r === 1 ? 15 : 0);
        }
      }

      // Passed Black pawns (on bMaxRow[col]): no White pawn anywhere with row > r on col-1..col+1
      if (bFilePawns[col] > 0) {
        const r = bMaxRow[col];
        const blocked =
          wMaxRow[col] > r ||
          (col > 0 && wMaxRow[col - 1] > r) ||
          (col < 7 && wMaxRow[col + 1] > r);
        if (!blocked) {
          const adv = r;
          mgB += PASSED_MG[adv];
          egB += PASSED_EG[adv];
          if (board[((r + 1) << 4) | col] === EMPTY) egB += adv * 4;
          const distFriendly = Math.max(Math.abs(bKingRow - r), Math.abs(bKingCol - col));
          const distEnemy = Math.max(Math.abs(wKingRow - (r + 1)), Math.abs(wKingCol - col));
          egB += distEnemy * 5 - distFriendly * 3 + (r === 6 ? 15 : 0);
        }
      }
    }

    // Scan Rooks (open/semi-open file, 7th rank) & Knight outposts
    const hasBlackPawns = bPawnMask !== 0;
    const hasWhitePawns = wPawnMask !== 0;
    for (let row = 0; row < 8; row++) {
      const base = row << 4;
      for (let col = 0; col < 8; col++) {
        const p = board[base | col];
        if (p === 0 || (p & 7) === PAWN || (p & 7) === KING) continue;

        if (p === ROOK) {
          if (wFilePawns[col] === 0) {
            if (bFilePawns[col] === 0) {
              mgW += 26;
              egW += 18;
            } else {
              mgW += 14;
              egW += 10;
            }
          }
          if (row === 1 && (bKingRow === 0 || hasBlackPawns)) {
            mgW += 18;
            egW += 26;
          }
        } else if (p === (ROOK | 8)) {
          if (bFilePawns[col] === 0) {
            if (wFilePawns[col] === 0) {
              mgB += 26;
              egB += 18;
            } else {
              mgB += 14;
              egB += 10;
            }
          }
          if (row === 6 && (wKingRow === 7 || hasWhitePawns)) {
            mgB += 18;
            egB += 26;
          }
        } else if (p === KNIGHT && row >= 2 && row <= 4) {
          const sq = base | col;
          const defended =
            (col > 0 && board[sq + 15] === PAWN) || (col < 7 && board[sq + 17] === PAWN);
          if (defended) {
            const noBlackPawnAtk =
              (col === 0 || bMinRow[col - 1] >= row) && (col === 7 || bMinRow[col + 1] >= row);
            if (noBlackPawnAtk) {
              mgW += 24;
              egW += 16;
            } else {
              mgW += 10;
            }
          }
        } else if (p === (KNIGHT | 8) && row >= 3 && row <= 5) {
          const sq = base | col;
          const defended =
            (col > 0 && board[sq - 17] === (PAWN | 8)) ||
            (col < 7 && board[sq - 15] === (PAWN | 8));
          if (defended) {
            const noWhitePawnAtk =
              (col === 0 || wMaxRow[col - 1] <= row) && (col === 7 || wMaxRow[col + 1] <= row);
            if (noWhitePawnAtk) {
              mgB += 24;
              egB += 16;
            } else {
              mgB += 10;
            }
          }
        }
      }
    }

    // King safety (middlegame pawn shield + open file near king)
    if (wKingRow >= 6 && (wKingCol <= 2 || wKingCol >= 5)) {
      const startCol = Math.max(0, wKingCol - 1);
      const endCol = Math.min(7, wKingCol + 1);
      for (let c = startCol; c <= endCol; c++) {
        const s1 = board[(6 << 4) | c];
        const s2 = board[(5 << 4) | c];
        if (s1 === PAWN) mgW += 14;
        else if (s2 === PAWN) mgW += 8;
        else if (wFilePawns[c] === 0) mgW -= 16;
      }
    }
    if (bKingRow <= 1 && (bKingCol <= 2 || bKingCol >= 5)) {
      const startCol = Math.max(0, bKingCol - 1);
      const endCol = Math.min(7, bKingCol + 1);
      for (let c = startCol; c <= endCol; c++) {
        const s1 = board[(1 << 4) | c];
        const s2 = board[(2 << 4) | c];
        if (s1 === (PAWN | 8)) mgB += 14;
        else if (s2 === (PAWN | 8)) mgB += 8;
        else if (bFilePawns[c] === 0) mgB -= 16;
      }
    }

    // Interpolate MG vs EG by game phase (clamped 0..24)
    const mgPhase = Math.min(24, this.phase);
    const egPhase = 24 - mgPhase;
    let score = Math.trunc(((mgW - mgB) * mgPhase + (egW - egB) * egPhase) / 24);

    // Endgame mop-up: when significantly up material in low-phase endgames, drive losing king to corners & bring own king close
    if (egPhase >= 16) {
      if (score > 250) {
        const centerDistLose =
          Math.max(Math.abs(bKingRow - 3.5), Math.abs(bKingCol - 3.5)) * 12;
        const kingDist = Math.abs(wKingRow - bKingRow) + Math.abs(wKingCol - bKingCol);
        score += Math.trunc(((centerDistLose + (14 - kingDist) * 5) * egPhase) / 24);
      } else if (score < -250) {
        const centerDistLose =
          Math.max(Math.abs(wKingRow - 3.5), Math.abs(wKingCol - 3.5)) * 12;
        const kingDist = Math.abs(wKingRow - bKingRow) + Math.abs(wKingCol - bKingCol);
        score -= Math.trunc(((centerDistLose + (14 - kingDist) * 5) * egPhase) / 24);
      }
    }

    // Side-to-move tempo + POV conversion
    return (this.side === WHITE ? score : -score) + 12;
  }

  hasNonPawnMaterial(color) {
    const col8 = color << 3;
    return (
      this.pieceCounts[KNIGHT | col8] > 0 ||
      this.pieceCounts[BISHOP | col8] > 0 ||
      this.pieceCounts[ROOK | col8] > 0 ||
      this.pieceCounts[QUEEN | col8] > 0
    );
  }

  scoreMoves(moves, scores, count, ply, ttMove) {
    const k1 = this.killer1[ply];
    const k2 = this.killer2[ply];
    const hist = this.history[this.side];

    for (let i = 0; i < count; i++) {
      const mv = moves[i];
      if (ttMove !== 0 && moveKeyMatch(mv, ttMove)) {
        scores[i] = 10000000;
        continue;
      }
      const cap = (mv >>> 14) & 0xf;
      const promo = (mv >>> 18) & 0x7;
      if (cap !== 0 || promo !== 0) {
        const seeScore = this.see(mv);
        if (seeScore >= 0) {
          const attacker = this.board[mv & 0x7f] & 7;
          scores[i] =
            1000000 + SEE_VALUES[cap & 7] * 16 - SEE_VALUES[attacker] + SEE_VALUES[promo] * 4;
        } else {
          scores[i] = -50000 + seeScore;
        }
      } else if (mv === k1) {
        scores[i] = 900000;
      } else if (mv === k2) {
        scores[i] = 800000;
      } else if ((mv & FLAG_CASTLE) !== 0) {
        scores[i] = 500000;
      } else {
        const from64 = sqTo64(mv & 0x7f);
        const to64 = sqTo64((mv >>> 7) & 0x7f);
        scores[i] = hist[(from64 << 6) | to64];
      }
    }
  }

  pickNextMove(moves, scores, start, count) {
    let bestIdx = start;
    let bestScore = scores[start];
    for (let i = start + 1; i < count; i++) {
      if (scores[i] > bestScore) {
        bestScore = scores[i];
        bestIdx = i;
      }
    }
    if (bestIdx !== start) {
      const tmpM = moves[start];
      moves[start] = moves[bestIdx];
      moves[bestIdx] = tmpM;
      const tmpS = scores[start];
      scores[start] = scores[bestIdx];
      scores[bestIdx] = tmpS;
    }
    return moves[start];
  }

  qSearch(alpha, beta, ply) {
    if ((++this.nodes & 2047) === 0 && Date.now() >= this.deadlineMs) {
      this.stopped = true;
      return 0;
    }

    if (this.halfMove >= 100 || this.isInsufficientMaterial()) {
      return 0;
    }

    const inCheck = this.inCheck();
    if (ply >= MAX_PLY + MAX_Q_PLY) {
      return inCheck ? 0 : this.evaluate();
    }

    if (!inCheck) {
      const standPat = this.evaluate();
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
    }

    const listIdx = ply;
    const moves = this.moveLists[listIdx];
    const scores = this.scoreLists[listIdx];
    const count = this.generatePseudoMoves(moves, !inCheck);

    for (let i = 0; i < count; i++) {
      const mv = moves[i];
      const cap = (mv >>> 14) & 0xf;
      const promo = (mv >>> 18) & 0x7;
      if (cap !== 0 || promo !== 0) {
        const attacker = this.board[mv & 0x7f] & 7;
        scores[i] = 100000 + SEE_VALUES[cap & 7] * 16 - SEE_VALUES[attacker] + SEE_VALUES[promo] * 4;
      } else {
        scores[i] = 0;
      }
    }

    const moverColor = this.side;
    let legalCount = 0;

    for (let i = 0; i < count; i++) {
      const mv = this.pickNextMove(moves, scores, i, count);
      const promo = (mv >>> 18) & 0x7;

      if (!inCheck) {
        if (promo !== 0 && promo !== QUEEN && promo !== KNIGHT) continue;
        if (this.see(mv) < 0) continue;
      }

      this.makeMove(mv);
      if (this.isSquareAttacked(this.kingSq[moverColor], moverColor ^ 1)) {
        this.unmakeMove();
        continue;
      }
      legalCount++;

      const score = -this.qSearch(-beta, -alpha, ply + 1);
      this.unmakeMove();
      if (this.stopped) return 0;

      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }

    if (inCheck && legalCount === 0) {
      return -MATE_SCORE + ply;
    }

    return alpha;
  }

  probeTT(ply) {
    const idx = this.keyLo & TT_MASK;
    if (this.ttKeyLo[idx] !== this.keyLo || this.ttKeyHi[idx] !== this.keyHi) {
      return null;
    }
    let score = this.ttScore[idx];
    if (score >= MATE_THRESHOLD) score -= ply;
    else if (score <= -MATE_THRESHOLD) score += ply;
    return {
      move: this.ttMove[idx],
      score,
      depth: this.ttDepth[idx],
      flag: this.ttFlag[idx],
    };
  }

  storeTT(depth, flag, score, bestMove, ply) {
    if (this.stopped) return;
    const idx = this.keyLo & TT_MASK;
    let storedScore = score;
    if (storedScore >= MATE_THRESHOLD) storedScore += ply;
    else if (storedScore <= -MATE_THRESHOLD) storedScore -= ply;

    // Replace policy: deeper or same position or empty slot
    if (
      this.ttKeyLo[idx] === 0 ||
      (this.ttKeyLo[idx] === this.keyLo && this.ttKeyHi[idx] === this.keyHi) ||
      depth >= this.ttDepth[idx] - 1
    ) {
      this.ttKeyLo[idx] = this.keyLo;
      this.ttKeyHi[idx] = this.keyHi;
      this.ttDepth[idx] = depth;
      this.ttFlag[idx] = flag;
      this.ttScore[idx] = storedScore;
      if (bestMove !== 0) this.ttMove[idx] = bestMove;
    }
  }

  negamax(depth, alpha, beta, ply, allowNull) {
    if ((++this.nodes & 2047) === 0 && Date.now() >= this.deadlineMs) {
      this.stopped = true;
      return 0;
    }

    if (ply >= MAX_PLY) {
      return this.evaluate();
    }

    if (ply > 0) {
      if (this.halfMove >= 100 || this.isRepetition() || this.isInsufficientMaterial()) {
        return 0;
      }
      // Mate distance pruning
      const rAlpha = Math.max(alpha, -MATE_SCORE + ply);
      const rBeta = Math.min(beta, MATE_SCORE - ply - 1);
      if (rAlpha >= rBeta) return rAlpha;
    }

    const inCheck = this.inCheck();
    if (inCheck && depth < 12) {
      depth += 1;
    }

    if (depth <= 0) {
      return this.qSearch(alpha, beta, ply);
    }

    const isPv = beta - alpha > 1;
    const origAlpha = alpha;
    let ttMove = 0;

    const ttHit = this.probeTT(ply);
    if (ttHit) {
      ttMove = ttHit.move;
      if (ply > 0 && !isPv && ttHit.depth >= depth) {
        if (ttHit.flag === TT_EXACT) return ttHit.score;
        if (ttHit.flag === TT_LOWER && ttHit.score >= beta) return ttHit.score;
        if (ttHit.flag === TT_UPPER && ttHit.score <= alpha) return ttHit.score;
      }
    }

    const staticEval = !inCheck ? this.evaluate() : -MATE_SCORE;

    // Reverse futility pruning (static null move) near leaves
    if (
      ply > 0 &&
      !isPv &&
      !inCheck &&
      depth <= 3 &&
      beta < MATE_THRESHOLD &&
      staticEval - 125 * depth >= beta
    ) {
      return staticEval;
    }

    // Null-Move Pruning
    if (
      ply > 0 &&
      !isPv &&
      !inCheck &&
      allowNull &&
      depth >= 3 &&
      staticEval >= beta &&
      this.hasNonPawnMaterial(this.side)
    ) {
      const reduction = depth >= 6 ? 3 : 2;
      this.makeNullMove();
      const nullScore = -this.negamax(depth - 1 - reduction, -beta, -beta + 1, ply + 1, false);
      this.unmakeNullMove();
      if (this.stopped) return 0;
      if (nullScore >= beta) {
        return nullScore >= MATE_THRESHOLD ? beta : nullScore;
      }
    }

    const moves = this.moveLists[ply];
    const scores = this.scoreLists[ply];
    const count = this.generatePseudoMoves(moves, false);
    this.scoreMoves(moves, scores, count, ply, ttMove);

    const moverColor = this.side;
    const futilityOk =
      ply > 0 && !isPv && !inCheck && depth <= 2 && alpha < MATE_THRESHOLD && alpha > -MATE_THRESHOLD;
    const futilityMargin = depth === 1 ? 190 : 360;

    let bestScore = -MATE_SCORE - 1;
    let bestMove = 0;
    let legalCount = 0;

    for (let i = 0; i < count; i++) {
      const mv = this.pickNextMove(moves, scores, i, count);
      const isCapture = ((mv >>> 14) & 0xf) !== 0;
      const isPromo = ((mv >>> 18) & 0x7) !== 0;

      this.makeMove(mv);
      if (this.isSquareAttacked(this.kingSq[moverColor], moverColor ^ 1)) {
        this.unmakeMove();
        continue;
      }
      legalCount++;

      const givesCheck = this.inCheck();

      if (
        futilityOk &&
        legalCount > 1 &&
        !isCapture &&
        !isPromo &&
        !givesCheck &&
        staticEval + futilityMargin <= alpha
      ) {
        this.unmakeMove();
        continue;
      }

      let score;
      if (legalCount === 1) {
        score = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true);
      } else {
        let reduction = 0;
        if (
          legalCount >= 4 &&
          depth >= 3 &&
          !inCheck &&
          !isCapture &&
          !isPromo &&
          !givesCheck &&
          mv !== this.killer1[ply] &&
          mv !== this.killer2[ply]
        ) {
          reduction = legalCount >= 10 && depth >= 5 ? 2 : 1;
        }

        score = -this.negamax(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true);
        if (!this.stopped && score > alpha && reduction > 0) {
          score = -this.negamax(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        }
        if (!this.stopped && score > alpha && score < beta) {
          score = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true);
        }
      }

      this.unmakeMove();
      if (this.stopped) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = mv;
        if (ply === 0) {
          this.rootBestMove = mv;
        }
      }

      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) {
          if (!isCapture && !isPromo) {
            if (mv !== this.killer1[ply]) {
              this.killer2[ply] = this.killer1[ply];
              this.killer1[ply] = mv;
            }
            const from64 = sqTo64(mv & 0x7f);
            const to64 = sqTo64((mv >>> 7) & 0x7f);
            const idx = (from64 << 6) | to64;
            const bonus = depth * depth;
            const cur = this.history[moverColor][idx];
            this.history[moverColor][idx] = Math.min(400000, cur + bonus);
          }
          this.storeTT(depth, TT_LOWER, score, bestMove, ply);
          return score;
        }
      }
    }

    if (legalCount === 0) {
      return inCheck ? -MATE_SCORE + ply : 0;
    }

    const flag = bestScore > origAlpha ? TT_EXACT : TT_UPPER;
    this.storeTT(depth, flag, bestScore, bestMove, ply);
    return bestScore;
  }

  search(fen, options = {}) {
    const {
      timeBudgetMs = 700,
      maxDepth = 16,
      historyFens = [],
      useOpeningBook = true,
    } = options;

    if (useOpeningBook) {
      const bookMove = pickOpeningBookMove(fen);
      if (bookMove) {
        return {
          ...bookMove,
          score: 0,
          depth: 0,
          nodes: 0,
          fromBook: true,
        };
      }
    }

    this.clearSearchTables();
    this.loadPositionWithHistory(fen, historyFens);

    const legalMoves = this.generateLegalMoves();
    if (legalMoves.length === 0) return null;
    if (legalMoves.length === 1) {
      return {
        ...decodeMove(legalMoves[0]),
        score: 0,
        depth: 1,
        nodes: 1,
        fromBook: false,
      };
    }

    const startMs = Date.now();
    this.nodes = 0;
    this.stopped = false;

    // For forced mate or quick positions we still guarantee depth 2 completes before timeout checks trigger
    this.deadlineMs = Infinity;
    let bestMove = legalMoves[0];
    let bestScore = -MATE_SCORE;
    let completedDepth = 0;

    for (let depth = 1; depth <= maxDepth; depth++) {
      if (depth >= 3) {
        this.deadlineMs = startMs + timeBudgetMs;
      }

      let alpha = -MATE_SCORE;
      let beta = MATE_SCORE;
      let aspDelta = 40;
      if (depth >= 4 && Math.abs(bestScore) < MATE_THRESHOLD) {
        alpha = bestScore - aspDelta;
        beta = bestScore + aspDelta;
      }

      let iterScore = -MATE_SCORE;
      while (true) {
        this.rootBestMove = 0;
        iterScore = this.negamax(depth, alpha, beta, 0, true);
        if (this.stopped) break;

        if (iterScore <= alpha && alpha > -MATE_SCORE) {
          alpha = Math.max(-MATE_SCORE, alpha - aspDelta);
          aspDelta *= 2;
        } else if (iterScore >= beta && beta < MATE_SCORE) {
          beta = Math.min(MATE_SCORE, beta + aspDelta);
          aspDelta *= 2;
        } else {
          break;
        }
        if (aspDelta > 1000) {
          alpha = -MATE_SCORE;
          beta = MATE_SCORE;
        }
      }

      if (this.stopped) break;

      const rootTT = this.probeTT(0);
      const candidateMove =
        this.rootBestMove !== 0 ? this.rootBestMove : rootTT ? rootTT.move : 0;
      if (candidateMove !== 0) {
        const valid = legalMoves.find((m) => moveKeyMatch(m, candidateMove));
        if (valid) {
          bestMove = valid;
          bestScore = iterScore;
          completedDepth = depth;
        }
      } else {
        bestScore = iterScore;
        completedDepth = depth;
      }

      // Stop early if forced mate found cleanly or >60% of time budget consumed
      if (bestScore >= MATE_THRESHOLD - 30) break;
      const elapsed = Date.now() - startMs;
      if (depth >= 3 && elapsed >= timeBudgetMs * 0.62) break;
    }

    return {
      ...decodeMove(bestMove),
      score: bestScore,
      depth: completedDepth,
      nodes: this.nodes,
      elapsedMs: Date.now() - startMs,
      fromBook: false,
    };
  }
}

const singletonEngine = new ChessEngine();

export const analyzePosition = (fen, options = {}) => singletonEngine.search(fen, options);
export const evaluateStatic = (fen) => {
  singletonEngine.loadFen(fen);
  return singletonEngine.evaluate();
};
