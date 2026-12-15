import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { MATE_SCORE } from '../src/engine/eval';
import { findBestMove } from '../src/engine/search';

describe('Glass-Box PeSTO Alpha-Beta Engine', () => {
  it('finds an immediate mate in 1 and reports search telemetry', () => {
    const res = findBestMove('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', {
      level: 'tactician',
      maxDepth: 2
    });
    expect(res.bestMove).toBe('Re8#');
    expect(res.evalCp).toBeGreaterThan(MATE_SCORE - 100);
    expect(res.nodes).toBeGreaterThanOrEqual(1);
    expect(res.topMoves.length).toBeGreaterThanOrEqual(1);
  });

  it('finds forced Opera Mate in 2 (Qb8+ Nxb8 Rd8#)', () => {
    const res = findBestMove('4kb1r/3npppp/8/B7/8/1Q6/PP3PPP/3R2K1 w - - 0 1', {
      level: 'tactician',
      maxDepth: 3
    });
    expect(res.bestMove).toBe('Qb8+');
    expect(res.evalCp).toBeGreaterThan(MATE_SCORE - 100);
  });

  it('captures an undefended Black Queen instead of drifting', () => {
    const res = findBestMove('4k3/8/8/4q3/8/8/4R3/4K3 w - - 0 1', {
      level: 'club',
      maxDepth: 2
    });
    expect(res.bestMove).toBe('Rxe5+');
    expect(res.nodes).toBeGreaterThan(10);
    const c = new Chess('4k3/8/8/4q3/8/8/4R3/4K3 w - - 0 1');
    expect(() => c.move(res.bestMove!)).not.toThrow();
  });

  it('produces ordered True Multi-PV top-3 candidate moves with TT telemetry', () => {
    const res = findBestMove(
      'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 4 5',
      { level: 'club', maxDepth: 2, multiPv: 3 }
    );
    expect(res.bestMove).not.toBeNull();
    expect(res.topMoves.length).toBe(3);
    expect(res.topMoves[0].cp).toBeGreaterThanOrEqual(res.topMoves[1].cp);
    expect(res.topMoves[1].cp).toBeGreaterThanOrEqual(res.topMoves[2].cp);
    expect(res.nodes).toBeGreaterThan(20);
  });
});
