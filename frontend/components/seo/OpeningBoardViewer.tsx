'use client';

import { useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  RotateCcw,
} from 'lucide-react';
import { ChessBoardContainer } from '@/components/board/ChessBoardContainer';
import { STARTING_FEN } from '@/lib/chess/moveTimeline';

interface OpeningBoardViewerProps {
  steps: { san: string; fen: string }[];
  openingName: string;
}

const NOOP_DROP = () => false;
const NOOP_CLICK = () => {};
const EMPTY_MOVES: string[] = [];

export function OpeningBoardViewer({ steps, openingName }: OpeningBoardViewerProps) {
  const [stepIdx, setStepIdx] = useState<number>(steps.length);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');

  const currentFen = stepIdx > 0 && steps[stepIdx - 1] ? steps[stepIdx - 1].fen : STARTING_FEN;
  const activeSan = stepIdx > 0 && steps[stepIdx - 1] ? steps[stepIdx - 1].san : 'Start';

  return (
    <div
      className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4"
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lime-text)] block">
            Interactive Opening Line
          </span>
          <p className="text-xs sm:text-sm font-black text-[var(--text)] truncate">
            {openingName} · {stepIdx}/{steps.length} ({activeSan})
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOrientation((prev) => (prev === 'w' ? 'b' : 'w'))}
          title="Flip board"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-bold text-[var(--text)] cursor-pointer shrink-0"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-[var(--lime-text)]" />
          <span>Flip</span>
        </button>
      </div>

      <div className="w-full max-w-[440px] mx-auto">
        <ChessBoardContainer
          fen={currentFen}
          boardOrientationOverride={orientation}
          isGameActive={false}
          enable3DCapture={false}
          possibleMoves={EMPTY_MOVES}
          selectedSquare={null}
          onPieceDrop={NOOP_DROP}
          onSquareClick={NOOP_CLICK}
        />
      </div>

      {/* Scrollable Compact Move Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        <button
          type="button"
          onClick={() => setStepIdx(0)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors shrink-0 ${
            stepIdx === 0
              ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950'
              : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Start
        </button>
        {steps.map((step, idx) => {
          const active = stepIdx === idx + 1;
          const moveLabel =
            idx % 2 === 0
              ? `${Math.floor(idx / 2) + 1}. ${step.san}`
              : `${Math.floor(idx / 2) + 1}... ${step.san}`;
          return (
            <button
              key={`${idx}-${step.san}`}
              type="button"
              onClick={() => setStepIdx(idx + 1)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors shrink-0 ${
                active
                  ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950'
                  : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text)] hover:border-[#d4ff00]/60'
              }`}
            >
              {moveLabel}
            </button>
          );
        })}
      </div>

      {/* Touch-Friendly Mobile Stepper Controls */}
      <div className="grid grid-cols-4 gap-2 pt-1">
        <button
          type="button"
          onClick={() => setStepIdx(0)}
          disabled={stepIdx === 0}
          className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold text-[var(--text)] disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="max-sm:hidden">Start</span>
        </button>
        <button
          type="button"
          onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
          disabled={stepIdx === 0}
          className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold text-[var(--text)] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          onClick={() => setStepIdx((s) => Math.min(steps.length, s + 1))}
          disabled={stepIdx >= steps.length}
          className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 text-xs font-black disabled:opacity-40 cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setStepIdx(steps.length)}
          disabled={stepIdx >= steps.length}
          className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold text-[var(--text)] disabled:opacity-40 cursor-pointer"
        >
          <span className="max-sm:hidden">End</span>
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
