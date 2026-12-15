import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { MASTER_GAMES } from '../src/data/games';
import { OPENINGS_DATASET, OPENING_TREE, type OpeningTreeChild } from '../src/data/openings';
import { TACTICAL_MOTIFS, TACTICAL_PUZZLES } from '../src/data/tactics';

function walkTree(prefixMoves: string[], children: OpeningTreeChild[]): void {
  for (const child of children) {
    const nextMoves = [...prefixMoves, child.san];
    const chess = new Chess();
    for (const san of nextMoves) {
      chess.move(san);
    }
    expect(child.whiteWinPct + child.drawPct + child.blackWinPct).toBe(100);
    if (child.children) {
      walkTree(nextMoves, child.children);
    }
  }
}

describe('Curated Chess Datasets Integrity', () => {
  it('replays every Master Game PGN cleanly in chess.js', () => {
    expect(MASTER_GAMES.length).toBeGreaterThanOrEqual(5);
    for (const game of MASTER_GAMES) {
      const chess = new Chess();
      expect(() => chess.loadPgn(game.pgn)).not.toThrow();
      const hist = chess.history();
      expect(hist.length).toBeGreaterThan(15);
      expect(game.defaultPly).toBeLessThanOrEqual(hist.length);
    }
  });

  it('validates all ECO opening lines, W/D/L sums, and the branching move tree', () => {
    expect(OPENINGS_DATASET.length).toBeGreaterThanOrEqual(20);
    for (const op of OPENINGS_DATASET) {
      const chess = new Chess();
      for (const san of op.moves) {
        expect(() => chess.move(san)).not.toThrow();
      }
      expect(op.whiteWinPct + op.drawPct + op.blackWinPct).toBe(100);
    }
    walkTree([], OPENING_TREE);
  });

  it('validates every tactical puzzle FEN and solution SAN sequence in chess.js', () => {
    expect(TACTICAL_PUZZLES.length).toBe(18);
    for (const motif of TACTICAL_MOTIFS) {
      const count = TACTICAL_PUZZLES.filter((p) => p.motif === motif).length;
      expect(count).toBe(3);
    }

    for (const puzzle of TACTICAL_PUZZLES) {
      const chess = new Chess(puzzle.fen);
      expect(puzzle.solution.length).toBeGreaterThanOrEqual(1);
      for (const san of puzzle.solution) {
        const mv = chess.move(san);
        expect(mv.san).toBe(san);
      }
      if (puzzle.motif === 'Back-Rank Mate' || puzzle.motif === 'Mate in 2') {
        expect(chess.isCheckmate()).toBe(true);
      }
    }
  });
});
