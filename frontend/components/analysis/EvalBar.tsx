'use client';

import { cpToWhiteWinPercent, formatEvalLabel } from '@/lib/analysis/coachEngine';

interface EvalBarProps {
  evalCp: number;
  mate: number | null;
  orientation?: 'w' | 'b';
  variant?: 'vertical' | 'horizontal';
}

export function EvalBar({
  evalCp,
  mate,
  orientation = 'w',
  variant = 'vertical',
}: EvalBarProps) {
  const whiteWinPct = cpToWhiteWinPercent(evalCp, mate);
  const scoreText = formatEvalLabel(evalCp, mate);
  const whiteAhead = typeof mate === 'number' && mate !== 0 ? mate > 0 : evalCp >= 0;

  if (variant === 'horizontal') {
    const leftWhiteWidth = orientation === 'w' ? whiteWinPct : 100 - whiteWinPct;
    const whiteFirst = orientation === 'w';

    return (
      <div className="flex items-center gap-2 w-full rounded-xl bg-[var(--surface)] border border-[var(--border)] px-2 py-1.5 shadow-xs">
        <span
          className={`font-mono text-[10px] font-black px-2 py-0.5 rounded-md border shrink-0 min-w-[46px] text-center tabular-nums ${
            whiteAhead
              ? 'bg-[#f4f7fb] text-zinc-900 border-zinc-300/90'
              : 'bg-[#465164] text-white border-[#58657b]'
          }`}
        >
          {scoreText}
        </span>
        <div
          className="relative h-2.5 flex-1 rounded-full overflow-hidden border border-[var(--border)] shadow-inner"
          style={{
            background: whiteFirst ? '#465164' : '#f1f5f9',
          }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${leftWhiteWidth}%`,
              background: whiteFirst
                ? 'linear-gradient(90deg, #ffffff 0%, #e2e8f0 100%)'
                : 'linear-gradient(90deg, #3f4a5c 0%, #526075 100%)',
            }}
          />
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-slate-400/60" />
        </div>
      </div>
    );
  }

  // Vertical Studio Eval Meter harmonized with Light & Dark board theme
  const topIsBlack = orientation === 'w';
  const whiteHeightPct = Math.max(4, Math.min(96, whiteWinPct));
  const blackHeightPct = 100 - whiteHeightPct;

  return (
    <div
      title={`Evaluation: ${scoreText}`}
      className="flex flex-col items-center gap-1.5 w-9 sm:w-10 h-full rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-1 shadow-sm select-none shrink-0"
    >
      {/* Crisp Numeric Advantage Chip */}
      <div
        className={`w-full rounded-lg border py-1 px-0.5 text-center font-mono text-[9.5px] font-black tracking-tight tabular-nums leading-none shrink-0 ${
          whiteAhead
            ? 'bg-[#f4f7fb] text-zinc-900 border-zinc-300/90 shadow-2xs'
            : 'bg-[#465164] text-white border-[#58657b] shadow-2xs'
        }`}
      >
        {scoreText}
      </div>

      {/* Dual-Tone Board-Matched Evaluation Meter */}
      <div className="relative flex-1 w-full rounded-xl overflow-hidden border border-[var(--border)] flex flex-col">
        {topIsBlack ? (
          <>
            <div
              className="w-full transition-all duration-300"
              style={{
                height: `${blackHeightPct}%`,
                background: 'linear-gradient(180deg, #3e4859 0%, #4e5a6e 100%)',
              }}
            />
            <div
              className="w-full transition-all duration-300"
              style={{
                height: `${whiteHeightPct}%`,
                background: 'linear-gradient(180deg, #f8fafc 0%, #e4ebf4 100%)',
              }}
            />
          </>
        ) : (
          <>
            <div
              className="w-full transition-all duration-300"
              style={{
                height: `${whiteHeightPct}%`,
                background: 'linear-gradient(180deg, #f8fafc 0%, #e4ebf4 100%)',
              }}
            />
            <div
              className="w-full transition-all duration-300"
              style={{
                height: `${blackHeightPct}%`,
                background: 'linear-gradient(180deg, #3e4859 0%, #4e5a6e 100%)',
              }}
            />
          </>
        )}

        {/* Balanced 0.0 Center Tick */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-slate-400/50" />
      </div>
    </div>
  );
}
