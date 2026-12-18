import { ImageResponse } from 'next/og';
import { SITE_URL } from '@/lib/seo/siteConfig';

export function renderOurChessOgImage(
  headline = 'Play Live Voice Chess & 3D Showdowns',
  eyebrow = 'FREE MULTIPLAYER BROWSER CHESS ARENA'
) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          backgroundColor: '#08080a',
          backgroundImage: 'linear-gradient(135deg, #08080a 0%, #11130e 100%)',
          color: '#ffffff',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                background: 'linear-gradient(135deg, #deff2e 0%, #c5ed00 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px solid #9ec200',
              }}
            >
              <svg width="42" height="42" viewBox="0 0 80 80" fill="none">
                <path
                  d="M 20 45.5 C 18.2 32.5, 22.8 21, 31 15"
                  stroke="#09090b"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 36.2 14 L 40.5 19.2 C 48.5 21.2, 55.6 26.8, 59.5 34.8 C 58.4 37.8, 54.8 39.2, 51.2 38.6 L 43.8 37.2 C 41.5 40.8, 34.5 44.6, 25.2 46.5 C 23.6 34.5, 27.4 22.5, 36.2 14 Z"
                  fill="#09090b"
                />
                <path
                  d="M 25.6 50.4 C 35.8 48.2, 43.5 44.2, 46.8 40.2 C 50.6 45.6, 54 51.2, 55.4 58.4 L 24.8 58.4 C 24.8 55.6, 25.1 52.8, 25.6 50.4 Z"
                  fill="#18181b"
                />
                <rect x="22" y="61.5" width="36" height="4.8" rx="2.4" fill="#09090b" />
              </svg>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 38, fontWeight: 900 }}>
              <span>Our Chess</span>
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 999,
                  backgroundColor: '#d4ff00',
                  marginLeft: 6,
                }}
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '10px 20px',
              borderRadius: 999,
              backgroundColor: 'rgba(212, 255, 0, 0.14)',
              border: '1px solid rgba(212, 255, 0, 0.45)',
              color: '#d4ff00',
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: '0.08em',
            }}
          >
            {eyebrow}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 980 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 900,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              color: '#ffffff',
            }}
          >
            {headline}
          </div>
          <div style={{ fontSize: 26, color: '#a1a1aa', lineHeight: 1.35, fontWeight: 600 }}>
            Instant 1v1 matches · Built-in live voice chat · 0.16x 3D capture battles · Free Stockfish 19 review
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 14 }}>
            {['1m Bullet', '3m & 5m Blitz', '10m Rapid', 'Live Spectators', 'No Download'].map(
              (pill) => (
                <div
                  key={pill}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 14,
                    backgroundColor: '#121216',
                    border: '1px solid #27272a',
                    color: '#e4e4e7',
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  {pill}
                </div>
              )
            )}
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#d4ff00' }}>
            {SITE_URL.replace(/^https?:\/\//, '')}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
