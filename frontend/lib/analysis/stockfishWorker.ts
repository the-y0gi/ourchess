import { Chess } from 'chess.js';
import type { EngineLine } from './types';

const STOCKFISH_WORKER_PATH = '/stockfish/stockfish-19-lite-single.js';

export interface AnalyzeFenOptions {
  depth?: number;
  multiPv?: number;
  moveTimeMs?: number;
  signal?: AbortSignal;
  onUpdate?: (lines: EngineLine[], currentDepth: number) => void;
}

export interface AnalyzeFenResult {
  lines: EngineLine[];
  bestMoveUci: string;
  bestMoveSan: string;
  evalCp: number;
  mate: number | null;
  depth: number;
}

const uciLineToSan = (fen: string, pvUci: string[], limit = 6): string[] => {
  const board = new Chess();
  try {
    board.load(fen);
  } catch {
    return [];
  }
  const sanMoves: string[] = [];
  for (let i = 0; i < pvUci.length && i < limit; i++) {
    const raw = pvUci[i];
    if (!raw || raw.length < 4) break;
    const from = raw.slice(0, 2);
    const to = raw.slice(2, 4);
    const promotion = raw.length > 4 ? raw[4] : undefined;
    try {
      const m = board.move({ from, to, promotion });
      if (!m) break;
      sanMoves.push(m.san);
    } catch {
      break;
    }
  }
  return sanMoves;
};

/**
 * Normalizes Stockfish side-to-move evaluation into signed White-perspective score.
 */
export const scoreToWhiteCp = (
  cp: number | null,
  mate: number | null
): number => {
  if (typeof mate === 'number' && mate !== 0) {
    return mate > 0 ? 10000 - Math.min(90, Math.abs(mate) * 10) : -10000 + Math.min(90, Math.abs(mate) * 10);
  }
  return typeof cp === 'number' && Number.isFinite(cp) ? cp : 0;
};

export class StockfishAnalyzerClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private lineListeners = new Set<(line: string) => void>();
  private busy = Promise.resolve();

  private ensureWorker(): Worker {
    if (typeof window === 'undefined') {
      throw new Error('Stockfish WASM worker requires a browser environment');
    }
    if (!this.worker) {
      const worker = new Worker(STOCKFISH_WORKER_PATH);
      worker.onmessage = (ev: MessageEvent) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        for (const listener of this.lineListeners) {
          listener(text);
        }
      };
      this.worker = worker;
    }
    return this.worker;
  }

  public init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = this.ensureWorker();
        let sawUciOk = false;
        const onLine = (line: string) => {
          if (line.includes('uciok') && !sawUciOk) {
            sawUciOk = true;
            worker.postMessage('setoption name Hash value 32');
            worker.postMessage('setoption name MultiPV value 3');
            worker.postMessage('isready');
          } else if (line.includes('readyok') && sawUciOk) {
            this.lineListeners.delete(onLine);
            resolve();
          }
        };
        this.lineListeners.add(onLine);
        worker.postMessage('uci');
      } catch (err) {
        reject(err);
      }
    });
    return this.readyPromise;
  }

  public newGame(): void {
    if (!this.worker) return;
    this.worker.postMessage('ucinewgame');
    this.worker.postMessage('isready');
  }

  public analyzePosition(
    fen: string,
    {
      depth = 12,
      multiPv = 3,
      moveTimeMs = 950,
      signal,
      onUpdate,
    }: AnalyzeFenOptions = {}
  ): Promise<AnalyzeFenResult> {
    const run = async (): Promise<AnalyzeFenResult> => {
      await this.init();
      const worker = this.ensureWorker();

      if (signal?.aborted) {
        throw new DOMException('Analysis aborted', 'AbortError');
      }

      const sideToMove = fen.split(' ')[1] === 'b' ? 'b' : 'w';
      const pvMap = new Map<number, EngineLine>();
      let highestDepth = 0;

      return new Promise<AnalyzeFenResult>((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
          this.lineListeners.delete(onLine);
          if (signal) signal.removeEventListener('abort', onAbort);
        };

        const finalize = (uciBest: string) => {
          if (settled) return;
          settled = true;
          cleanup();
          const sortedLines = Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv);
          const primary = sortedLines[0];
          const bestMoveUci = primary?.firstMoveUci || (uciBest !== '(none)' ? uciBest : '');
          const bestMoveSan =
            primary?.firstMoveSan ||
            (bestMoveUci ? uciLineToSan(fen, [bestMoveUci], 1)[0] || bestMoveUci : '');
          resolve({
            lines: sortedLines,
            bestMoveUci,
            bestMoveSan,
            evalCp: scoreToWhiteCp(primary?.cp ?? null, primary?.mate ?? null),
            mate: primary?.mate ?? null,
            depth: primary?.depth ?? highestDepth,
          });
        };

        const onAbort = () => {
          if (settled) return;
          settled = true;
          cleanup();
          worker.postMessage('stop');
          reject(new DOMException('Analysis aborted', 'AbortError'));
        };

        if (signal) {
          signal.addEventListener('abort', onAbort, { once: true });
        }

        const onLine = (line: string) => {
          if (line.startsWith('info ')) {
            const depthMatch = /\bdepth (\d+)/.exec(line);
            const pvIdxMatch = /\bmultipv (\d+)/.exec(line);
            const scoreMatch = /\bscore (cp|mate) (-?\d+)/.exec(line);
            const pvMovesMatch = /\bpv ([a-h1-8qrbn\s]+)$/.exec(line);

            if (!scoreMatch || !pvMovesMatch) return;
            const parsedDepth = depthMatch ? Number(depthMatch[1]) : 1;
            if (line.includes('lowerbound') || line.includes('upperbound')) {
              return;
            }
            const multipv = pvIdxMatch ? Number(pvIdxMatch[1]) : 1;
            const rawVal = Number(scoreMatch[2]);
            const signedVal = sideToMove === 'b' ? -rawVal : rawVal;
            const cp = scoreMatch[1] === 'cp' ? signedVal : null;
            const mate = scoreMatch[1] === 'mate' ? signedVal : null;
            const pvUci = pvMovesMatch[1].trim().split(/\s+/).filter(Boolean);
            const pvSan = uciLineToSan(fen, pvUci, 6);
            if (pvUci.length === 0) return;

            highestDepth = Math.max(highestDepth, parsedDepth);
            pvMap.set(multipv, {
              multipv,
              depth: parsedDepth,
              cp,
              mate,
              pvUci: pvUci.slice(0, 6),
              pvSan,
              firstMoveUci: pvUci[0],
              firstMoveSan: pvSan[0] || pvUci[0],
            });

            if (onUpdate) {
              onUpdate(
                Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv),
                highestDepth
              );
            }
          } else if (line.startsWith('bestmove ')) {
            const bestMatch = /^bestmove\s+(\S+)/.exec(line);
            finalize(bestMatch ? bestMatch[1] : '');
          }
        };

        this.lineListeners.add(onLine);
        worker.postMessage(`setoption name MultiPV value ${Math.max(1, Math.min(3, multiPv))}`);
        worker.postMessage(`position fen ${fen}`);
        const clampedDepth = Math.max(6, Math.min(20, depth));
        worker.postMessage(`go depth ${clampedDepth} movetime ${Math.max(200, moveTimeMs)}`);
      });
    };

    const nextTask = this.busy.then(run, run);
    this.busy = nextTask.then(
      () => undefined,
      () => undefined
    );
    return nextTask;
  }

  public stopSearch(): void {
    this.worker?.postMessage('stop');
  }

  public terminate(): void {
    this.lineListeners.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.readyPromise = null;
  }
}
