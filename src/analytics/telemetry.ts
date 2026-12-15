import { Chess, type Square } from 'chess.js';
import { analyzeBoardGraph, type BoardGraphAnalysis } from './boardGraph';
import { evaluateDetailed, winProbabilityWhite, type EvalBreakdown } from '../engine/eval';

export interface PlyTelemetry {
  ply: number;
  san: string;
  from: Square | null;
  to: Square | null;
  fen: string;
  evalCp: number;
  winProbWhite: number;
  materialDiff: number;
  mobilityDiff: number;
  centerControlDiff: number;
  hangingCount: number;
  swing: number; // abs delta in winProbWhite from previous ply
  breakdown: EvalBreakdown;
  graph: BoardGraphAnalysis;
}

const MAT_VALS: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function computeMaterialDiff(chess: Chess): number {
  let diff = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const v = MAT_VALS[cell.type] ?? 0;
      diff += cell.color === 'w' ? v : -v;
    }
  }
  return diff;
}

export function computePositionSnapshot(
  chess: Chess,
  ply: number,
  san: string,
  from: Square | null,
  to: Square | null,
  prevWinProb: number
): PlyTelemetry {
  const breakdown = evaluateDetailed(chess);
  const graph = analyzeBoardGraph(chess);
  const winProbWhite = winProbabilityWhite(breakdown.totalCp);

  return {
    ply,
    san,
    from,
    to,
    fen: chess.fen(),
    evalCp: breakdown.totalCp,
    winProbWhite,
    materialDiff: computeMaterialDiff(chess),
    mobilityDiff: graph.mobility.white - graph.mobility.black,
    centerControlDiff: graph.zones.center4.delta,
    hangingCount: graph.hangingPieces.length,
    swing: ply === 0 ? 0 : Math.abs(winProbWhite - prevWinProb),
    breakdown,
    graph
  };
}

export function computeGameTelemetry(pgnOrMoves: string | string[]): {
  series: PlyTelemetry[];
  biggestTurningPoint: PlyTelemetry | null;
} {
  const replay = new Chess();
  let moves: Array<{ san: string; from: Square; to: Square }> = [];

  if (Array.isArray(pgnOrMoves)) {
    for (const san of pgnOrMoves) {
      const m = replay.move(san);
      moves.push({ san: m.san, from: m.from, to: m.to });
    }
    replay.reset();
  } else {
    replay.loadPgn(pgnOrMoves);
    moves = replay.history({ verbose: true }).map((m) => ({
      san: m.san,
      from: m.from,
      to: m.to
    }));
    replay.reset();
  }

  const series: PlyTelemetry[] = [];
  const startSnap = computePositionSnapshot(replay, 0, 'Start', null, null, 50);
  series.push(startSnap);

  let prevWin = startSnap.winProbWhite;
  for (let i = 0; i < moves.length; i++) {
    const mv = moves[i];
    replay.move(mv.san);
    const snap = computePositionSnapshot(replay, i + 1, mv.san, mv.from, mv.to, prevWin);
    series.push(snap);
    prevWin = snap.winProbWhite;
  }

  let biggestTurningPoint: PlyTelemetry | null = null;
  for (const pt of series) {
    if (pt.ply === 0) continue;
    if (!biggestTurningPoint || pt.swing > biggestTurningPoint.swing) {
      biggestTurningPoint = pt;
    }
  }

  return { series, biggestTurningPoint };
}
