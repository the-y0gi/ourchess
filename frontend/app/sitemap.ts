import type { MetadataRoute } from 'next';
import {
  LEGAL_LAST_MODIFIED,
  PLAY_MODE_GUIDES,
  SEO_LAST_MODIFIED,
  SITE_URL,
} from '@/lib/seo/siteConfig';
import { OPENING_CATALOG, PUZZLE_CATALOG } from '@/lib/seo/contentCatalog';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/play`,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/puzzles`,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/openings`,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/analyze`,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/watch`,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'hourly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: SEO_LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
  ];

  const playModeRoutes: MetadataRoute.Sitemap = PLAY_MODE_GUIDES.map((guide) => ({
    url: `${SITE_URL}/play/${guide.slug}`,
    lastModified: SEO_LAST_MODIFIED,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  const puzzleRoutes: MetadataRoute.Sitemap = PUZZLE_CATALOG.map((entry) => ({
    url: `${SITE_URL}/puzzles/${entry.slug}`,
    lastModified: SEO_LAST_MODIFIED,
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  const openingRoutes: MetadataRoute.Sitemap = OPENING_CATALOG.map((entry) => ({
    url: `${SITE_URL}/openings/${entry.slug}`,
    lastModified: SEO_LAST_MODIFIED,
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...staticRoutes, ...playModeRoutes, ...puzzleRoutes, ...openingRoutes];
}
