import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  Eye,
  Mic,
  Minus,
  Puzzle,
  Swords,
  Zap,
} from 'lucide-react';
import {
  COMPARISON_ROWS,
  HOME_FAQS,
  PLAY_MODE_GUIDES,
} from '@/lib/seo/siteConfig';

const RESOURCE_CARDS = [
  {
    href: '/puzzles',
    num: '01',
    title: 'Hard Tactical Puzzles',
    desc: 'Curated Mate-in-2, Mate-in-3, and 4-move sacrifice puzzles right in your browser.',
    badge: 'Tactics',
    Icon: Puzzle,
    accent: false,
  },
  {
    href: '/openings',
    num: '02',
    title: 'Chess Openings Guide',
    desc: 'Step through Sicilian Najdorf, Italian Game, London System, and 40+ classic lines.',
    badge: 'Openings',
    Icon: BookOpen,
    accent: true,
  },
  {
    href: '/analyze',
    num: '03',
    title: 'Stockfish 19 Analyzer',
    desc: 'Paste any game or board position for instant accuracy scores, best moves, and blunder checks.',
    badge: 'Free Engine',
    Icon: BarChart3,
    accent: false,
  },
  {
    href: '/watch',
    num: '04',
    title: 'Watch Live Matches',
    desc: 'Jump into active Bullet, Blitz, and Rapid games as a spectator with live clocks.',
    badge: 'Live',
    Icon: Eye,
    accent: true,
  },
];

export function SeoKnowledgeHub() {
  return (
    <section
      id="guide"
      aria-labelledby="ourchess-guide-heading"
      className="relative w-full border-t border-[var(--border)] overflow-hidden"
    >
      {/* Subtle Ambient Acid-Lime Wash */}
      <div className="absolute top-10 right-1/4 w-[480px] h-[300px] bg-[#d4ff00]/8 blur-[140px] rounded-full pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-24 space-y-14 sm:space-y-20">
        {/* 1. Editorial Answer-First Header + Mode Bento */}
        <div className="space-y-7 sm:space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
            <div className="max-w-3xl">
              <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-2">
                Play Online Chess
              </span>
              <h2
                id="ourchess-guide-heading"
                className="text-[1.75rem] sm:text-5xl font-black tracking-[-0.03em] leading-[1.08] text-[var(--text)]"
              >
                Built for Speed.{' '}
                <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl sm:rounded-2xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)] shadow-sm">
                  Zero Friction.
                </span>
              </h2>
            </div>

            <p className="text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-xl">
              <strong className="text-[var(--text)]">Our Chess</strong> is a free online chess
              arena for instant 1v1 matches and 1-click friend invites—with built-in live voice
              chat, optional 0.16x 3D capture battles, live spectator rooms, and Stockfish 19 game
              reviews.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {PLAY_MODE_GUIDES.map((guide, idx) => (
              <Link
                key={guide.slug}
                href={`/play/${guide.slug}`}
                className="group rounded-2xl sm:rounded-[1.5rem] border border-[var(--border)] bg-[var(--surface)] hover:border-[#d4ff00]/75 p-4 sm:p-5 transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3"
                style={{ boxShadow: 'var(--card-shadow)' }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-black text-[var(--lime-text)]">
                      0{idx + 1} · {guide.badge}
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-[var(--bg)] border border-[var(--border)] group-hover:bg-[#d4ff00] group-hover:text-zinc-950 group-hover:border-[var(--lime-btn-border)] flex items-center justify-center text-[var(--text-muted)] transition-colors shrink-0">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--text)]">
                    {guide.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed line-clamp-2">
                    {guide.summary}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* 2. Platform Comparison: Native Cards on Mobile, Crisp Bento Table on Desktop */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-1.5">
                Why Our Chess
              </span>
              <h2 className="text-[1.5rem] sm:text-4xl font-black tracking-[-0.03em] text-[var(--text)] leading-tight">
                How It Compares
              </h2>
            </div>
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--lime-text)] hover:underline self-start sm:self-auto"
            >
              <span>Full platform breakdown</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile Comparison Cards (Zero Horizontal Scroll) */}
          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.feature}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5"
              >
                <p className="text-xs font-black uppercase tracking-wide text-[var(--text)]">
                  {row.feature}
                </p>
                <div className="rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 px-3 py-2 flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0 mt-0.5 stroke-[2.75]" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lime-text)] block">
                      Our Chess
                    </span>
                    <span className="text-xs font-bold text-[var(--text)]">{row.ourChess}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-3 py-2 flex items-start gap-2">
                  <Minus className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                      Traditional Sites
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{row.traditional}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Comparison Table */}
          <div
            className="hidden md:block overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg)]">
                  <th className="py-4 px-6 font-extrabold text-[var(--text)] w-[34%]">
                    Arena Capability
                  </th>
                  <th className="py-4 px-6 font-black text-[var(--lime-text)] bg-[var(--lime-dim)]/60 w-[33%]">
                    Our Chess
                  </th>
                  <th className="py-4 px-6 font-bold text-[var(--text-muted)] w-[33%]">
                    Traditional Chess Sites
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-[var(--surface-hover)]/45 transition-colors">
                    <td className="py-3.5 px-6 font-bold text-[var(--text)]">{row.feature}</td>
                    <td className="py-3.5 px-6 font-semibold text-[var(--text)] bg-[var(--lime-dim)]/30">
                      <span className="inline-flex items-center gap-2">
                        <Check className="w-4 h-4 text-[var(--lime-text)] shrink-0 stroke-[2.75]" />
                        <span>{row.ourChess}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-[var(--text-muted)]">{row.traditional}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Train & Explore Bento */}
        <div className="space-y-5">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-1.5">
              Train &amp; Explore
            </span>
            <h2 className="text-[1.5rem] sm:text-4xl font-black tracking-[-0.03em] text-[var(--text)] leading-tight">
              Puzzles, Openings, Engine &amp; Live Games
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {RESOURCE_CARDS.map(({ href, num, title, desc, badge, Icon, accent }) => (
              <Link
                key={href}
                href={href}
                className={`group rounded-2xl sm:rounded-[1.75rem] p-5 flex flex-col justify-between gap-5 transition-all hover:-translate-y-1 border ${
                  accent
                    ? 'bg-[#d4ff00] text-zinc-950 border-[#d4ff00] shadow-xl shadow-[#d4ff00]/15'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[#d4ff00]/75 shadow-lg'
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
                      className={`text-[10px] font-extrabold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full border ${
                        accent
                          ? 'border-zinc-950/25 bg-zinc-950/8 text-zinc-950'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {num} · {badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-black tracking-tight leading-snug">{title}</h3>
                  <p
                    className={`mt-1.5 text-xs sm:text-[13px] leading-relaxed font-medium ${
                      accent ? 'text-zinc-900/90' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {desc}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider ${
                    accent ? 'text-zinc-950' : 'text-[var(--lime-text)]'
                  }`}
                >
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* 4. Sleek Numbered FAQ Accordion */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-1.5">
                Quick Answers
              </span>
              <h2 className="text-[1.5rem] sm:text-4xl font-black tracking-[-0.03em] text-[var(--text)] leading-tight">
                Frequently Asked Questions
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {HOME_FAQS.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group rounded-2xl border border-[var(--border)] open:border-[#d4ff00]/65 bg-[var(--surface)] p-4 sm:p-5 transition-colors"
              >
                <summary className="list-none cursor-pointer flex items-start justify-between gap-3 text-sm sm:text-[15px] font-extrabold text-[var(--text)] leading-snug">
                  <span className="flex items-start gap-2.5">
                    <span className="text-xs font-mono font-black text-[var(--lime-text)] mt-0.5 shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{faq.question}</span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-[var(--lime-text)] shrink-0 mt-0.5 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2.5 pl-6 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>

          {/* Mobile-Friendly Action Bar */}
          <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
            <a
              href="#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-[#d4ff00]/15"
            >
              <Zap className="w-4 h-4 stroke-[2.5]" />
              <span>Play Quick Match Now</span>
            </a>
            <Link
              href="/play"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)]"
            >
              <Swords className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span>Explore All Modes</span>
            </Link>
            <Link
              href="/play/voice"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)]"
            >
              <Mic className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span>Live Voice Chess</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
