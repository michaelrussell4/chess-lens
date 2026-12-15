import { findBestMove, type EngineLevel, type SearchResult } from './search';

export interface EngineWorkerRequest {
  requestId: number;
  fen: string;
  level: EngineLevel;
}

export interface EngineWorkerResponse {
  requestId: number;
  result: SearchResult;
}

self.addEventListener('message', (event: MessageEvent<EngineWorkerRequest>) => {
  const { requestId, fen, level } = event.data;
  const result = findBestMove(fen, { level });
  const payload: EngineWorkerResponse = { requestId, result };
  self.postMessage(payload);
});
