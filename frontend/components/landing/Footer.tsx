'use client';

import { Swords } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--surface)]/50 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#d4ff00] border border-[var(--lime-btn-border)] flex items-center justify-center text-zinc-950">
            <Swords className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-black text-xl tracking-tight">
              Our Chess
              <span
                className="inline-block w-2 h-2 rounded-full bg-[#d4ff00] ml-0.5"
                style={{ border: '1px solid var(--dot-accent-border)' }}
              />
            </span>
            <p className="text-xs text-[var(--text-muted)]">
              Real-Time Voice Chess • 3D Showdowns • Live Spectators
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {['Next.js', 'Node.js Modular Monolith', 'Socket.io', 'WebRTC', 'Three.js', 'MongoDB'].map((tech) => (
            <span
              key={tech}
              className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]"
            >
              {tech}
            </span>
          ))}
        </div>
      </div>
    </footer>
  );
};
