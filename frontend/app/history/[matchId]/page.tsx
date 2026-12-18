import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { ReplayRoomClient } from './ReplayRoomClient';

export const metadata: Metadata = {
  title: 'Match Replay & Stockfish 19 Analysis',
  description: 'Review your chess game replay with Stockfish 19 accuracy analysis and opening detection.',
  robots: {
    index: false,
    follow: false,
  },
};

async function ReplayRoomLoader({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  return <ReplayRoomClient matchId={matchId} />;
}

export default function HistoryReplayPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense fallback={<MatchRoomLoader />}>
      <ReplayRoomLoader params={params} />
    </Suspense>
  );
}
