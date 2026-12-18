import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { GameRoomClient } from './GameRoomClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const safeId = decodeURIComponent(id).slice(0, 32);
  const title = `Match Room #${safeId}`;
  const description =
    'Join this live Our Chess match room to play 1v1 or watch in real time with built-in voice chat and 3D capture showdowns.';

  return {
    title,
    description,
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      title: `${title} — Play or Watch Live | Our Chess`,
      description,
      images: ['/opengraph-image'],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} — Play or Watch Live | Our Chess`,
      description,
      images: ['/twitter-image'],
    },
  };
}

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
