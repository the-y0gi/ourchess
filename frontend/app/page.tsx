import type { Metadata } from 'next';
import { HomeClient } from '@/components/landing/HomeClient';
import { SeoKnowledgeHub } from '@/components/landing/SeoKnowledgeHub';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildHomeSchemaGraph, SITE_URL } from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  alternates: {
    canonical: SITE_URL,
  },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={buildHomeSchemaGraph()} />
      <HomeClient seoSection={<SeoKnowledgeHub />} />
    </>
  );
}
