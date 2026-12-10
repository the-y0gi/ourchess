import { parentPort } from 'node:worker_threads';
import { analyzePosition } from './botEngine.js';

if (parentPort) {
  parentPort.on('message', (payload) => {
    const { id, fen, options } = payload || {};
    try {
      const result = analyzePosition(fen, options);
      parentPort.postMessage({ id, result });
    } catch (error) {
      parentPort.postMessage({
        id,
        error: error?.message || 'Bot engine worker failed',
      });
    }
  });
}
