import { Suspense } from 'react';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { ReplayRoomClient } from './ReplayRoomClient';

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
