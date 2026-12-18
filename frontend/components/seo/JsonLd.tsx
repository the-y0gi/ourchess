interface JsonLdProps {
  data: Record<string, unknown>;
}

/**
 * Safely injects Schema.org JSON-LD structured data into server-rendered HTML
 * for Google Rich Results, AI Overviews, and AI search engines.
 */
export function JsonLd({ data }: JsonLdProps) {
  const serialized = JSON.stringify(data).replace(/</g, '\\u003c');
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialized }}
    />
  );
}
