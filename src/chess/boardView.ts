import { Chess, type Square } from 'chess.js';
import type { BoardGraphAnalysis } from '../analytics/boardGraph';
import { getPieceSvg, type PieceCode } from './pieces';

export type BoardOverlayMode = 'none' | 'heatmap' | 'vectors' | 'both';

export interface BoardHintArrow {
  from: Square;
  to: Square;
  color?: string;
}

export interface BoardRenderOptions {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: Square; to: Square } | null;
  overlayMode?: BoardOverlayMode;
  graph?: BoardGraphAnalysis | null;
  focusSquare?: Square | null;
  hintArrows?: BoardHintArrow[];
  highlightSquares?: Square[];
  showHeatmapNumbers?: boolean;
  onMove?: (from: Square, to: Square, promotion?: string) => boolean;
  onSquareSelect?: (sq: Square | null) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export class ChessBoardView {
  private root: HTMLElement;
  private opts: BoardRenderOptions;
  private chess: Chess;
  private selectedSquare: Square | null = null;
  private legalTargets: Set<Square> = new Set();
  private pendingPromo: { from: Square; to: Square } | null = null;
  private dragFrom: Square | null = null;

  constructor(container: HTMLElement, initialOptions: BoardRenderOptions) {
    this.root = container;
    this.opts = initialOptions;
    this.chess = new Chess(initialOptions.fen);
    this.render();
  }

  public update(nextOpts: Partial<BoardRenderOptions>): void {
    const prevFen = this.opts.fen;
    this.opts = { ...this.opts, ...nextOpts };
    if (nextOpts.fen && nextOpts.fen !== prevFen) {
      this.chess = new Chess(nextOpts.fen);
      this.selectedSquare = null;
      this.legalTargets.clear();
      this.pendingPromo = null;
    }
    this.render();
  }

  public getSelectedSquare(): Square | null {
    return this.selectedSquare;
  }

  public clearSelection(): void {
    this.selectedSquare = null;
    this.legalTargets.clear();
    this.render();
  }

  private squareCenterPct(sq: Square): { x: number; y: number } {
    const f = sq.charCodeAt(0) - 97; // 0..7 (a..h)
    const r = parseInt(sq[1], 10) - 1; // 0..7 (1..8)
    const flipped = this.opts.orientation === 'b';
    const col = flipped ? 7 - f : f;
    const row = flipped ? r : 7 - r;
    return {
      x: (col + 0.5) * 12.5,
      y: (row + 0.5) * 12.5
    };
  }

  private canMovePieceAt(sq: Square): boolean {
    if (!this.opts.interactive) return false;
    const piece = this.chess.get(sq);
    if (!piece) return false;
    if (piece.color !== this.chess.turn()) return false;
    const allowed = this.opts.allowedColor ?? 'both';
    if (allowed !== 'both' && piece.color !== allowed) return false;
    return true;
  }

  private handleSquareInteraction(sq: Square): void {
    if (this.pendingPromo) return;

    // If clicking a legal target from selectedSquare
    if (this.selectedSquare && this.legalTargets.has(sq)) {
      this.attemptMove(this.selectedSquare, sq);
      return;
    }

    // Select own movable piece
    if (this.canMovePieceAt(sq)) {
      if (this.selectedSquare === sq) {
        this.selectedSquare = null;
        this.legalTargets.clear();
        this.opts.onSquareSelect?.(null);
      } else {
        this.selectedSquare = sq;
        const moves = this.chess.moves({ square: sq, verbose: true });
        this.legalTargets = new Set(moves.map((m) => m.to));
        this.opts.onSquareSelect?.(sq);
      }
      this.render();
      return;
    }

    // In non-moving inspection mode (e.g., Board Lab), allow inspecting any piece square!
    const hasPiece = Boolean(this.chess.get(sq));
    this.selectedSquare = hasPiece && this.selectedSquare !== sq ? sq : null;
    this.legalTargets.clear();
    this.opts.onSquareSelect?.(this.selectedSquare);
    this.render();
  }

  private attemptMove(from: Square, to: Square): void {
    const moves = this.chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (moves.length === 0) {
      this.selectedSquare = null;
      this.legalTargets.clear();
      this.render();
      return;
    }

    const isPromotion = moves.some((m) => Boolean(m.promotion));
    if (isPromotion) {
      this.pendingPromo = { from, to };
      this.render();
      return;
    }

    this.selectedSquare = null;
    this.legalTargets.clear();
    this.opts.onMove?.(from, to);
  }

  private renderArrowsSvg(): string {
    const arrows: Array<{
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      marker: string;
      dash?: string;
      opacity: number;
    }> = [];

    const mode = this.opts.overlayMode ?? 'none';
    const showVectors = mode === 'vectors' || mode === 'both';
    const graph = this.opts.graph;
    const focus = this.opts.focusSquare ?? this.selectedSquare;

    if (showVectors && graph) {
      let edges = graph.edges;
      if (focus) {
        edges = edges.filter((e) => e.from === focus || e.to === focus);
      } else {
        const tactical = edges
          .filter((e) => e.kind === 'attack' || e.kind === 'xray')
          .slice(0, 14);
        edges = tactical;
        if (tactical.length < 4) {
          // Quiet or early opening position: add active central influence rays + non-king defenses so Vectors is always rich
          const nonKingDefenses = graph.edges
            .filter((e) => e.kind === 'defend' && e.fromType !== 'k' && e.toType !== 'k')
            .slice(0, 4);
          edges = [...tactical, ...nonKingDefenses];

          for (const ray of graph.controlRays.slice(0, 8)) {
            const p1 = this.squareCenterPct(ray.from);
            const p2 = this.squareCenterPct(ray.to);
            arrows.push({
              x1: p1.x,
              y1: p1.y,
              x2: p2.x,
              y2: p2.y,
              stroke: '#0ea5e9',
              marker: 'arrow-cyan',
              dash: '1.8 1.2',
              opacity: 0.72
            });
          }
        }
      }

      if (focus && edges.length === 0) {
        for (const ray of graph.controlRays.filter((r) => r.from === focus).slice(0, 6)) {
          const p1 = this.squareCenterPct(ray.from);
          const p2 = this.squareCenterPct(ray.to);
          arrows.push({
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
            stroke: '#0ea5e9',
            marker: 'arrow-cyan',
            dash: '1.8 1.2',
            opacity: 0.85
          });
        }
      }

      for (const e of edges) {
        const p1 = this.squareCenterPct(e.from);
        const p2 = this.squareCenterPct(e.to);
        const stroke =
          e.kind === 'attack'
            ? '#ef4444'
            : e.kind === 'defend'
            ? '#10b981'
            : '#8b5cf6';
        const marker =
          e.kind === 'attack'
            ? 'arrow-red'
            : e.kind === 'defend'
            ? 'arrow-green'
            : 'arrow-violet';
        arrows.push({
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          stroke,
          marker,
          dash: e.kind === 'xray' ? '2 1.5' : undefined,
          opacity: focus ? 0.9 : 0.72
        });
      }
    }

    for (const h of this.opts.hintArrows ?? []) {
      const p1 = this.squareCenterPct(h.from);
      const p2 = this.squareCenterPct(h.to);
      arrows.push({
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        stroke: h.color ?? '#f59e0b',
        marker: 'arrow-amber',
        opacity: 0.92
      });
    }

    const lines = arrows
      .map((a) => {
        // Pull tip slightly back from square center so arrowhead rests cleanly
        const dx = a.x2 - a.x1;
        const dy = a.y2 - a.y1;
        const len = Math.hypot(dx, dy) || 1;
        const shorten = Math.min(2.6, len * 0.25);
        const ex = a.x2 - (dx / len) * shorten;
        const ey = a.y2 - (dy / len) * shorten;
        return `<line x1="${a.x1.toFixed(2)}" y1="${a.y1.toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}"
          stroke="${a.stroke}" stroke-width="1.35" stroke-linecap="round"
          opacity="${a.opacity}" ${a.dash ? `stroke-dasharray="${a.dash}"` : ''}
          marker-end="url(#${a.marker})"/>`;
      })
      .join('');

    return `
      <svg viewBox="0 0 100 100" class="board-arrows-svg" aria-hidden="true">
        <defs>
          <marker id="arrow-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444"/>
          </marker>
          <marker id="arrow-green" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981"/>
          </marker>
          <marker id="arrow-violet" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#8b5cf6"/>
          </marker>
          <marker id="arrow-cyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#0ea5e9"/>
          </marker>
          <marker id="arrow-amber" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/>
          </marker>
        </defs>
        ${lines}
      </svg>
    `;
  }

  private render(): void {
    const flipped = this.opts.orientation === 'b';
    const board = this.chess.board();
    const inCheck = this.chess.inCheck();
    const turn = this.chess.turn();
    const mode = this.opts.overlayMode ?? 'none';
    const showHeatmap = mode === 'heatmap' || mode === 'both';
    const graph = this.opts.graph;
    const highlightSet = new Set(this.opts.highlightSquares ?? []);
    const focusSq = this.opts.focusSquare ?? this.selectedSquare;

    let squaresHtml = '';

    for (let visRow = 0; visRow < 8; visRow++) {
      for (let visCol = 0; visCol < 8; visCol++) {
        const boardRankIdx = flipped ? 7 - visRow : visRow; // 0 = rank 8, 7 = rank 1
        const boardFileIdx = flipped ? 7 - visCol : visCol; // 0 = a, 7 = h
        const sq = `${FILES[boardFileIdx]}${8 - boardRankIdx}` as Square;
        const isLight = (boardRankIdx + boardFileIdx) % 2 === 0;
        const piece = board[boardRankIdx][boardFileIdx];

        const isLast =
          this.opts.lastMove &&
          (this.opts.lastMove.from === sq || this.opts.lastMove.to === sq);
        const isSelected = focusSq === sq;
        const isTarget = this.legalTargets.has(sq);
        const isHintSq = highlightSet.has(sq);
        const isKingCheck =
          inCheck && piece && piece.type === 'k' && piece.color === turn;

        let heatmapBg = '';
        let heatBadge = '';
        if (showHeatmap && graph) {
          const sc = graph.squareControl[boardRankIdx][boardFileIdx];
          if (sc.delta > 0) {
            const alpha = Math.min(0.56, 0.14 + sc.delta * 0.12);
            heatmapBg = `background: rgba(16, 185, 129, ${alpha.toFixed(2)});`;
          } else if (sc.delta < 0) {
            const alpha = Math.min(0.56, 0.14 + Math.abs(sc.delta) * 0.12);
            heatmapBg = `background: rgba(239, 68, 68, ${alpha.toFixed(2)});`;
          } else if (sc.white > 0 && sc.black > 0) {
            heatmapBg = `background: rgba(245, 158, 11, 0.22);`;
          }

          if (this.opts.showHeatmapNumbers !== false && (sc.white > 0 || sc.black > 0)) {
            const sign = sc.delta > 0 ? `+${sc.delta}` : `${sc.delta}`;
            const cls = sc.delta > 0 ? 'pos' : sc.delta < 0 ? 'neg' : 'tie';
            heatBadge = `<span class="heat-badge ${cls}">${sign}</span>`;
          }
        }

        const showRankCoord = visCol === 0;
        const showFileCoord = visRow === 7;
        const rankLabel = String(8 - boardRankIdx);
        const fileLabel = FILES[boardFileIdx];

        const classes = [
          'chess-sq',
          isLight ? 'light' : 'dark',
          isLast ? 'last-move' : '',
          isSelected ? 'selected' : '',
          isHintSq ? 'hint-sq' : '',
          isKingCheck ? 'in-check' : '',
          piece && this.canMovePieceAt(sq) ? 'movable' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const pieceCode = piece ? (`${piece.color}${piece.type.toUpperCase()}` as PieceCode) : null;
        const pieceHtml = pieceCode
          ? `<div class="piece-wrap" ${this.canMovePieceAt(sq) ? 'draggable="true"' : ''} data-sq="${sq}">${getPieceSvg(pieceCode)}</div>`
          : '';

        const targetMarker = isTarget
          ? piece
            ? '<span class="legal-ring"></span>'
            : '<span class="legal-dot"></span>'
          : '';

        squaresHtml += `
          <button type="button" class="${classes}" data-sq="${sq}" aria-label="${sq}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}">
            ${heatmapBg ? `<span class="heat-layer" style="${heatmapBg}"></span>` : ''}
            ${showRankCoord ? `<span class="coord-rank">${rankLabel}</span>` : ''}
            ${showFileCoord ? `<span class="coord-file">${fileLabel}</span>` : ''}
            ${heatBadge}
            ${targetMarker}
            ${pieceHtml}
          </button>
        `;
      }
    }

    let promoHtml = '';
    if (this.pendingPromo) {
      const col = this.chess.turn();
      const promoPieces: Array<'q' | 'r' | 'b' | 'n'> = ['q', 'r', 'b', 'n'];
      promoHtml = `
        <div class="promo-backdrop">
          <div class="promo-dialog" role="dialog" aria-label="Choose promotion piece">
            <span class="promo-title">Promote to</span>
            <div class="promo-choices">
              ${promoPieces
                .map((p) => {
                  const code = `${col}${p.toUpperCase()}` as PieceCode;
                  return `<button type="button" class="promo-btn" data-promo="${p}">${getPieceSvg(code)}</button>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    this.root.innerHTML = `
      <div class="chessboard-frame">
        <div class="chessboard-grid">
          ${squaresHtml}
        </div>
        ${this.renderArrowsSvg()}
        ${promoHtml}
      </div>
    `;

    // Bind square clicks and drag/drop
    this.root.querySelectorAll<HTMLButtonElement>('.chess-sq').forEach((btn) => {
      const sq = btn.dataset.sq as Square;
      btn.addEventListener('click', () => this.handleSquareInteraction(sq));

      btn.addEventListener('dragover', (e) => {
        if (this.dragFrom && this.legalTargets.has(sq)) {
          e.preventDefault();
        }
      });
      btn.addEventListener('drop', (e) => {
        e.preventDefault();
        if (this.dragFrom && this.legalTargets.has(sq)) {
          const from = this.dragFrom;
          this.dragFrom = null;
          this.attemptMove(from, sq);
        }
      });
    });

    this.root.querySelectorAll<HTMLDivElement>('.piece-wrap[draggable="true"]').forEach((el) => {
      const sq = el.dataset.sq as Square;
      el.addEventListener('dragstart', () => {
        this.dragFrom = sq;
        this.selectedSquare = sq;
        const moves = this.chess.moves({ square: sq, verbose: true });
        this.legalTargets = new Set(moves.map((m) => m.to));
      });
      el.addEventListener('dragend', () => {
        this.dragFrom = null;
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('.promo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.pendingPromo) return;
        const { from, to } = this.pendingPromo;
        const promo = btn.dataset.promo ?? 'q';
        this.pendingPromo = null;
        this.selectedSquare = null;
        this.legalTargets.clear();
        this.opts.onMove?.(from, to, promo);
      });
    });
  }
}
