'use client';

import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Compass,
  Eye,
  GraduationCap,
  Layers,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  Target,
  TrendingUp,
} from 'lucide-react';
import { formatEvalLabel } from '@/lib/analysis/coachEngine';
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type EngineLine,
  type MatchAnalysisReport,
  type MoveClassification,
} from '@/lib/analysis/types';
import { EvalChart } from './EvalChart';
import { ClassificationIcon } from './ClassificationIcon';

export type AnalysisPanelTab = 'coach' | 'report' | 'practice';

export interface DrillMistakeItem {
  move: AnalyzedMove;
}

interface AnalysisCoachPanelProps {
  report: MatchAnalysisReport;
  activeMove: AnalyzedMove | null;
  activePly: number;
  perspective: 'w' | 'b';
  whiteName: string;
  blackName: string;
  tab: AnalysisPanelTab;
  onTabChange: (tab: AnalysisPanelTab) => void;
  onSelectPly: (ply: number) => void;
  // Interactive Sandbox "What-If"
  isExploring: boolean;
  exploreSanPath: string[];
  exploreEval: {
    lines: EngineLine[];
    evalCp: number;
    mate: number | null;
    depth: number;
    searching: boolean;
  } | null;
  onResetExplore: () => void;
  onPlaySandboxUci?: (uci: string) => void;
  // Drill Mode ("Retry Mistakes")
  drillMistakes: DrillMistakeItem[];
  drillIndex: number;
  drillFeedback: {
    type: 'idle' | 'success' | 'retry' | 'revealed';
    message: string;
  };
  drillShowHint: boolean;
  onStartDrillAt: (index: number) => void;
  onDrillHint: () => void;
  onDrillReveal: () => void;
  onNextDrill: () => void;
  onReanalyzeDeep?: () => void;
  isReanalyzing?: boolean;
}

const KEY_COUNT_BADGES: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export function AnalysisCoachPanel({
  report,
  activeMove,
  activePly,
  perspective,
  whiteName,
  blackName,
  tab,
  onTabChange,
  onSelectPly,
  isExploring,
  exploreSanPath,
  exploreEval,
  onResetExplore,
  onPlaySandboxUci,
  drillMistakes,
  drillIndex,
  drillFeedback,
  drillShowHint,
  onStartDrillAt,
  onDrillHint,
  onDrillReveal,
  onNextDrill,
  onReanalyzeDeep,
  isReanalyzing = false,
}: AnalysisCoachPanelProps) {
  const [reportSide, setReportSide] = useState<'w' | 'b'>(perspective);

  const activeClsMeta = activeMove
    ? CLASSIFICATION_META[activeMove.classification]
    : null;
  const activeImprovements = report.improvements?.[reportSide] || [];
  const currentDrill = drillMistakes[drillIndex] || null;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--surface)]">
      {/* Studio Tabs Header */}
      <div className="grid grid-cols-3 gap-1 p-1.5 border-b border-[var(--border)] bg-[var(--bg)]/50 shrink-0">
        <button
          type="button"
          onClick={() => onTabChange('coach')}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer ${
            tab === 'coach'
              ? 'bg-[#d4ff00] text-zinc-950 border border-black/15 dark:border-[var(--lime-btn-border)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 shrink-0" />
          <span>Coach</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('report')}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer ${
            tab === 'report'
              ? 'bg-[#d4ff00] text-zinc-950 border border-black/15 dark:border-[var(--lime-btn-border)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span>Report</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('practice')}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer ${
            tab === 'practice'
              ? 'bg-[#d4ff00] text-zinc-950 border border-black/15 dark:border-[var(--lime-btn-border)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Target className="w-3.5 h-3.5 shrink-0" />
          <span>Practice ({drillMistakes.length})</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-3.5 space-y-3">
        {tab === 'coach' && (
          <>
            {/* Live What-If Sandbox Bar */}
            {isExploring && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--lime-dim)] p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--lime-text)]">
                    <Compass className="w-3.5 h-3.5" />
                    What-If Variation
                  </span>
                  <button
                    type="button"
                    onClick={onResetExplore}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] text-[10px] font-extrabold text-[var(--text)] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Back to Match
                  </button>
                </div>

                <p className="font-mono text-xs font-bold text-[var(--text)] break-words">
                  {exploreSanPath.join(' ')}
                </p>

                {exploreEval && (
                  <div className="space-y-1.5 pt-1.5 border-t border-[var(--border)]">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[var(--text-muted)]">
                        Stockfish {exploreEval.searching ? 'calculating...' : `depth ${exploreEval.depth}`}
                      </span>
                      <span className="font-mono font-black text-[var(--text)]">
                        {formatEvalLabel(exploreEval.evalCp, exploreEval.mate)}
                      </span>
                    </div>
                    {exploreEval.lines.map((line) => (
                      <div
                        key={line.multipv}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface)]/90 border border-[var(--border)] px-2 py-1 text-[11px]"
                      >
                        <span className="font-mono text-[var(--text)] truncate">
                          {line.pvSan.slice(0, 4).join(' ')}
                        </span>
                        <span className="font-mono font-bold text-[var(--lime-text)] shrink-0">
                          {formatEvalLabel(line.cp ?? 0, line.mate)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Opening Banner */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Opening Detected
                </p>
                <p className="text-xs font-black truncate">
                  {report.ecoCode} · {report.openingName}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--text-muted)]">
                  D{report.depth}
                </span>
                {onReanalyzeDeep && report.depth < 16 && (
                  <button
                    type="button"
                    disabled={isReanalyzing}
                    onClick={onReanalyzeDeep}
                    title="Run deeper Depth-16 Stockfish pass"
                    className="rounded-lg bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/50 hover:bg-[#d4ff00] hover:text-zinc-950 px-2 py-0.5 text-[10px] font-extrabold text-[var(--lime-text)] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Go D16
                  </button>
                )}
              </div>
            </div>

            {!isExploring && activeMove && activeClsMeta ? (
              <>
                {/* Coach Move Verdict Card */}
                <div
                  className={`rounded-2xl border border-[var(--border)] p-3.5 space-y-2.5 shadow-2xs ${activeClsMeta.bgClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        style={{ backgroundColor: activeClsMeta.badgeBg }}
                        className="w-7 h-7 rounded-lg text-white flex items-center justify-center shrink-0 shadow-xs"
                      >
                        <ClassificationIcon
                          classification={activeMove.classification}
                          className="w-4 h-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-[var(--text)] truncate">
                          {activeMove.moveNumber}
                          {activeMove.color === 'b' ? '...' : '.'} {activeMove.san} ·{' '}
                          <span className={activeClsMeta.textClass}>{activeClsMeta.label}</span>
                        </p>
                        <p className="text-[11px] font-bold text-[var(--text-muted)]">
                          {activeMove.coachTitle}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-black text-[var(--text)]">
                        {formatEvalLabel(activeMove.evalAfterCp, activeMove.mateAfter)}
                      </p>
                      <p className="text-[10px] font-bold text-[var(--text-muted)]">
                        {activeMove.accuracyScore}% acc
                      </p>
                    </div>
                  </div>

                  <p className="text-xs font-medium leading-relaxed text-[var(--text)]">
                    {activeMove.coachExplanation}
                  </p>

                  {activeMove.bestMoveSan &&
                    activeMove.bestMoveSan !== activeMove.san &&
                    onPlaySandboxUci && (
                      <button
                        type="button"
                        onClick={() => onPlaySandboxUci(activeMove.bestMoveUci)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-extrabold text-[var(--lime-text)] transition-colors cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>Try Best Move ({activeMove.bestMoveSan}) on Board</span>
                      </button>
                    )}
                </div>

                {/* Stockfish Top 3 Lines (MultiPV) */}
                {activeMove.topLines.length > 0 && (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                      <span>Engine Top Lines (Before {activeMove.san})</span>
                      <span>Stockfish 19</span>
                    </div>
                    <div className="space-y-1.5">
                      {activeMove.topLines.map((line) => (
                        <button
                          key={line.multipv}
                          type="button"
                          onClick={() => onPlaySandboxUci?.(line.firstMoveUci)}
                          className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--lime-btn-border)] px-2.5 py-1.5 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] font-black text-[var(--text-muted)] shrink-0">
                              #{line.multipv}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-[var(--text)] truncate">
                              {line.pvSan.slice(0, 5).join(' ')}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-black text-[var(--lime-text)] shrink-0">
                            {formatEvalLabel(line.cp ?? 0, line.mate)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] font-medium text-[var(--text-muted)] text-center pt-1">
                  Tip: Drag any piece directly on the board to test &ldquo;What-If&rdquo; variations live.
                </p>
              </>
            ) : (
              !isExploring && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-center space-y-2">
                  <BarChart3 className="w-5 h-5 text-[var(--lime-text)] mx-auto" />
                  <p className="text-xs font-extrabold">Opening Position Ready</p>
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Step forward through moves, inspect the Report tab, or test alternatives right on the board.
                  </p>
                </div>
              )
            )}
          </>
        )}

        {tab === 'report' && (
          <>
            {/* Accuracy + Game Rating Summary */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  White · {whiteName}
                </p>
                <p className="text-2xl font-black text-[var(--text)] leading-none">
                  {report.white.overall}%
                </p>
                <p className="text-[10px] font-bold text-[var(--lime-text)]">
                  Est. Perf: {report.white.estimatedElo} ELO
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  Black · {blackName}
                </p>
                <p className="text-2xl font-black text-[var(--text)] leading-none">
                  {report.black.overall}%
                </p>
                <p className="text-[10px] font-bold text-[var(--lime-text)]">
                  Est. Perf: {report.black.estimatedElo} ELO
                </p>
              </div>
            </div>

            {/* Phase Accuracy Breakdown */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                <Layers className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                <span>Phase Breakdown (White / Black)</span>
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(['opening', 'middlegame', 'endgame'] as const).map((phase) => (
                  <div
                    key={phase}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-2"
                  >
                    <p className="text-[9px] font-extrabold uppercase text-[var(--text-muted)]">
                      {phase}
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-black text-[var(--text)]">
                      {report.white[phase] !== null ? `${report.white[phase]}%` : '—'}
                    </p>
                    <p className="font-mono text-[10px] font-bold text-[var(--text-muted)]">
                      {report.black[phase] !== null ? `${report.black[phase]}%` : '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Eval Advantage Graph */}
            <EvalChart
              moves={report.moves}
              activePly={activePly}
              onSelectPly={(ply) => {
                onSelectPly(ply);
                onTabChange('coach');
              }}
            />

            {/* Move Classification Table */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                  <span>Move Quality Breakdown</span>
                </span>
                <div className="flex items-center gap-3 pr-2.5 text-[9.5px]">
                  <span className="min-w-[24px] text-center">W</span>
                  <span className="min-w-[24px] text-center">B</span>
                </div>
              </div>
              <div className="space-y-1">
                {KEY_COUNT_BADGES.map((cls) => {
                  const meta = CLASSIFICATION_META[cls];
                  const wCount = report.white.counts[cls] || 0;
                  const bCount = report.black.counts[cls] || 0;
                  if (wCount === 0 && bCount === 0 && (cls === 'brilliant' || cls === 'great')) {
                    return null;
                  }
                  return (
                    <div
                      key={cls}
                      className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2.5 py-1 text-xs"
                    >
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <span
                          style={{ backgroundColor: meta.badgeBg }}
                          className="w-4.5 h-4.5 rounded-md text-white flex items-center justify-center shrink-0"
                        >
                          <ClassificationIcon classification={cls} className="w-2.5 h-2.5" />
                        </span>
                        <span>{meta.label}</span>
                      </span>
                      <span className="font-mono font-black min-w-[24px] text-center">
                        {wCount}
                      </span>
                      <span className="font-mono font-bold text-[var(--text-muted)] min-w-[24px] text-center">
                        {bCount}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Personalized Improvement Coach Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--lime-text)]">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Improvement Roadmap
                </span>
                <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setReportSide('w')}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                      reportSide === 'w'
                        ? 'bg-[#d4ff00] text-zinc-950'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    White
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportSide('b')}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                      reportSide === 'b'
                        ? 'bg-[#d4ff00] text-zinc-950'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Black
                  </button>
                </div>
              </div>

              {activeImprovements.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs font-medium text-[var(--text-muted)]">
                  Clean game! Few tactical flaws to highlight for this side.
                </div>
              ) : (
                activeImprovements.map((item, idx) => (
                  <div
                    key={`${item.area}-${idx}`}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 space-y-1.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {item.severity === 'positive' ? (
                          <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <ShieldAlert
                            className={`w-4 h-4 shrink-0 ${
                              item.severity === 'high'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          />
                        )}
                        <p className="text-xs font-black">{item.title}</p>
                      </div>
                    </div>
                    <p className="text-[11px] font-medium leading-relaxed text-[var(--text-muted)]">
                      {item.detail}
                    </p>
                    {typeof item.targetPly === 'number' && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPly(item.targetPly!);
                          onTabChange('coach');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] text-[10px] font-extrabold text-[var(--lime-text)] cursor-pointer transition-colors"
                      >
                        <span>Jump to Move {Math.floor(item.targetPly / 2) + 1}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {tab === 'practice' && (
          <>
            {drillMistakes.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-emerald-500/8 dark:bg-emerald-500/12 p-5 text-center space-y-2 shadow-2xs">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <p className="text-sm font-black">Zero Major Mistakes Found!</p>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Your play stayed solid without major misses or blunders to drill in this game.
                </p>
              </div>
            ) : (
              currentDrill && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[var(--lime-text)]">
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        Mistake {drillIndex + 1} of {drillMistakes.length}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${
                          CLASSIFICATION_META[currentDrill.move.classification].bgClass
                        } ${CLASSIFICATION_META[currentDrill.move.classification].borderClass} ${
                          CLASSIFICATION_META[currentDrill.move.classification].textClass
                        }`}
                      >
                        <ClassificationIcon
                          classification={currentDrill.move.classification}
                          className="w-3 h-3 shrink-0"
                        />
                        <span>
                          Played {currentDrill.move.san} ·{' '}
                          {CLASSIFICATION_META[currentDrill.move.classification].label}
                        </span>
                      </span>
                    </div>

                    <p className="text-xs font-extrabold leading-snug text-[var(--text)]">
                      Find the winning/best move on the board (
                      {currentDrill.move.color === 'w' ? 'White' : 'Black'} to play on Move{' '}
                      {currentDrill.move.moveNumber}):
                    </p>

                    {drillFeedback.type !== 'idle' && (
                      <div
                        className={`rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs font-semibold flex items-start gap-2 shadow-2xs ${
                          drillFeedback.type === 'success'
                            ? 'bg-emerald-500/10 dark:bg-emerald-500/12 text-emerald-900 dark:text-emerald-300'
                            : drillFeedback.type === 'revealed'
                            ? 'bg-blue-500/10 dark:bg-blue-500/12 text-blue-950 dark:text-blue-300'
                            : 'bg-amber-500/10 dark:bg-amber-500/12 text-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {drillFeedback.type === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : drillFeedback.type === 'revealed' ? (
                          <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        )}
                        <span className="leading-relaxed">{drillFeedback.message}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {drillFeedback.type !== 'success' && drillFeedback.type !== 'revealed' ? (
                        <>
                          <button
                            type="button"
                            onClick={onDrillHint}
                            disabled={drillShowHint}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] text-[11px] font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Lightbulb className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                            <span>{drillShowHint ? 'Hint Highlighted' : 'Hint'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={onDrillReveal}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 opacity-80" />
                            <span>Show Best Move</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={onNextDrill}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-black/15 dark:border-[var(--lime-btn-border)] text-xs font-black shadow-xs transition-colors cursor-pointer"
                        >
                          <span>
                            {drillIndex + 1 < drillMistakes.length
                              ? 'Next Mistake'
                              : 'Restart Drill'}
                          </span>
                          {drillIndex + 1 < drillMistakes.length ? (
                            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Jump Chips for All Mistakes */}
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2 shadow-2xs">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                      All Critical Moments
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {drillMistakes.map((item, idx) => (
                        <button
                          key={item.move.ply}
                          type="button"
                          onClick={() => onStartDrillAt(idx)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                            idx === drillIndex
                              ? 'bg-[#d4ff00] text-zinc-950 border-black/15 dark:border-[var(--lime-btn-border)] shadow-2xs'
                              : 'bg-[var(--bg)] text-[var(--text)] border-[var(--border)] hover:border-[var(--lime-btn-border)]'
                          }`}
                        >
                          <ClassificationIcon
                            classification={item.move.classification}
                            className={`w-3 h-3 shrink-0 ${
                              idx === drillIndex
                                ? 'text-zinc-950'
                                : CLASSIFICATION_META[item.move.classification].textClass
                            }`}
                          />
                          <span>
                            {item.move.moveNumber}.{item.move.color === 'b' ? '..' : ''}
                            {item.move.san}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
