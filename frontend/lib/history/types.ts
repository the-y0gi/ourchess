import type { RawRoomMove } from '@/lib/chess/moveTimeline';
import type { RatingCategory } from '@/lib/constants/ratings';
import type { MatchAnalysisReport } from '@/lib/analysis/types';

export interface HistoryMatchSummaryRow {
  matchId: string;
  roomId: string;
  perspective: 'w' | 'b';
  userOutcome: 'win' | 'loss' | 'draw';
  status: string;
  reason: string;
  isRated: boolean;
  category?: RatingCategory;
  matchType?: 'quick' | 'private';
  casualReason?: string;
  moveCount: number;
  durationSeconds: number;
  eloAfter: number;
  eloDelta: number;
  timeControl: {
    id: string;
    label: string;
    timeInSeconds: number;
    increment: number;
    category?: RatingCategory;
  };
  opponent: {
    userId?: string | null;
    username: string;
    avatar?: string;
    eloRating: number;
    isGuest?: boolean;
    isBot?: boolean;
    canFriend?: boolean;
  };
  hasAnalysis?: boolean;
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
  analysis?: MatchAnalysisReport | null;
}
