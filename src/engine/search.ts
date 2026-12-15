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
}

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

function levelParams(level: EngineLevel): { maxDepth: number; timeLimitMs: number; randomness: number } {
  switch (level) {
    case 'casual':
      return { maxDepth: 2, timeLimitMs: 350, randomness: 65 };
    case 'club':
      return { maxDepth: 3, timeLimitMs: 900, randomness: 16 };
    case 'tactician':
      return { maxDepth: 4, timeLimitMs: 1800, randomness: 0 };
    case 'master':
      return { maxDepth: 5, timeLimitMs: 2800, randomness: 0 };
  }
}

function isCheckSan(san: string): boolean {
  return san.includes('+') || san.includes('#');
}

function scoreMoveOrdering(m: Move): number {
  let score = 0;
  if (m.san.includes('#')) {
    return 1000000;
  }
  if (m.captured) {
    score += 10 * PIECE_ORDER_VAL[m.captured] - PIECE_ORDER_VAL[m.piece];
  }
  if (m.promotion) {
    score += PIECE_ORDER_VAL[m.promotion];
  }
  if (m.san.includes('+')) {
    score += 95;
  }
  if (m.san.startsWith('O-O')) {
    score += 60;
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));
}

export function findBestMove(fen: string, options: SearchOptions = {}): SearchResult {
  const start = performance.now();
  const chess = new Chess(fen);
  const level = options.level ?? 'club';
  const preset = levelParams(level);
  const maxDepth = options.maxDepth ?? preset.maxDepth;
  const timeLimitMs = options.timeLimitMs ?? preset.timeLimitMs;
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
      elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      nps: 0,
      topMoves: [],
      breakdown,
      fromBook: false
    };
  }

  // Opening book check (skip on master/tactician if maxDepth explicitly requested for testing, or allow cleanly)
  const bookCandidates = OPENING_BOOK[bookKey(fen)];
  if (bookCandidates && level !== 'master' && options.maxDepth === undefined) {
    const validBook = bookCandidates.filter((san) => legalMoves.some((m) => m.san === san));
    if (validBook.length > 0) {
      const pickSan = validBook[Math.floor(Math.random() * validBook.length)];
      const pickMove = legalMoves.find((m) => m.san === pickSan)!;
      const topMoves: CandidateMove[] = validBook.map((san, idx) => {
        const mv = legalMoves.find((m) => m.san === san)!;
        return {
          san,
          uci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
          cp: breakdown.totalCp - idx * 4
        };
      });
      return {
        bestMove: pickMove.san,
        bestUci: `${pickMove.from}${pickMove.to}${pickMove.promotion ?? ''}`,
        evalCp: breakdown.totalCp,
        depth: 1,
        nodes: validBook.length,
        cutoffs: 0,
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

  const evalTurnPov = (): number => {
    const whiteCp = evaluateFast(chess).totalCp;
    return chess.turn() === 'w' ? whiteCp : -whiteCp;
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
      chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion))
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
      return wasTactical ? quiescence(alpha, beta, 2) : evalTurnPov();
    }

    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) {
      return chess.inCheck() ? -MATE_SCORE + ply : 0;
    }
    if (ply <= 2 && (chess.isThreefoldRepetition() || chess.isInsufficientMaterial())) {
      return 0;
    }

    const ordered = orderMoves(moves);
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
      if (score >= beta) {
        cutoffs += 1;
        return beta;
      }
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const orderedRoot = orderMoves(legalMoves);
  let completedDepth = 0;
  let scoredRoot: Array<{ move: Move; scoreTurnPov: number }> = orderedRoot.map((m) => ({
    move: m,
    scoreTurnPov: 0
  }));

  for (let d = 1; d <= maxDepth; d++) {
    aborted = false;
    const currentPass: Array<{ move: Move; scoreTurnPov: number }> = [];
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

    let alpha = -MATE_SCORE - 100;
    const beta = MATE_SCORE + 100;

    for (const mv of rootOrder) {
      const tactical = Boolean(mv.captured || mv.promotion || isCheckSan(mv.san));
      chess.move(mv);
      // Use PVS at root: null-window scout after best move, full re-search only if it improves alpha
      let score: number;
      if (currentPass.length === 0) {
        score = -negamax(d - 1, -beta, -alpha, 1, tactical);
      } else {
        score = -negamax(d - 1, -alpha - 1, -alpha, 1, tactical);
        if (!aborted && score > alpha) {
          score = -negamax(d - 1, -beta, -alpha, 1, tactical);
        }
      }
      chess.undo();
      if (aborted) break;

      if (score > alpha) {
        alpha = score;
        currentPass.push({ move: mv, scoreTurnPov: score });
        if (score > MATE_SCORE - 50) {
          scoredRoot = currentPass.sort((a, b) => b.scoreTurnPov - a.scoreTurnPov);
          completedDepth = d;
          aborted = false;
          break;
        }
      } else {
        currentPass.push({ move: mv, scoreTurnPov: alpha - 100 });
      }
    }

    if (scoredRoot[0]?.scoreTurnPov > MATE_SCORE - 50 && completedDepth === d) {
      break;
    }

    if (!aborted && currentPass.length === rootOrder.length) {
      scoredRoot = currentPass.sort((a, b) => b.scoreTurnPov - a.scoreTurnPov);
      completedDepth = d;
    } else {
      break;
    }
  }

  // Apply gentle stochasticity on Casual/Club when top moves are close
  let chosen = scoredRoot[0];
  if (preset.randomness > 0 && scoredRoot.length > 1) {
    const bestScore = scoredRoot[0].scoreTurnPov;
    if (bestScore < MATE_SCORE - 200) {
      const pool = scoredRoot.filter((c) => bestScore - c.scoreTurnPov <= preset.randomness);
      if (pool.length > 1) {
        chosen = pool[Math.floor(Math.random() * Math.min(3, pool.length))];
      }
    }
  }

  const sideSign = chess.turn() === 'w' ? 1 : -1;
  const elapsedMs = Math.max(1, Math.round(performance.now() - start));
  const nps = Math.round((nodes * 1000) / elapsedMs);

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
    elapsedMs,
    nps,
    topMoves,
    breakdown: afterBreakdown,
    fromBook: false
  };
}
