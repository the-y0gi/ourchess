import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { SeoHeaderNav } from '@/components/seo/SeoHeaderNav';
import { Footer } from '@/components/landing/Footer';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function SeoPageShell({
  breadcrumbs,
  children,
}: {
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col selection:bg-[#d4ff00] selection:text-zinc-950 font-sans relative overflow-x-clip">
      <SeoHeaderNav />

      <div className="relative flex-1 bg-chess-grid">
        {/* Subtle Ambient Acid-Lime Glow matching Homepage Hero */}
        <div className="absolute -top-20 left-1/4 w-[520px] h-[280px] bg-[#d4ff00]/10 blur-[130px] rounded-full pointer-events-none" />

        <main className="relative z-10 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 pb-10 sm:pt-7 sm:pb-14">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="mb-4 sm:mb-6 flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] overflow-x-auto no-scrollbar whitespace-nowrap py-0.5"
            >
              <Link
                href="/"
                className="inline-flex items-center gap-1 hover:text-[var(--text)] transition-colors shrink-0"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </Link>
              {breadcrumbs.map((crumb) => (
                <span key={crumb.label} className="inline-flex items-center gap-1.5 min-w-0">
                  <ChevronRight className="w-3.5 h-3.5 opacity-55 shrink-0" />
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="hover:text-[var(--text)] transition-colors shrink-0"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-[var(--text)] font-bold truncate max-w-[200px] sm:max-w-none">
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          )}

          {children}
        </main>
      </div>

      <Footer />
    </div>
  );
}
