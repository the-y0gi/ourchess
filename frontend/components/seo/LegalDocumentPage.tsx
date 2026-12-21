import Link from 'next/link';
import {
  ArrowRight,
  Cpu,
  FileText,
  Globe,
  Lock,
  Mic,
  Scale,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbSchema, SITE_NAME, SITE_URL } from '@/lib/seo/siteConfig';

export type LegalIconKey =
  | 'shield'
  | 'shieldCheck'
  | 'mic'
  | 'userCheck'
  | 'cpu'
  | 'scale'
  | 'users'
  | 'globe'
  | 'lock'
  | 'fileText';

const ICON_MAP = {
  shield: Shield,
  shieldCheck: ShieldCheck,
  mic: Mic,
  userCheck: UserCheck,
  cpu: Cpu,
  scale: Scale,
  users: Users,
  globe: Globe,
  lock: Lock,
  fileText: FileText,
} as const;

export interface LegalHighlight {
  icon: LegalIconKey;
  title: string;
  body: string;
  accent?: boolean;
}

export interface LegalBullet {
  label?: string;
  text: string;
}

export interface LegalTable {
  headers: [string, string, string];
  rows: [string, string, string][];
}

export interface LegalSection {
  id: string;
  num: string;
  title: string;
  paragraphs?: string[];
  bullets?: LegalBullet[];
  table?: LegalTable;
  note?: string;
}

export interface LegalDocumentProps {
  badge: string;
  titleStart: string;
  titleHighlight: string;
  summary: string;
  lastUpdated: string;
  canonicalPath: '/privacy' | '/terms';
  breadcrumbLabel: string;
  siblingLink: {
    href: '/privacy' | '/terms';
    label: string;
  };
  highlights: LegalHighlight[];
  sections: LegalSection[];
  closingCard: {
    icon: LegalIconKey;
    title: string;
    body: string;
  };
}

export function LegalDocumentPage({
  badge,
  titleStart,
  titleHighlight,
  summary,
  lastUpdated,
  canonicalPath,
  breadcrumbLabel,
  siblingLink,
  highlights,
  sections,
  closingCard,
}: LegalDocumentProps) {
  const ClosingIcon = ICON_MAP[closingCard.icon];

  return (
    <SeoPageShell breadcrumbs={[{ label: breadcrumbLabel }]}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: breadcrumbLabel, url: canonicalPath },
        ])}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `${breadcrumbLabel} | ${SITE_NAME}`,
          url: `${SITE_URL}${canonicalPath}`,
          description: summary,
          isPartOf: { '@id': `${SITE_URL}/#website` },
          inLanguage: 'en-US',
        }}
      />

      <article className="space-y-6 sm:space-y-8">
        {/* Hero Header */}
        <header
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-9"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="inline-block text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] px-3 py-1 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]">
              {badge}
            </span>
            <span className="text-[11px] sm:text-xs font-mono font-bold text-[var(--text-muted)]">
              Last Updated: {lastUpdated}
            </span>
          </div>

          <h1 className="text-[1.85rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.06]">
            {titleStart}{' '}
            <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
              {titleHighlight}
            </span>
          </h1>

          <p className="mt-3 sm:mt-4 text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-3xl">
            {summary}
          </p>

          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3">
            <Link
              href={siblingLink.href}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
            >
              <span>{siblingLink.label}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <span>About Our Chess</span>
            </Link>
            <Link
              href="/#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <span>Back to Play Arena</span>
            </Link>
          </div>
        </header>

        {/* Key Highlights Grid */}
        <section aria-label="Key highlights" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {highlights.map(({ icon, title, body, accent }, idx) => {
            const Icon = ICON_MAP[icon];
            return (
              <div
                key={title}
                className={`rounded-2xl sm:rounded-[1.75rem] p-5 flex flex-col justify-between gap-4 border ${
                  accent
                    ? 'bg-[#d4ff00] text-zinc-950 border-[#d4ff00] shadow-xl shadow-[#d4ff00]/15'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] shadow-lg'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        accent
                          ? 'bg-zinc-950 text-[#d4ff00]'
                          : 'bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span
                      className={`text-xs font-mono font-black ${
                        accent ? 'text-zinc-950/70' : 'text-[var(--lime-text)]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-black leading-snug">{title}</h2>
                  <p
                    className={`mt-2 text-xs sm:text-[13px] leading-relaxed font-medium ${
                      accent ? 'text-zinc-900/90' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {body}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Quick Table of Contents */}
        <nav
          aria-label="Document sections"
          className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
        >
          <p className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] text-[var(--lime-text)] mb-3">
            Quick Navigation
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors text-xs font-bold text-[var(--text)]"
              >
                <span className="font-mono font-black text-[var(--lime-text)] shrink-0">
                  {section.num}
                </span>
                <span className="truncate">{section.title}</span>
              </a>
            ))}
          </div>
        </nav>

        {/* Detailed Legal Sections */}
        <div className="space-y-4 sm:space-y-5">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 space-y-3.5"
            >
              <div className="flex items-baseline gap-2.5 border-b border-[var(--border)] pb-3">
                <span className="text-xs sm:text-sm font-mono font-black text-[var(--lime-text)] shrink-0">
                  {section.num}.
                </span>
                <h2 className="text-base sm:text-xl font-black tracking-tight text-[var(--text)]">
                  {section.title}
                </h2>
              </div>

              {section.paragraphs?.map((paragraph, idx) => (
                <p
                  key={`${section.id}-p-${idx}`}
                  className="text-xs sm:text-[15px] text-[var(--text-muted)] font-medium leading-relaxed"
                >
                  {paragraph}
                </p>
              ))}

              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-0.5">
                  {section.bullets.map((bullet, idx) => (
                    <li
                      key={`${section.id}-b-${idx}`}
                      className="flex items-start gap-2.5 text-xs sm:text-[14px] text-[var(--text-muted)] leading-relaxed"
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[var(--lime-text)] shrink-0 mt-2"
                      />
                      <span>
                        {bullet.label && (
                          <strong className="text-[var(--text)] font-extrabold">
                            {bullet.label}:{' '}
                          </strong>
                        )}
                        {bullet.text}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {section.table && (
                <div className="pt-1">
                  {/* Mobile Stacked Cards */}
                  <div className="grid grid-cols-1 gap-2.5 md:hidden">
                    {section.table.rows.map((row) => (
                      <div
                        key={row[0]}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2"
                      >
                        <p className="text-xs font-black text-[var(--text)]">{row[0]}</p>
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lime-text)] block">
                            {section.table!.headers[1]}
                          </span>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                            {row[1]}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] block">
                            {section.table!.headers[2]}
                          </span>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                            {row[2]}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/45">
                          <th className="py-3 px-4 font-extrabold text-[var(--text)] w-[24%]">
                            {section.table.headers[0]}
                          </th>
                          <th className="py-3 px-4 font-extrabold text-[var(--lime-text)] w-[38%]">
                            {section.table.headers[1]}
                          </th>
                          <th className="py-3 px-4 font-extrabold text-[var(--text)] w-[38%]">
                            {section.table.headers[2]}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {section.table.rows.map((row) => (
                          <tr key={row[0]}>
                            <td className="py-3 px-4 font-bold text-[var(--text)] align-top">
                              {row[0]}
                            </td>
                            <td className="py-3 px-4 text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed align-top">
                              {row[1]}
                            </td>
                            <td className="py-3 px-4 text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed align-top">
                              {row[2]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {section.note && (
                <div className="rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold text-[var(--text)] leading-relaxed">
                  {section.note}
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Closing Cross-Link Notice */}
        <section className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-9 h-9 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 flex items-center justify-center text-[var(--lime-text)] shrink-0">
              <ClosingIcon className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-black text-[var(--text)]">{closingCard.title}</h2>
              <p className="mt-1 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed max-w-2xl">
                {closingCard.body}
              </p>
            </div>
          </div>

          <Link
            href={siblingLink.href}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] shrink-0 w-full sm:w-auto"
          >
            <span>{siblingLink.label}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)]" />
          </Link>
        </section>
      </article>
    </SeoPageShell>
  );
}
