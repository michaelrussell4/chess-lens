import { Chess, type Move, type PieceSymbol } from 'chess.js';
import { evaluateDetailed, evaluateFast, MATE_SCORE, type EvalBreakdown } from './eval';

export type EngineLevel = 'casual' | 'club' | 'tactician' | 'master';

export interface CandidateMove {
  san: string;
  uci: string;
  cp: number; // White POV
}

export interface SearchResult {
  bestMove: string | null; // SAN
  bestUci: string | null;
  evalCp: number; // White POV
  depth: number;
  nodes: number;
  cutoffs: number;
  pruningEfficiencyPct: number;
  elapsedMs: number;
  nps: number;
  topMoves: CandidateMove[];
  breakdown: EvalBreakdown;
  fromBook: boolean;
}

export interface SearchOptions {
  level?: EngineLevel;
  maxDepth?: number;
  timeLimitMs?: number;
  historyMoves?: string[];
  multiPv?: number;
}

type TTFlag = 'EXACT' | 'LOWER' | 'UPPER';

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestSan: string | null;
}

const MAX_TT_SIZE = 40000;

const PIECE_ORDER_VAL: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

// Lightweight curated opening book keyed by normalized FEN placement + turn + castling
const OPENING_BOOK: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq': ['e4', 'd4', 'Nf3', 'c4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq': ['c5', 'e5', 'e6', 'c6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq': ['Nf6', 'd5', 'f5'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': ['Nf3', 'Bc4'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': ['Nf3', 'c3'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': ['Nc6', 'Nf6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq': ['Bb5', 'Bc4', 'd4'],
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq': ['c4', 'Nf3'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq': ['e6', 'c6', 'dxc4'],
  'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq': ['Nc3', 'g3']
};

function bookKey(fen: string): string {
  return fen.split(' ').slice(0, 3).join(' ');
}

function ttKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

function levelParams(level: EngineLevel): { maxDepth: number; timeLimitMs: number; randomness: number } {
  switch (level) {
    case 'casual':
      return { maxDepth: 2, timeLimitMs: 380, randomness: 55 };
    case 'club':
      return { maxDepth: 3, timeLimitMs: 950, randomness: 14 };
    case 'tactician':
      return { maxDepth: 4, timeLimitMs: 1850, randomness: 0 };
    case 'master':
      return { maxDepth: 5, timeLimitMs: 2800, randomness: 0 };
  }
}

function isCheckSan(san: string): boolean {
  return san.includes('+') || san.includes('#');
}

function buildChessWithHistory(fen: string, historyMoves?: string[]): Chess {
  if (historyMoves && historyMoves.length > 0) {
    try {
      const replay = new Chess();
      for (const san of historyMoves) {
        replay.move(san);
      }
      if (ttKey(replay.fen()) === ttKey(fen)) {
        return replay;
      }
    } catch {
      // Fall back to direct FEN load
    }
  }
  return new Chess(fen);
}

export function findBestMove(fen: string, options: SearchOptions = {}): SearchResult {
  const start = performance.now();
  const chess = buildChessWithHistory(fen, options.historyMoves);
  const level = options.level ?? 'club';
  const preset = levelParams(level);
  const maxDepth = options.maxDepth ?? preset.maxDepth;
  const timeLimitMs = options.timeLimitMs ?? preset.timeLimitMs;
  const multiPvCount = Math.max(1, Math.min(3, options.multiPv ?? 3));
  const deadline = start + timeLimitMs;

  const legalMoves = chess.moves({ verbose: true });
  const breakdown = evaluateDetailed(chess);
  if (legalMoves.length === 0) {
    return {
      bestMove: null,
      bestUci: null,
      evalCp: breakdown.totalCp,
      depth: 0,
      nodes: 1,
      cutoffs: 0,
      pruningEfficiencyPct: 0,
      elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      nps: 0,
      topMoves: [],
      breakdown,
      fromBook: false
    };
  }

  // Opening book check (skipped if skipBook explicitly set)
  const bookCandidates = OPENING_BOOK[bookKey(fen)];
  if (bookCandidates && level !== 'master') {
    const validBook = bookCandidates.filter((san) => legalMoves.some((m) => m.san === san));
    if (validBook.length > 0) {
      const pickSan = validBook[Math.floor(Math.random() * validBook.length)];
      const pickMove = legalMoves.find((m) => m.san === pickSan)!;
      const topMoves: CandidateMove[] = validBook.slice(0, 3).map((san, idx) => {
        const mv = legalMoves.find((m) => m.san === san)!;
        return {
          san,
          uci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
          cp: breakdown.totalCp - idx * 5
        };
      });
      return {
        bestMove: pickMove.san,
        bestUci: `${pickMove.from}${pickMove.to}${pickMove.promotion ?? ''}`,
        evalCp: breakdown.totalCp,
        depth: 1,
        nodes: validBook.length,
        cutoffs: 0,
        pruningEfficiencyPct: 0,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
        nps: validBook.length * 1000,
        topMoves,
        breakdown,
        fromBook: true
      };
    }
  }

  let nodes = 0;
  let cutoffs = 0;
  let aborted = false;

  const tt = new Map<string, TTEntry>();
  const killers: Array<[string | null, string | null]> = Array.from({ length: 16 }, () => [null, null]);

  const evalTurnPov = (): number => {
    const whiteCp = evaluateFast(chess).totalCp;
    return chess.turn() === 'w' ? whiteCp : -whiteCp;
  };

  const scoreMove = (m: Move, ply: number, ttBestSan: string | null): number => {
    if (m.san.includes('#')) return 1000000;
    if (ttBestSan && m.san === ttBestSan) return 900000;
    let score = 0;
    if (m.captured) {
      score += 10000 + 10 * PIECE_ORDER_VAL[m.captured] - PIECE_ORDER_VAL[m.piece];
    }
    if (m.promotion) {
      score += 8000 + PIECE_ORDER_VAL[m.promotion];
    }
    if (ply < killers.length) {
      if (killers[ply][0] === m.san) score += 4500;
      else if (killers[ply][1] === m.san) score += 3500;
    }
    if (m.san.includes('+')) score += 400;
    if (m.san.startsWith('O-O')) score += 160;
    return score;
  };

  const orderMoves = (moves: Move[], ply: number, ttBestSan: string | null): Move[] => {
    return [...moves].sort((a, b) => scoreMove(b, ply, ttBestSan) - scoreMove(a, ply, ttBestSan));
  };

  const quiescence = (alpha: number, beta: number, qDepth: number): number => {
    nodes += 1;
    if ((nodes & 511) === 0 && performance.now() > deadline) {
      aborted = true;
      return alpha;
    }

    if (chess.inCheck()) {
      const legal = chess.moves({ verbose: true });
      if (legal.length === 0) return -MATE_SCORE + 8;
    }

    const standPat = evalTurnPov();
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion)),
      15,
      null
    );

    for (const mv of captures) {
      chess.move(mv);
      const score = -quiescence(-beta, -alpha, qDepth - 1);
      chess.undo();
      if (aborted) return alpha;
      if (score >= beta) {
        cutoffs += 1;
        return beta;
      }
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (depth: number, alpha: number, beta: number, ply: number, wasTactical: boolean): number => {
    nodes += 1;
    if ((nodes & 511) === 0 && performance.now() > deadline) {
      aborted = true;
      return alpha;
    }

    if (depth <= 0) {
      return wasTactical ? quiescence(alpha, beta, 1) : evalTurnPov();
    }

    if (ply <= 3 && (chess.isThreefoldRepetition() || chess.isInsufficientMaterial())) {
      // Gentle contempt against draws when evaluation is clearly ahead
      const stand = evalTurnPov();
      return stand > 60 ? -25 : 0;
    }

    const key = ttKey(chess.fen());
    const cached = tt.get(key);
    let ttBestSan: string | null = cached?.bestSan ?? null;

    if (cached && cached.depth >= depth && Math.abs(cached.score) < MATE_SCORE - 500) {
      if (cached.flag === 'EXACT') return cached.score;
      if (cached.flag === 'LOWER' && cached.score >= beta) {
        cutoffs += 1;
        return cached.score;
      }
      if (cached.flag === 'UPPER' && cached.score <= alpha) {
        cutoffs += 1;
        return cached.score;
      }
    }

    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) {
      return chess.inCheck() ? -MATE_SCORE + ply : 0;
    }

    const origAlpha = alpha;
    const ordered = orderMoves(moves, ply, ttBestSan);
    let bestScore = -MATE_SCORE - 100;
    let bestSan: string | null = null;

    for (const mv of ordered) {
      if (mv.san.includes('#')) {
        cutoffs += 1;
        return MATE_SCORE - (ply + 1);
      }
      const tactical = Boolean(mv.captured || mv.promotion || isCheckSan(mv.san));
      chess.move(mv);
      const score = -negamax(depth - 1, -beta, -alpha, ply + 1, tactical);
      chess.undo();
      if (aborted) return alpha;

      if (score > bestScore) {
        bestScore = score;
        bestSan = mv.san;
      }
      if (score >= beta) {
        cutoffs += 1;
        if (!mv.captured && !mv.promotion && ply < killers.length && killers[ply][0] !== mv.san) {
          killers[ply][1] = killers[ply][0];
          killers[ply][0] = mv.san;
        }
        if (tt.size < MAX_TT_SIZE) {
          tt.set(key, { depth, score: bestScore, flag: 'LOWER', bestSan });
        }
        return beta;
      }
      if (score > alpha) alpha = score;
    }

    if (tt.size < MAX_TT_SIZE) {
      const flag: TTFlag = bestScore <= origAlpha ? 'UPPER' : 'EXACT';
      tt.set(key, { depth, score: bestScore, flag, bestSan });
    }
    return alpha;
  };

  const orderedRoot = orderMoves(legalMoves, 0, null);
  let completedDepth = 0;
  let scoredRoot: Array<{ move: Move; scoreTurnPov: number; exact: boolean }> = orderedRoot.map((m) => ({
    move: m,
    scoreTurnPov: 0,
    exact: false
  }));

  for (let d = 1; d <= maxDepth; d++) {
    aborted = false;
    const currentPass: Array<{ move: Move; scoreTurnPov: number; exact: boolean }> = [];
    const rootOrder =
      d === 1
        ? orderedRoot
        : [...scoredRoot]
            .sort((a, b) => {
              const checkWeight = d <= 3 ? 1200 : 120;
              const bBoost = b.scoreTurnPov + (isCheckSan(b.move.san) ? checkWeight : 0);
              const aBoost = a.scoreTurnPov + (isCheckSan(a.move.san) ? checkWeight : 0);
              return bBoost - aBoost;
            })
            .map((x) => x.move);

    const beta = MATE_SCORE + 100;
    const exactTopScores: number[] = [];

    for (const mv of rootOrder) {
      if (mv.san.includes('#')) {
        nodes += 1;
        cutoffs += 1;
        currentPass.push({ move: mv, scoreTurnPov: MATE_SCORE - 1, exact: true });
        scoredRoot = currentPass.sort((a, b) => b.scoreTurnPov - a.scoreTurnPov);
        completedDepth = d;
        aborted = false;
        break;
      }

      const tactical = Boolean(mv.captured || mv.promotion || isCheckSan(mv.san));
      chess.move(mv);

      // True Multi-PV: get exact score for first K candidates, then use K-th score as alpha bound
      const needExactWindow = exactTopScores.length < multiPvCount;
      const pvFloor = needExactWindow ? -MATE_SCORE - 100 : exactTopScores[multiPvCount - 1];

      let score: number;
      let isExact = true;
      if (needExactWindow) {
        score = -negamax(d - 1, -beta, -pvFloor, 1, tactical);
      } else {
        score = -negamax(d - 1, -pvFloor - 1, -pvFloor, 1, tactical);
        if (!aborted && score > pvFloor) {
          score = -negamax(d - 1, -beta, -pvFloor, 1, tactical);
        } else {
          isExact = false;
        }
      }
      chess.undo();
      if (aborted) break;

      if (isExact) {
        exactTopScores.push(score);
        exactTopScores.sort((a, b) => b - a);
      }

      currentPass.push({
        move: mv,
        scoreTurnPov: isExact ? score : pvFloor - 15,
        exact: isExact
      });

      if (score > MATE_SCORE - 50) {
        scoredRoot = currentPass.sort((a, b) => b.scoreTurnPov - a.scoreTurnPov);
        completedDepth = d;
        aborted = false;
        break;
      }
    }

    if (scoredRoot[0]?.scoreTurnPov > MATE_SCORE - 50 && completedDepth === d) {
      break;
    }

    if (!aborted && currentPass.length === rootOrder.length) {
      scoredRoot = currentPass.sort((a, b) => {
        if (b.scoreTurnPov !== a.scoreTurnPov) return b.scoreTurnPov - a.scoreTurnPov;
        return Number(b.exact) - Number(a.exact);
      });
      completedDepth = d;
    } else {
      break;
    }
  }

  // Apply gentle stochasticity on Casual/Club only among genuinely close exact Multi-PV contenders
  let chosen = scoredRoot[0];
  if (preset.randomness > 0 && scoredRoot.length > 1) {
    const bestScore = scoredRoot[0].scoreTurnPov;
    if (bestScore < MATE_SCORE - 200) {
      const pool = scoredRoot.filter(
        (c) => c.exact && bestScore - c.scoreTurnPov <= preset.randomness
      );
      if (pool.length > 1) {
        chosen = pool[Math.floor(Math.random() * Math.min(3, pool.length))];
      }
    }
  }

  const sideSign = chess.turn() === 'w' ? 1 : -1;
  const elapsedMs = Math.max(1, Math.round(performance.now() - start));
  const nps = Math.round((nodes * 1000) / elapsedMs);
  const pruningEfficiencyPct = nodes > 0 ? Math.min(99, Math.round((cutoffs / nodes) * 100)) : 0;

  const topMoves: CandidateMove[] = scoredRoot.slice(0, 3).map((item) => ({
    san: item.move.san,
    uci: `${item.move.from}${item.move.to}${item.move.promotion ?? ''}`,
    cp: item.scoreTurnPov * sideSign
  }));

  chess.move(chosen.move);
  const afterBreakdown = evaluateDetailed(chess);
  chess.undo();

  return {
    bestMove: chosen.move.san,
    bestUci: `${chosen.move.from}${chosen.move.to}${chosen.move.promotion ?? ''}`,
    evalCp: chosen.scoreTurnPov * sideSign,
    depth: Math.max(1, completedDepth),
    nodes,
    cutoffs,
    pruningEfficiencyPct,
    elapsedMs,
    nps,
    topMoves,
    breakdown: afterBreakdown,
    fromBook: false
  };
}
