import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo/siteConfig';

const PUBLIC_ALLOW_PATHS = [
  '/',
  '/play',
  '/puzzles',
  '/openings',
  '/analyze',
  '/watch',
  '/about',
  '/privacy',
  '/terms',
  '/llms.txt',
  '/llms-full.txt',
];

const PRIVATE_DISALLOW_PATHS = ['/api/', '/friends', '/history', '/game/'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'Googlebot',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'Bingbot',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'OAI-SearchBot',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'ChatGPT-User',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'PerplexityBot',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'Google-Extended',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'ClaudeBot',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
