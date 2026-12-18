'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ArrowUpDown,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Cpu,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { ChessBoardContainer } from '@/components/board/ChessBoardContainer';
import { EvalBar } from '@/components/analysis/EvalBar';
import { ClassificationIcon } from '@/components/analysis/ClassificationIcon';
import { StockfishAnalyzerClient } from '@/lib/analysis/stockfishWorker';
import {
  analyzeFullMatchWithStockfish,
  formatEvalLabel,
} from '@/lib/analysis/coachEngine';
import { detectOpeningForMoves } from '@/lib/analysis/openings';
import {
  CLASSIFICATION_META,
  type EngineLine,
  type MatchAnalysisReport,
} from '@/lib/analysis/types';
import { STARTING_FEN } from '@/lib/chess/moveTimeline';

const QUICK_PRESETS = [
  {
    label: 'Italian Trap',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 Nf6 5. O-O O-O 6. Nc3 d6 7. Bg5 Be6 8. Nd5 Na5 9. Bxf6 gxf6',
  },
  {
    label: 'Opera Mate',
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#',
  },
  {
    label: "Queen's Gambit",
    pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7',
  },
] as const;

interface TimelineStep {
  fen: string;
  san: string;
  from: string;
  to: string;
}

const parsePgnSteps = (pgn: string): TimelineStep[] => {
  const c = new Chess();
  c.loadPgn(pgn);
  const verbose = c.history({ verbose: true });
  const walker = new Chess();
  return verbose.map((m) => {
    walker.move({ from: m.from, to: m.to, promotion: m.promotion });
    return { fen: walker.fen(), san: m.san, from: m.from, to: m.to };
  });
};

export function PublicAnalyzerClient() {
  const [pgnInput, setPgnInput] = useState<string>(QUICK_PRESETS[0].pgn);
  const [baseFen, setBaseFen] = useState(STARTING_FEN);
  const [steps, setSteps] = useState<TimelineStep[]>(() => parsePgnSteps(QUICK_PRESETS[0].pgn));
  const [cursor, setCursor] = useState<number>(steps.length);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  const [evalCp, setEvalCp] = useState<number>(0);
  const [evalMate, setEvalMate] = useState<number | null>(null);
  const [engineDepth, setEngineDepth] = useState<number>(0);
  const [engineLines, setEngineLines] = useState<EngineLine[]>([]);
  const [isAnalyzingPos, setIsAnalyzingPos] = useState(false);

  const [report, setReport] = useState<MatchAnalysisReport | null>(null);
  const [fullProgress, setFullProgress] = useState<{ completed: number; total: number } | null>(null);
  const [isAnalyzingFull, setIsAnalyzingFull] = useState(false);

  const workerClientRef = useRef<StockfishAnalyzerClient | null>(null);
  const posAbortRef = useRef<AbortController | null>(null);
  const fullAbortRef = useRef<AbortController | null>(null);

  const activeFen = useMemo(() => {
    if (cursor > 0 && steps[cursor - 1]) return steps[cursor - 1].fen;
    return baseFen;
  }, [baseFen, cursor, steps]);

  const activeBoard = useMemo(() => {
    const c = new Chess();
    try {
      c.load(activeFen);
    } catch {
      c.load(STARTING_FEN);
    }
    return c;
  }, [activeFen]);

  const possibleMoves = useMemo(() => {
    if (!selectedSquare) return [];
    try {
      return activeBoard
        .moves({ square: selectedSquare, verbose: true })
        .map((m) => m.to);
    } catch {
      return [];
    }
  }, [activeBoard, selectedSquare]);

  const openingMatch = useMemo(() => {
    if (baseFen !== STARTING_FEN || steps.length === 0) return null;
    return detectOpeningForMoves(steps.map((s) => s.san));
  }, [baseFen, steps]);

  useEffect(() => {
    let cancelled = false;
    posAbortRef.current?.abort();
    const controller = new AbortController();
    posAbortRef.current = controller;

    if (!workerClientRef.current) {
      workerClientRef.current = new StockfishAnalyzerClient();
    }

    const timer = setTimeout(async () => {
      if (cancelled) return;
      setIsAnalyzingPos(true);
      try {
        const res = await workerClientRef.current!.analyzePosition(activeFen, {
          depth: 14,
          multiPv: 3,
          moveTimeMs: 900,
          signal: controller.signal,
          onUpdate: (lines, d) => {
            if (cancelled) return;
            setEngineLines(lines);
            setEngineDepth(d);
            const first = lines[0];
            if (first) {
              setEvalMate(first.mate);
              if (typeof first.cp === 'number') setEvalCp(first.cp);
            }
          },
        });
        if (!cancelled) {
          setEngineLines(res.lines);
          setEngineDepth(res.depth);
          setEvalCp(res.evalCp);
          setEvalMate(res.mate);
        }
      } catch {
        // Ignore aborted searches
      } finally {
        if (!cancelled) setIsAnalyzingPos(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeFen]);

  useEffect(() => {
    return () => {
      posAbortRef.current?.abort();
      fullAbortRef.current?.abort();
      workerClientRef.current?.terminate();
      workerClientRef.current = null;
    };
  }, []);

  const loadRawPgnOrFen = (rawInput: string) => {
    setInputError(null);
    setReport(null);
    setSelectedSquare(null);
    const raw = rawInput.trim();
    if (!raw) {
      setBaseFen(STARTING_FEN);
      setSteps([]);
      setCursor(0);
      return;
    }

    if (!raw.includes('1.') && raw.split('/').length === 8) {
      try {
        const c = new Chess(raw);
        setBaseFen(c.fen());
        setSteps([]);
        setCursor(0);
        return;
      } catch {
        // Fall through to PGN parser
      }
    }

    try {
      const parsed = parsePgnSteps(raw);
      if (parsed.length === 0) {
        setInputError('Could not read chess moves from that text. Check the game notation and try again.');
        return;
      }
      setBaseFen(STARTING_FEN);
      setSteps(parsed);
      setCursor(parsed.length);
    } catch {
      setInputError('Invalid game notation or board code. Paste standard chess moves (PGN) or a FEN position.');
    }
  };

  const handleLoadPreset = (pgn: string) => {
    setPgnInput(pgn);
    loadRawPgnOrFen(pgn);
  };

  const handleBoardMove = useCallback(
    (from: Square, to: Square): boolean => {
      const copy = new Chess(activeFen);
      let moved = null;
      try {
        moved = copy.move({ from, to, promotion: 'q' });
      } catch {
        return false;
      }
      if (!moved) return false;

      const truncated = steps.slice(0, cursor);
      const nextSteps: TimelineStep[] = [
        ...truncated,
        { fen: copy.fen(), san: moved.san, from: moved.from, to: moved.to },
      ];
      setSteps(nextSteps);
      setCursor(nextSteps.length);
      setSelectedSquare(null);
      setReport(null);
      return true;
    },
    [activeFen, cursor, steps]
  );

  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (selectedSquare && selectedSquare !== sq) {
        if (handleBoardMove(selectedSquare, sq)) return;
      }
      const piece = activeBoard.get(sq);
      if (piece && piece.color === activeBoard.turn()) {
        setSelectedSquare(sq === selectedSquare ? null : sq);
      } else {
        setSelectedSquare(null);
      }
    },
    [activeBoard, handleBoardMove, selectedSquare]
  );

  const handleRunFullAnalysis = async () => {
    if (baseFen !== STARTING_FEN || steps.length === 0) {
      setInputError('Full-game accuracy coach requires moves starting from the standard initial position.');
      return;
    }
    setInputError(null);
    fullAbortRef.current?.abort();
    const controller = new AbortController();
    fullAbortRef.current = controller;
    setIsAnalyzingFull(true);
    setFullProgress({ completed: 0, total: steps.length });

    try {
      const result = await analyzeFullMatchWithStockfish({
        moves: steps.map((s) => ({ from: s.from, to: s.to, san: s.san })),
        depth: 12,
        signal: controller.signal,
        onProgress: (p) => setFullProgress({ completed: p.completed, total: p.total }),
      });
      setReport(result);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setInputError('Full analysis failed. Please try a shorter PGN.');
      }
    } finally {
      setIsAnalyzingFull(false);
      setFullProgress(null);
    }
  };

  const handleReset = () => {
    setPgnInput('');
    setBaseFen(STARTING_FEN);
    setSteps([]);
    setCursor(0);
    setSelectedSquare(null);
    setReport(null);
    setInputError(null);
  };

  const activeAnalyzedMove = report && cursor > 0 ? report.moves[cursor - 1] : null;
  const bestArrow =
    engineLines[0]?.firstMoveUci?.length >= 4
      ? [
          {
            startSquare: engineLines[0].firstMoveUci.slice(0, 2),
            endSquare: engineLines[0].firstMoveUci.slice(2, 4),
            color: 'rgba(212, 255, 0, 0.72)',
          },
        ]
      : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Left: EvalBar + Interactive Chessboard + Mobile-Friendly Stepper */}
      <div
        className="lg:col-span-6 rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lime-text)] block">
              Stockfish 19 Engine · Depth {engineDepth || '—'}
            </span>
            <p className="text-xs sm:text-sm font-black text-[var(--text)] truncate">
              {openingMatch && openingMatch.plies > 0
                ? `${openingMatch.eco}: ${openingMatch.name}`
                : 'Custom Chess Position'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-bold text-[var(--text)] cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-bold text-[var(--text)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="max-sm:hidden">Reset</span>
            </button>
          </div>
        </div>

        {/* Mobile Horizontal EvalBar right above board */}
        <div className="sm:hidden">
          <EvalBar evalCp={evalCp} mate={evalMate} orientation={orientation} variant="horizontal" />
        </div>

        <div className="flex items-stretch gap-2.5 sm:gap-3 justify-center">
          <div className="hidden sm:flex">
            <EvalBar evalCp={evalCp} mate={evalMate} orientation={orientation} />
          </div>

          <div className="w-full max-w-[440px]">
            <ChessBoardContainer
              fen={activeFen}
              boardOrientationOverride={orientation}
              isCheck={activeBoard.inCheck()}
              turn={activeBoard.turn()}
              lastMove={
                cursor > 0 && steps[cursor - 1]
                  ? { from: steps[cursor - 1].from, to: steps[cursor - 1].to }
                  : null
              }
              isGameActive
              allowInteractiveExplore
              allowExploreColor="both"
              enable3DCapture={false}
              possibleMoves={possibleMoves}
              selectedSquare={selectedSquare}
              onPieceDrop={handleBoardMove}
              onSquareClick={handleSquareClick}
              boardArrows={bestArrow}
              squareBadge={
                activeAnalyzedMove
                  ? {
                      square: activeAnalyzedMove.to,
                      classification: activeAnalyzedMove.classification,
                      bgColor: CLASSIFICATION_META[activeAnalyzedMove.classification].badgeBg,
                      label: CLASSIFICATION_META[activeAnalyzedMove.classification].label,
                    }
                  : null
              }
            />
          </div>
        </div>

        {/* Large Mobile Touch-Friendly Navigation Bar */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setCursor(0)}
            disabled={cursor === 0}
            className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold text-[var(--text)] disabled:opacity-40 cursor-pointer"
          >
            <span>Start</span>
          </button>
          <button
            type="button"
            onClick={() => setCursor((c) => Math.max(0, c - 1))}
            disabled={cursor === 0}
            className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold text-[var(--text)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={() => setCursor((c) => Math.min(steps.length, c + 1))}
            disabled={cursor >= steps.length}
            className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 text-xs font-black disabled:opacity-40 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(steps.length)}
            disabled={cursor >= steps.length}
            className="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-bold text-[var(--text)] disabled:opacity-40 cursor-pointer"
          >
            <span>{cursor}/{steps.length}</span>
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Top Engine Lines + Quick Presets & PGN/FEN Input + Accuracy Report */}
      <div className="lg:col-span-6 space-y-4 sm:space-y-5">
        {/* Top 3 Stockfish Lines first so mobile sees engine evaluation right under the board */}
        <div
          className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-black text-[var(--text)] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[var(--lime-text)]" />
              <span>Top Engine Lines</span>
            </h2>
            <span className="text-xs font-mono font-black px-2.5 py-0.5 rounded-lg bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]">
              {isAnalyzingPos ? 'Thinking...' : formatEvalLabel(evalCp, evalMate)}
            </span>
          </div>

          <div className="space-y-2">
            {engineLines.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Starting Stockfish 19 engine...
              </p>
            ) : (
              engineLines.map((line) => (
                <div
                  key={line.multipv}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs"
                >
                  <span className="font-mono font-black px-2 py-0.5 rounded-md bg-[var(--lime-dim)] text-[var(--lime-text)] shrink-0">
                    {formatEvalLabel(line.cp ?? 0, line.mate)}
                  </span>
                  <span className="font-mono text-[var(--text)] truncate">
                    {line.pvSan.join(' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* PGN/FEN Input & Presets */}
        <div
          className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3.5"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-black text-[var(--text)] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[var(--lime-text)]" />
              <span>Load PGN / FEN or Drag Pieces</span>
            </h2>
          </div>

          {/* 1-Tap Quick Samples for Mobile & Desktop */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleLoadPreset(preset.pgn)}
                className="px-3 py-1.5 rounded-xl bg-[var(--bg)] hover:border-[#d4ff00]/75 border border-[var(--border)] text-[11px] font-bold text-[var(--text)] whitespace-nowrap cursor-pointer shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            rows={3}
            placeholder="Paste PGN (e.g. 1. e4 e5 2. Nf3 Nc6...) or any FEN string"
            className="w-full rounded-2xl bg-[var(--bg)] border border-[var(--border)] focus:border-[#d4ff00] focus:outline-none p-3 font-mono text-xs text-[var(--text)]"
          />

          {inputError && <p className="text-xs font-bold text-rose-500">{inputError}</p>}

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => loadRawPgnOrFen(pgnInput)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--bg)] hover:border-[#d4ff00] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] cursor-pointer w-full sm:w-auto"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span>Load PGN / FEN</span>
            </button>

            <button
              type="button"
              onClick={handleRunFullAnalysis}
              disabled={isAnalyzingFull || steps.length === 0 || baseFen !== STARTING_FEN}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 text-xs font-black uppercase tracking-wider shadow cursor-pointer disabled:opacity-50 w-full sm:w-auto"
            >
              {isAnalyzingFull ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    Analyzing {fullProgress?.completed ?? 0}/{fullProgress?.total ?? steps.length}...
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Full Game Accuracy Review</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Full Match Accuracy Report */}
        {report && (
          <div
            className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-black text-[var(--text)] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[var(--lime-text)]" />
                <span>Match Accuracy Report</span>
              </h2>
              <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
                {report.ecoCode}: {report.openingName}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  White Accuracy
                </p>
                <p className="text-xl sm:text-2xl font-black text-[var(--text)] mt-0.5">
                  {report.white.overall.toFixed(1)}%
                </p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  Est. ~{report.white.estimatedElo}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Black Accuracy
                </p>
                <p className="text-xl sm:text-2xl font-black text-[var(--text)] mt-0.5">
                  {report.black.overall.toFixed(1)}%
                </p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  Est. ~{report.black.estimatedElo}
                </p>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-0.5">
              {report.moves.map((m) => {
                const meta = CLASSIFICATION_META[m.classification];
                const isSelected = cursor === m.ply + 1;
                return (
                  <button
                    key={m.ply}
                    type="button"
                    onClick={() => setCursor(m.ply + 1)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-[#d4ff00] bg-[var(--lime-dim)]'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:border-[#d4ff00]/55'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[var(--text-muted)] w-8 shrink-0">
                        {m.moveNumber}
                        {m.color === 'w' ? '.' : '...'}
                      </span>
                      <span className="font-mono font-black text-[var(--text)]">{m.san}</span>
                      <span className="text-[var(--text-muted)] truncate">{m.coachTitle}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                    >
                      <ClassificationIcon classification={m.classification} className="w-2.5 h-2.5" />
                      <span>{meta.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
