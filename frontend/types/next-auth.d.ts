import 'next-auth';
import 'next-auth/jwt';
import type { UserRatingsMap } from '@/lib/constants/ratings';

export interface AuthUserProfile {
  id: string;
  username: string;
  displayName?: string;
  email?: string;
  avatar?: string;
  isGuest: boolean;
  eloRating: number;
  ratings?: UserRatingsMap;
  stats?: {
    wins: number;
    losses: number;
    draws: number;
    totalGames: number;
  };
  streak?: {
    currentPuzzle: number;
    bestPuzzle: number;
    puzzlesSolved?: number;
    currentWin: number;
    bestWin: number;
    lastPlayedAt: string | null;
  };
}

declare module 'next-auth' {
  interface Session {
    backendToken?: string;
    backendUser?: AuthUserProfile;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    backendToken?: string;
    backendUser?: AuthUserProfile;
  }
}
