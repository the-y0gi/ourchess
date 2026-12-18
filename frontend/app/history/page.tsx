import type { Metadata } from 'next';
import HistoryClient from './HistoryClient';

export const metadata: Metadata = {
  title: 'Match History & Streaks',
  description: 'View your Bullet, Blitz, and Rapid chess match history, rating progress, and puzzle streaks.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function HistoryPage() {
  return <HistoryClient />;
}
