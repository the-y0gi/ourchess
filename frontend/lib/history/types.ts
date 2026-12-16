import type { RawRoomMove } from '@/lib/chess/moveTimeline';

export interface HistoryMatchSummaryRow {
  matchId: string;
  roomId: string;
  perspective: 'w' | 'b';
  userOutcome: 'win' | 'loss' | 'draw';
  status: string;
  reason: string;
  isRated: boolean;
  moveCount: number;
  durationSeconds: number;
  eloAfter: number;
  eloDelta: number;
  timeControl: {
    id: string;
    label: string;
    timeInSeconds: number;
    increment: number;
  };
  opponent: {
    username: string;
    avatar?: string;
    eloRating: number;
    isGuest?: boolean;
    isBot?: boolean;
  };
  createdAt: string;
  endedAt: string;
}

export interface MatchReplayDetail extends HistoryMatchSummaryRow {
  pgn: string;
  fen: string;
  whitePlayer: {
    username: string;
    eloRating: number;
    eloAfter: number;
    eloDelta: number;
  };
  blackPlayer: {
    username: string;
    eloRating: number;
    eloAfter: number;
    eloDelta: number;
  };
  moves: RawRoomMove[];
}
