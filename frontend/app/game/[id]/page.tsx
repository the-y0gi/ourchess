import { Suspense } from 'react';
import { GameRoomClient } from './GameRoomClient';

async function GameRoomLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GameRoomClient roomId={id} />;
}

export default function GameRoomPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center font-sans">
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-sm font-bold shadow-sm">
            <span className="w-2.5 h-2.5 rounded-full bg-[#d4ff00] animate-pulse" />
            <span>Loading match room...</span>
          </div>
        </div>
      }
    >
      <GameRoomLoader params={params} />
    </Suspense>
  );
}
