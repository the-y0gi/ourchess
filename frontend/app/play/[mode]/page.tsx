import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CheckCircle2, Swords, Zap } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  PLAY_MODE_GUIDES,
  SITE_URL,
} from '@/lib/seo/siteConfig';

export function generateStaticParams() {
  return PLAY_MODE_GUIDES.map((guide) => ({ mode: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mode: string }>;
}): Promise<Metadata> {
  const { mode } = await params;
  const guide = PLAY_MODE_GUIDES.find((g) => g.slug === mode);
  if (!guide) {
    return { title: 'Chess Mode Not Found' };
  }

  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    alternates: {
      canonical: `${SITE_URL}/play/${guide.slug}`,
    },
    openGraph: {
      title: `${guide.metaTitle} | Our Chess`,
      description: guide.metaDescription,
      url: `${SITE_URL}/play/${guide.slug}`,
      images: ['/opengraph-image'],
    },
  };
}

export default async function PlayModeDetailPage({
  params,
}: {
  params: Promise<{ mode: string }>;
}) {
  const { mode } = await params;
  const guide = PLAY_MODE_GUIDES.find((g) => g.slug === mode);
  if (!guide) notFound();

  const otherModes = PLAY_MODE_GUIDES.filter((g) => g.slug !== guide.slug);
  const playHref = `/?mode=${guide.presetKey}&tab=${guide.tab}#play`;

  return (
    <SeoPageShell
      breadcrumbs={[
        { label: 'Play Modes', href: '/play' },
        { label: guide.title },
      ]}
    >
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Play Modes', url: '/play' },
          { name: guide.title, url: `/play/${guide.slug}` },
        ])}
      />
      <JsonLd data={buildFaqSchema(guide.faqs)} />

      <article className="space-y-6 sm:space-y-8">
        <div
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-9"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <span className="inline-block text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] px-3 py-1 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)] mb-3">
            {guide.badge}
          </span>
          <h1 className="text-[1.75rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.08]">
            {guide.headline}
          </h1>
          <p className="mt-3 sm:mt-4 text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-3xl">
            {guide.summary}
          </p>

          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
            <Link
              href={playHref}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-[#d4ff00]/15 w-full sm:w-auto"
            >
              <Zap className="w-4 h-4 stroke-[2.5]" />
              <span>Play {guide.clockLabel} Now</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </Link>
            <Link
              href="/?tab=create#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <Swords className="w-4 h-4 text-[var(--lime-text)]" />
              <span>Create Friend Room</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <section className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)]">
                What&apos;s Included
              </h2>
              <span className="text-[10px] font-mono font-bold text-[var(--lime-text)] uppercase">
                Free Tier
              </span>
            </div>
            <ul className="space-y-3">
              {guide.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--text-muted)]">
                  <CheckCircle2 className="w-4 h-4 text-[var(--lime-text)] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl sm:rounded-3xl border border-[#d4ff00] bg-[#d4ff00] text-zinc-950 p-5 sm:p-6 space-y-4 shadow-xl shadow-[#d4ff00]/10">
            <div className="flex items-center justify-between border-b border-zinc-950/15 pb-3">
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                Winning Tips
              </h2>
              <span className="text-[10px] font-mono font-black uppercase">Pro Habits</span>
            </div>
            <ol className="space-y-3 text-xs sm:text-sm font-semibold text-zinc-900/90">
              {guide.tips.map((tip, i) => (
                <li key={tip} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="font-mono font-black text-zinc-950 shrink-0">0{i + 1}.</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)]">
            {guide.title} FAQ
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {guide.faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
              >
                <h3 className="text-sm font-extrabold text-[var(--text)]">{faq.question}</h3>
                <p className="mt-1.5 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-[var(--text)]">
            Switch Mode
          </h2>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {otherModes.map((other) => (
              <Link
                key={other.slug}
                href={`/play/${other.slug}`}
                className="inline-flex items-center justify-between sm:justify-start gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] hover:border-[#d4ff00]/70 border border-[var(--border)] text-xs font-extrabold text-[var(--text)]"
              >
                <span className="truncate">{other.title}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      </article>
    </SeoPageShell>
  );
}
