'use client';

import { CLASSIFICATION_META, type AnalyzedMove } from '@/lib/analysis/types';

interface EvalChartProps {
  moves: AnalyzedMove[];
  activePly: number;
  onSelectPly: (ply: number) => void;
}

export function EvalChart({ moves, activePly, onSelectPly }: EvalChartProps) {
  if (moves.length === 0) return null;

  const width = 340;
  const height = 96;
  const total = moves.length;

  const points = moves.map((m, idx) => {
    const x = total === 1 ? width / 2 : (idx / (total - 1)) * width;
    const y = height - (Math.max(2, Math.min(98, m.winPctAfter)) / 100) * height;
    return { x, y, move: m };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L 0 ${height} Z`;

  const highlighted =
    activePly >= 0 && activePly < points.length ? points[activePly] : null;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        <span>Advantage Timeline</span>
        <span className="font-mono text-[var(--lime-text)]">Click to Jump</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 rounded-xl bg-zinc-900 overflow-hidden border border-[var(--border)] cursor-pointer"
        role="img"
        aria-label="Game evaluation timeline chart"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (!rect.width) return;
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const targetIdx = Math.round(ratio * (moves.length - 1));
          onSelectPly(targetIdx);
        }}
      >
        {/* White advantage fill under curve */}
        <path d={areaPath} fill="rgba(244, 244, 245, 0.88)" />

        {/* Equal 50% balance line */}
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="rgba(161, 161, 170, 0.45)"
          strokeDasharray="3 3"
          strokeWidth={1}
        />

        {/* Smooth evaluation stroke */}
        <path d={linePath} fill="none" stroke="#d4ff00" strokeWidth={1.75} />

        {/* Critical mistakes / blunders / brilliants pins */}
        {points.map((pt) => {
          const cls = pt.move.classification;
          if (
            cls !== 'blunder' &&
            cls !== 'mistake' &&
            cls !== 'miss' &&
            cls !== 'brilliant' &&
            cls !== 'great'
          ) {
            return null;
          }
          const color = CLASSIFICATION_META[cls].color;
          return (
            <circle
              key={pt.move.ply}
              cx={pt.x}
              cy={pt.y}
              r={cls === 'blunder' || cls === 'brilliant' ? 3.4 : 2.6}
              fill={color}
              stroke="#09090b"
              strokeWidth={1}
            />
          );
        })}

        {/* Active move crosshair */}
        {highlighted && (
          <>
            <line
              x1={highlighted.x}
              y1={0}
              x2={highlighted.x}
              y2={height}
              stroke="#d4ff00"
              strokeWidth={1.5}
              strokeOpacity={0.85}
            />
            <circle
              cx={highlighted.x}
              cy={highlighted.y}
              r={4.2}
              fill="#d4ff00"
              stroke="#09090b"
              strokeWidth={1.5}
            />
          </>
        )}
      </svg>
    </div>
  );
}
