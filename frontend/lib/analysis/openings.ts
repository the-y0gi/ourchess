export interface OpeningMatch {
  eco: string;
  name: string;
  plies: number;
}

export interface EcoLineEntry {
  eco: string;
  name: string;
  moves: string[];
}

// Curated ECO theory book sorted & matched by longest exact SAN move prefix
export const ECO_OPENING_BOOK: EcoLineEntry[] = [
  // Open Games (1. e4 e5)
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'] },
  { eco: 'C70', name: 'Ruy Lopez: Morphy Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4'] },
  { eco: 'C60', name: 'Ruy Lopez', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { eco: 'C55', name: 'Italian Game: Two Knights Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
  { eco: 'C53', name: 'Italian Game: Giuoco Piano', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'] },
  { eco: 'C50', name: 'Italian Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { eco: 'C45', name: 'Scotch Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
  { eco: 'C42', name: "Petrov's Defense", moves: ['e4', 'e5', 'Nf3', 'Nf6'] },
  { eco: 'C41', name: 'Philidor Defense', moves: ['e4', 'e5', 'Nf3', 'd6'] },
  { eco: 'C30', name: "King's Gambit", moves: ['e4', 'e5', 'f4'] },
  { eco: 'C25', name: 'Vienna Game', moves: ['e4', 'e5', 'Nc3'] },
  { eco: 'C47', name: 'Four Knights Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'] },
  { eco: 'C20', name: "King's Pawn Game", moves: ['e4', 'e5'] },

  // Semi-Open Games (1. e4 ...)
  { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'] },
  { eco: 'B50', name: 'Sicilian Defense: Open', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4'] },
  { eco: 'B23', name: 'Sicilian Defense: Closed', moves: ['e4', 'c5', 'Nc3'] },
  { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', moves: ['e4', 'c5', 'c3'] },
  { eco: 'B20', name: 'Sicilian Defense', moves: ['e4', 'c5'] },
  { eco: 'C02', name: 'French Defense: Advance Variation', moves: ['e4', 'e6', 'd4', 'd5', 'e5'] },
  { eco: 'C01', name: 'French Defense: Exchange Variation', moves: ['e4', 'e6', 'd4', 'd5', 'exd5'] },
  { eco: 'C11', name: 'French Defense: Classical', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'] },
  { eco: 'C00', name: 'French Defense', moves: ['e4', 'e6'] },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', moves: ['e4', 'c6', 'd4', 'd5', 'e5'] },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: ['e4', 'c6'] },
  { eco: 'B01', name: 'Scandinavian Defense', moves: ['e4', 'd5'] },
  { eco: 'B07', name: 'Pirc Defense', moves: ['e4', 'd6', 'd4', 'Nf6'] },
  { eco: 'B02', name: "Alekhine's Defense", moves: ['e4', 'Nf6'] },

  // Closed & Semi-Closed Games (1. d4 ...)
  { eco: 'D37', name: "Queen's Gambit Declined", moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'] },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: ['d4', 'd5', 'c4', 'e6'] },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: ['d4', 'd5', 'c4', 'dxc4'] },
  { eco: 'D10', name: 'Slav Defense', moves: ['d4', 'd5', 'c4', 'c6'] },
  { eco: 'D06', name: "Queen's Gambit", moves: ['d4', 'd5', 'c4'] },
  { eco: 'D02', name: 'London System', moves: ['d4', 'd5', 'Bf4'] },
  { eco: 'D02', name: 'London System', moves: ['d4', 'Nf6', 'Bf4'] },
  { eco: 'D00', name: "Queen's Pawn Opening", moves: ['d4', 'd5'] },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
  { eco: 'E00', name: 'Catalan Opening', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'] },
  { eco: 'E60', name: "King's Indian Defense", moves: ['d4', 'Nf6', 'c4', 'g6'] },
  { eco: 'D80', name: 'Grunfeld Defense', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'] },
  { eco: 'A80', name: 'Dutch Defense', moves: ['d4', 'f5'] },
  { eco: 'A45', name: 'Indian Game', moves: ['d4', 'Nf6'] },

  // Flank Openings
  { eco: 'A20', name: 'English Opening: Reversed Sicilian', moves: ['c4', 'e5'] },
  { eco: 'A15', name: 'English Opening: Anglo-Indian', moves: ['c4', 'Nf6'] },
  { eco: 'A10', name: 'English Opening', moves: ['c4'] },
  { eco: 'A06', name: 'Reti Opening', moves: ['Nf3', 'd5'] },
  { eco: 'A04', name: 'Zukertort Opening', moves: ['Nf3'] },
  { eco: 'B00', name: "King's Pawn Opening", moves: ['e4'] },
  { eco: 'A40', name: "Queen's Pawn Opening", moves: ['d4'] },
  { eco: 'A00', name: 'Uncommon Opening', moves: [] },
];

const cleanSan = (san: string) => san.replace(/[+#!?]+$/g, '');

export function detectOpeningForMoves(sanMoves: string[]): OpeningMatch {
  const normalized = sanMoves.slice(0, 14).map(cleanSan);
  let best: OpeningMatch = { eco: 'A00', name: 'Custom Opening', plies: 0 };

  for (const entry of ECO_OPENING_BOOK) {
    if (entry.moves.length === 0 || entry.moves.length > normalized.length) continue;
    let matches = true;
    for (let i = 0; i < entry.moves.length; i++) {
      if (normalized[i] !== entry.moves[i]) {
        matches = false;
        break;
      }
    }
    if (matches && entry.moves.length > best.plies) {
      best = {
        eco: entry.eco,
        name: entry.name,
        plies: entry.moves.length,
      };
    }
  }

  return best;
}
