import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Our Chess. — Live Voice Chess & 3D Showdowns',
    short_name: 'Our Chess',
    description:
      'Real-time multiplayer chess with WebRTC live voice chat, 3D capture & checkmate showdowns, and instant matchmaking.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: '#08080a',
    theme_color: '#08080a',
    categories: ['games', 'entertainment', 'sports'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Quick Match',
        short_name: 'Quick Match',
        description: 'Jump straight into a live chess match',
        url: '/#play',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
