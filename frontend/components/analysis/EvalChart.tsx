'use client';

import { useId, useMemo, useState } from 'react';
import { LineChart, MousePointerClick } from 'lucide-react';
import { formatEvalLabel } from '@/lib/analysis/coachEngine';
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type MoveClassification,
} from '@/lib/analysis/types';
import { ClassificationIcon } from './ClassificationIcon';

interface EvalChartProps {
  moves: AnalyzedMove[];
  activePly: number;
  onSelectPly: (ply: number) => void;
}

const PIN_PRIORITY: Record<MoveClassification, number> = {
  brilliant: 5,
  blunder: 4,
  miss: 3,
  mistake: 2,
  great: 1,
  best: 0,
  excellent: 0,
  good: 0,
  book: 0,
  inaccuracy: 0,
};

function buildSmoothLinePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function EvalChart({ moves, activePly, onSelectPly }: EvalChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const slateGradId = `eval-slate-${uid}`;
  const whiteGradId = `eval-white-${uid}`;

  const width = 360;
  const height = 132;
  const padX = 14;
  const padY = 16;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = useMemo(() => {
    const total = moves.length;
    return moves.map((m, idx) => {
      const x = total <= 1 ? width / 2 : padX + (idx / (total - 1)) * innerW;
      const clampedWin = Math.max(0, Math.min(100, m.winPctAfter));
      const y = padY + ((100 - clampedWin) / 100) * innerH;
      return { x, y, move: m, idx };
    });
  }, [moves, innerW, innerH]);

  const { linePath, areaPath } = useMemo(() => {
    if (points.length === 0) return { linePath: '', areaPath: '' };
    const line = buildSmoothLinePath(points);
    const first = points[0];
    const last = points[points.length - 1];
    const fullLine = `M 0 ${first.y.toFixed(1)} L ${first.x.toFixed(1)} ${first.y.toFixed(1)} ${line.replace(/^M\s+[^\s]+\s+[^\s]+/, '')} L ${width} ${last.y.toFixed(1)}`;
    const area = `${fullLine} L ${width} ${height} L 0 ${height} Z`;
    return { linePath: fullLine, areaPath: area };
  }, [points]);

  // Filter non-overlapping Lucide turning-point markers prioritized by severity
  const markerPoints = useMemo(() => {
    const candidates = points
      .filter((pt) => PIN_PRIORITY[pt.move.classification] > 0)
      .sort(
        (a, b) =>
          PIN_PRIORITY[b.move.classification] - PIN_PRIORITY[a.move.classification]
      );

    const picked: typeof points = [];
    for (const cand of candidates) {
      const tooClose = picked.some((p) => Math.abs(p.x - cand.x) < 20);
      if (!tooClose) {
        picked.push(cand);
      }
      if (picked.length >= 10) break;
    }
    return picked.sort((a, b) => a.idx - b.idx);
  }, [points]);

  if (moves.length === 0) return null;

  const highlightedIdx =
    hoverIdx !== null
      ? hoverIdx
      : activePly >= 0 && activePly < points.length
      ? activePly
      : null;
  const highlighted = highlightedIdx !== null ? points[highlightedIdx] : null;
  const highlightedHasBadge =
    highlightedIdx !== null && markerPoints.some((pt) => pt.idx === highlightedIdx);

  const inspectedMove =
    hoverIdx !== null
      ? moves[hoverIdx] || null
      : activePly >= 0 && activePly < moves.length
      ? moves[activePly] || null
      : moves[moves.length - 1] || null;
  const inspectedMeta = inspectedMove
    ? CLASSIFICATION_META[inspectedMove.classification]
    : null;

  const resolveIdxFromClientX = (clientX: number, rect: DOMRect) => {
    if (!rect.width || moves.length <= 1) return 0;
    const xSvg = ((clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (xSvg - padX) / innerW));
    return Math.round(ratio * (moves.length - 1));
  };

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5 shadow-2xs">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
          <LineChart className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
          <span>Advantage Timeline</span>
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg)] border border-[var(--border)] text-[9.5px] font-bold uppercase tracking-wider text-[var(--lime-text)]">
          <MousePointerClick className="w-3 h-3 shrink-0" />
          <span>Click to Jump</span>
        </span>
      </div>

      {/* Dual-Tone Studio Viewport (Unique SVG IDs prevent Desktop/Mobile gradient collision) */}
      <div className="relative w-full h-32 rounded-xl overflow-hidden border border-[var(--border)] shadow-inner bg-[#404b5e]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="w-full h-full block cursor-pointer"
          role="img"
          aria-label="Game evaluation timeline chart"
          onMouseMove={(e) => {
            const idx = resolveIdxFromClientX(
              e.clientX,
              e.currentTarget.getBoundingClientRect()
            );
            setHoverIdx(idx);
          }}
          onMouseLeave={() => setHoverIdx(null)}
          onClick={(e) => {
            const idx = resolveIdxFromClientX(
              e.clientX,
              e.currentTarget.getBoundingClientRect()
            );
            onSelectPly(idx);
          }}
        >
          <defs>
            <linearGradient id={slateGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#384254" />
              <stop offset="100%" stopColor="#4c586e" />
            </linearGradient>
            <linearGradient id={whiteGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e8eef6" />
            </linearGradient>
          </defs>

          {/* Cool slate territory (Black advantage) */}
          <rect x={0} y={0} width={width} height={height} fill={`url(#${slateGradId})`} />

          {/* Crisp porcelain territory (White advantage) */}
          <path d={areaPath} fill={`url(#${whiteGradId})`} />

          {/* Subtle quarter grid guidelines */}
          <line
            x1={0}
            y1={padY + innerH * 0.25}
            x2={width}
            y2={padY + innerH * 0.25}
            stroke="rgba(148, 163, 184, 0.22)"
            strokeWidth={1}
          />
          <line
            x1={0}
            y1={padY + innerH * 0.75}
            x2={width}
            y2={padY + innerH * 0.75}
            stroke="rgba(148, 163, 184, 0.24)"
            strokeWidth={1}
          />

          {/* Equal 0.0 midline */}
          <line
            x1={0}
            y1={padY + innerH / 2}
            x2={width}
            y2={padY + innerH / 2}
            stroke="rgba(100, 116, 139, 0.45)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          {/* Evaluation contour edge line separating Black & White territories */}
          <path
            d={linePath}
            fill="none"
            stroke="#84b800"
            strokeWidth={1.85}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Active / hovered scrub crosshair */}
          {highlighted && (
            <>
              <line
                x1={highlighted.x}
                y1={0}
                x2={highlighted.x}
                y2={height}
                stroke="rgba(163, 230, 53, 0.85)"
                strokeWidth={1.25}
                strokeDasharray="2 2"
              />
              {!highlightedHasBadge && (
                <circle
                  cx={highlighted.x}
                  cy={highlighted.y}
                  r={4}
                  fill="#d4ff00"
                  stroke="#1e293b"
                  strokeWidth={1.6}
                />
              )}
            </>
          )}
        </svg>

        {/* Advantage Territory Micro-Labels */}
        <span className="pointer-events-none absolute left-2 top-1.5 text-[8.5px] font-black uppercase tracking-wider text-slate-200/80 drop-shadow-2xs">
          Black +
        </span>
        <span className="pointer-events-none absolute left-2 bottom-1.5 text-[8.5px] font-black uppercase tracking-wider text-slate-600/85">
          White +
        </span>

        {/* Crisp Non-Overlapping Lucide Turning-Point Pin Badges */}
        {markerPoints.map((pt) => {
          const meta = CLASSIFICATION_META[pt.move.classification];
          const isCurrent = highlightedIdx === pt.idx;
          return (
            <button
              key={pt.move.ply}
              type="button"
              title={`${pt.move.moveNumber}${pt.move.color === 'b' ? '...' : '.'} ${pt.move.san} · ${meta.label}`}
              onMouseEnter={() => setHoverIdx(pt.idx)}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPly(pt.idx);
              }}
              style={{
                left: `${(pt.x / width) * 100}%`,
                top: `${(pt.y / height) * 100}%`,
                backgroundColor: meta.badgeBg,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-[17px] h-[17px] rounded-full border-[1.5px] border-white text-white flex items-center justify-center shadow-sm transition-transform cursor-pointer ${
                isCurrent ? 'scale-125 ring-2 ring-[#d4ff00] z-10' : 'hover:scale-110 z-[5]'
              }`}
            >
              <ClassificationIcon
                classification={pt.move.classification}
                className="w-2.5 h-2.5"
                strokeWidth={2.75}
              />
            </button>
          );
        })}
      </div>

      {/* Legend & Inspected Move Summary Strip */}
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-2.5 font-bold text-[var(--text-muted)] shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#f8fafc] border border-zinc-400/75 inline-block" />
            <span>White</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#465164] border border-slate-500 inline-block" />
            <span>Black</span>
          </span>
        </div>

        {inspectedMove && inspectedMeta && (
          <div className="inline-flex items-center gap-1.5 min-w-0 font-bold">
            <span
              style={{ backgroundColor: inspectedMeta.badgeBg }}
              className="w-4 h-4 rounded-md text-white flex items-center justify-center shrink-0"
            >
              <ClassificationIcon
                classification={inspectedMove.classification}
                className="w-2.5 h-2.5"
              />
            </span>
            <span className="font-mono text-[var(--text)] truncate">
              {inspectedMove.moveNumber}
              {inspectedMove.color === 'b' ? '...' : '.'} {inspectedMove.san}
            </span>
            <span className="font-mono font-black px-1.5 py-0.5 rounded-md bg-[var(--bg)] border border-[var(--border)] text-[var(--lime-text)] shrink-0">
              {formatEvalLabel(inspectedMove.evalAfterCp, inspectedMove.mateAfter)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
