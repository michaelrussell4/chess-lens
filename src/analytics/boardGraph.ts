import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export interface PieceNode {
  id: string;
  square: Square;
  file: number;
  rank: number;
  type: PieceSymbol;
  color: Color;
  value: number;
  attacksCount: number;
  defensesCount: number;
  attackedByCount: number;
  defendedByCount: number;
  centrality: number;
  hanging: boolean;
  overloaded: boolean;
}

export type EdgeKind = 'attack' | 'defend' | 'xray';

export interface ControlRay {
  from: Square;
  to: Square;
  color: Color;
  type: PieceSymbol;
  priority: number;
}

export interface GraphEdge {
  from: Square;
  to: Square;
  fromColor: Color;
  fromType: PieceSymbol;
  toColor: Color;
  toType: PieceSymbol;
  kind: EdgeKind;
  via?: Square;
}

export interface SquareControl {
  square: Square;
  file: number;
  rank: number;
  white: number;
  black: number;
  delta: number; // white - black
}

export interface ZoneMetrics {
  center4: { white: number; black: number; delta: number };
  extended16: { white: number; black: number; delta: number };
  whiteKingZone: { attackers: number; defenders: number; delta: number };
  blackKingZone: { attackers: number; defenders: number; delta: number };
}

export interface BoardGraphAnalysis {
  squareControl: SquareControl[][]; // [rankIdx 0=rank8 .. 7=rank1][fileIdx 0=a .. 7=h]
  nodes: PieceNode[];
  edges: GraphEdge[];
  controlRays: ControlRay[];
  hangingPieces: PieceNode[];
  overloadedPieces: PieceNode[];
  zones: ZoneMetrics;
  mobility: { white: number; black: number };
  networkDensity: number;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function toSquare(file: number, rankIdx: number): Square {
  // rankIdx 0 => rank '8', rankIdx 7 => rank '1'
  return `${FILES[file]}${8 - rankIdx}` as Square;
}

export function fromSquare(sq: Square): { file: number; rankIdx: number } {
  const file = sq.charCodeAt(0) - 97;
  const rankIdx = 8 - parseInt(sq[1], 10);
  return { file, rankIdx };
}

const KNIGHT_DELTAS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1]
] as const;

const KING_DELTAS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1]
] as const;

const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const;
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS] as const;

function inBounds(f: number, r: number): boolean {
  return f >= 0 && f < 8 && r >= 0 && r < 8;
}

function kingZoneSquares(kf: number, kr: number): Set<string> {
  const s = new Set<string>();
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      const nf = kf + df;
      const nr = kr + dr;
      if (inBounds(nf, nr)) s.add(toSquare(nf, nr));
    }
  }
  return s;
}

function countLegalMovesForSide(fen: string, color: Color): number {
  const parts = fen.split(' ');
  if (parts.length < 4) return 0;
  parts[1] = color;
  // Clear en-passant if side swapped synthetically to avoid invalid ep target
  const temp = new Chess();
  try {
    temp.load(parts.join(' '));
    return temp.moves().length;
  } catch {
    parts[3] = '-';
    try {
      temp.load(parts.join(' '));
      return temp.moves().length;
    } catch {
      return 0;
    }
  }
}

export function analyzeBoardGraph(chessOrFen: Chess | string): BoardGraphAnalysis {
  const chess = typeof chessOrFen === 'string' ? new Chess(chessOrFen) : chessOrFen;
  const board = chess.board();
  const fen = chess.fen();

  const squareControl: SquareControl[][] = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (_, f) => ({
      square: toSquare(f, r),
      file: f,
      rank: r,
      white: 0,
      black: 0,
      delta: 0
    }))
  );

  const nodeMap = new Map<Square, PieceNode>();
  let wKingPos: { f: number; r: number } | null = null;
  let bKingPos: { f: number; r: number } | null = null;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (!cell) continue;
      const sq = toSquare(f, r);
      if (cell.type === 'k') {
        if (cell.color === 'w') wKingPos = { f, r };
        else bKingPos = { f, r };
      }
      nodeMap.set(sq, {
        id: `${cell.color}${cell.type.toUpperCase()}@${sq}`,
        square: sq,
        file: f,
        rank: r,
        type: cell.type,
        color: cell.color,
        value: PIECE_VALUES[cell.type],
        attacksCount: 0,
        defensesCount: 0,
        attackedByCount: 0,
        defendedByCount: 0,
        centrality: 0,
        hanging: false,
        overloaded: false
      });
    }
  }

  const edges: GraphEdge[] = [];
  const controlRays: ControlRay[] = [];
  const minAttackerValue = new Map<Square, number>();

  const recordTarget = (
    fromNode: PieceNode,
    tf: number,
    tr: number,
    allowEdge = true
  ) => {
    const sc = squareControl[tr][tf];
    if (fromNode.color === 'w') sc.white += 1;
    else sc.black += 1;

    if (!allowEdge) return;
    const targetCell = board[tr][tf];
    if (!targetCell) {
      // Collect empty central influence rays for quiet openings/positions
      const inExtCenter = tf >= 2 && tf <= 5 && tr >= 2 && tr <= 5;
      if (inExtCenter && fromNode.type !== 'k') {
        const isSweetCenter = tf >= 3 && tf <= 4 && tr >= 3 && tr <= 4;
        const devBonus =
          fromNode.type === 'p'
            ? 1
            : fromNode.color === 'w'
            ? fromNode.rank < 7
              ? 3
              : 1
            : fromNode.rank > 0
            ? 3
            : 1;
        controlRays.push({
          from: fromNode.square,
          to: sc.square,
          color: fromNode.color,
          type: fromNode.type,
          priority: (isSweetCenter ? 10 : 4) + devBonus
        });
      }
      return;
    }
    const targetSq = sc.square;
    const targetNode = nodeMap.get(targetSq);
    if (!targetNode) return;

    if (targetCell.color === fromNode.color) {
      fromNode.defensesCount += 1;
      targetNode.defendedByCount += 1;
      edges.push({
        from: fromNode.square,
        to: targetSq,
        fromColor: fromNode.color,
        fromType: fromNode.type,
        toColor: targetCell.color,
        toType: targetCell.type,
        kind: 'defend'
      });
    } else {
      fromNode.attacksCount += 1;
      targetNode.attackedByCount += 1;
      const prevMin = minAttackerValue.get(targetSq) ?? Infinity;
      if (fromNode.value < prevMin) {
        minAttackerValue.set(targetSq, fromNode.value);
      }
      edges.push({
        from: fromNode.square,
        to: targetSq,
        fromColor: fromNode.color,
        fromType: fromNode.type,
        toColor: targetCell.color,
        toType: targetCell.type,
        kind: 'attack'
      });
    }
  };

  for (const node of nodeMap.values()) {
    const { file: f, rank: r, type, color } = node;

    if (type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const nr = r + dir;
      if (nr >= 0 && nr < 8) {
        if (f - 1 >= 0) recordTarget(node, f - 1, nr, true);
        if (f + 1 < 8) recordTarget(node, f + 1, nr, true);
      }
    } else if (type === 'n') {
      for (const [df, dr] of KNIGHT_DELTAS) {
        const nf = f + df;
        const nr = r + dr;
        if (inBounds(nf, nr)) recordTarget(node, nf, nr, true);
      }
    } else if (type === 'k') {
      for (const [df, dr] of KING_DELTAS) {
        const nf = f + df;
        const nr = r + dr;
        if (inBounds(nf, nr)) recordTarget(node, nf, nr, true);
      }
    } else {
      const dirs =
        type === 'b' ? BISHOP_DIRS : type === 'r' ? ROOK_DIRS : QUEEN_DIRS;

      for (const [df, dr] of dirs) {
        let nf = f + df;
        let nr = r + dr;
        let firstHit: { sq: Square; color: Color; type: PieceSymbol; value: number } | null = null;

        while (inBounds(nf, nr)) {
          const cell = board[nr][nf];
          if (!firstHit) {
            recordTarget(node, nf, nr, true);
            if (cell) {
              firstHit = {
                sq: toSquare(nf, nr),
                color: cell.color,
                type: cell.type,
                value: PIECE_VALUES[cell.type]
              };
            }
          } else {
            // Check second blocker behind an enemy piece for pin / x-ray detection
            if (cell) {
              if (
                firstHit.color !== color &&
                cell.color !== color &&
                PIECE_VALUES[cell.type] >= firstHit.value
              ) {
                edges.push({
                  from: node.square,
                  to: toSquare(nf, nr),
                  fromColor: color,
                  fromType: type,
                  toColor: cell.color,
                  toType: cell.type,
                  kind: 'xray',
                  via: firstHit.sq
                });
              }
              break;
            }
          }
          nf += df;
          nr += dr;
        }
      }
    }
  }

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sc = squareControl[r][f];
      sc.delta = sc.white - sc.black;
    }
  }

  const nodes = Array.from(nodeMap.values());
  for (const n of nodes) {
    const minAtk = minAttackerValue.get(n.square) ?? Infinity;
    n.hanging =
      n.type !== 'k' &&
      n.attackedByCount > 0 &&
      (n.defendedByCount === 0 || minAtk < n.value);

    // Overloaded if defending 2+ attacked pieces simultaneously
    const defendedAttackedTargets = edges.filter((e) => {
      if (e.from !== n.square || e.kind !== 'defend') return false;
      const target = nodeMap.get(e.to);
      return !!target && target.attackedByCount > 0;
    });
    n.overloaded = defendedAttackedTargets.length >= 2;
    n.centrality = n.attacksCount + n.defensesCount + n.attackedByCount + n.defendedByCount;
  }

  const center4Coords = [
    [3, 3], [4, 3],
    [3, 4], [4, 4]
  ];
  let c4w = 0;
  let c4b = 0;
  for (const [f, r] of center4Coords) {
    c4w += squareControl[r][f].white;
    c4b += squareControl[r][f].black;
  }

  let e16w = 0;
  let e16b = 0;
  for (let r = 2; r <= 5; r++) {
    for (let f = 2; f <= 5; f++) {
      e16w += squareControl[r][f].white;
      e16b += squareControl[r][f].black;
    }
  }

  const wkz = wKingPos ? kingZoneSquares(wKingPos.f, wKingPos.r) : new Set<string>();
  const bkz = bKingPos ? kingZoneSquares(bKingPos.f, bKingPos.r) : new Set<string>();
  let wKingAtk = 0;
  let wKingDef = 0;
  let bKingAtk = 0;
  let bKingDef = 0;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sc = squareControl[r][f];
      if (wkz.has(sc.square)) {
        wKingAtk += sc.black;
        wKingDef += sc.white;
      }
      if (bkz.has(sc.square)) {
        bKingAtk += sc.white;
        bKingDef += sc.black;
      }
    }
  }

  const turn = chess.turn();
  const whiteMobility = turn === 'w' ? chess.moves().length : countLegalMovesForSide(fen, 'w');
  const blackMobility = turn === 'b' ? chess.moves().length : countLegalMovesForSide(fen, 'b');

  const nCount = nodes.length;
  const maxEdges = nCount > 1 ? nCount * (nCount - 1) : 1;
  const networkDensity = Math.min(1, edges.length / maxEdges);

  return {
    squareControl,
    nodes: nodes.sort((a, b) => b.centrality - a.centrality || a.square.localeCompare(b.square)),
    edges,
    controlRays: controlRays.sort((a, b) => b.priority - a.priority),
    hangingPieces: nodes.filter((n) => n.hanging),
    overloadedPieces: nodes.filter((n) => n.overloaded),
    zones: {
      center4: { white: c4w, black: c4b, delta: c4w - c4b },
      extended16: { white: e16w, black: e16b, delta: e16w - e16b },
      whiteKingZone: { attackers: wKingAtk, defenders: wKingDef, delta: wKingDef - wKingAtk },
      blackKingZone: { attackers: bKingAtk, defenders: bKingDef, delta: bKingDef - bKingAtk }
    },
    mobility: { white: whiteMobility, black: blackMobility },
    networkDensity
  };
}
