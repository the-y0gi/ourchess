import { Suspense } from 'react';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { GameRoomClient } from './GameRoomClient';

async function GameRoomLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GameRoomClient roomId={id} />;
}

export default function GameRoomPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<MatchRoomLoader />}>
      <GameRoomLoader params={params} />
    </Suspense>
  );
}
