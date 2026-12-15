import { findBestMove, type EngineLevel, type SearchResult } from './search';

export interface EngineWorkerRequest {
  requestId: number;
  fen: string;
  level: EngineLevel;
  mode: 'play' | 'hint';
  historyMoves?: string[];
}

export interface EngineWorkerResponse {
  requestId: number;
  mode: 'play' | 'hint';
  result: SearchResult;
}

self.addEventListener('message', (event: MessageEvent<EngineWorkerRequest>) => {
  const { requestId, fen, level, mode, historyMoves } = event.data;
  const result = findBestMove(fen, {
    level: mode === 'hint' ? 'club' : level,
    maxDepth: mode === 'hint' ? 3 : undefined,
    historyMoves
  });
  const payload: EngineWorkerResponse = { requestId, mode, result };
  self.postMessage(payload);
});
