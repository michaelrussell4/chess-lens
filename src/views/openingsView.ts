import { Chess, type Square } from 'chess.js';
import { playMoveSfx, sfx } from '../audio/sfx';
import { analyzeBoardGraph } from '../analytics/boardGraph';
import {
  renderOpeningScatter,
  renderRadarChart,
  renderWdlBar,
  type ScatterOpeningPoint
} from '../analytics/charts';
import { ChessBoardView } from '../chess/boardView';
import {
  OPENINGS_DATASET,
  OPENING_TREE,
  type OpeningNodeData,
  type OpeningTreeChild
} from '../data/openings';

export interface OpeningsViewCallbacks {
  onSendToBoardLab: (title: string, moves: string[]) => void;
}

export class OpeningsView {
  private container: HTMLElement;
  private callbacks: OpeningsViewCallbacks;

  private selectedOpeningId = OPENINGS_DATASET[0].id;
  private categoryFilter = 'All';
  private searchQuery = '';
  private drillMode = false;
  private drillSide: 'w' | 'b' = 'w';
  private drillMovesPlayed: string[] = [];
  private drillTargetMoves: string[] = [];
  private drillFeedback = '';
  private showHeatmap = true;

  private boardView: ChessBoardView | null = null;
  private currentLineMoves: string[] = [];

  constructor(container: HTMLElement, callbacks: OpeningsViewCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentLineMoves = [...OPENINGS_DATASET[0].moves];
    this.mount();
  }

  private getSelectedOpening(): OpeningNodeData {
    return (
      OPENINGS_DATASET.find((o) => o.id === this.selectedOpeningId) ??
      OPENINGS_DATASET[0]
    );
  }

  private getTreeChildrenForMoves(moves: string[]): OpeningTreeChild[] {
    if (moves.length === 0) return OPENING_TREE;
    let level: OpeningTreeChild[] | undefined = OPENING_TREE;
    for (const san of moves) {
      const found: OpeningTreeChild | undefined = level?.find((n) => n.san === san);
      if (!found) return [];
      level = found.children;
    }
    return level ?? [];
  }

  private replayPosition(moves: string[]): { chess: Chess; lastMove: { from: Square; to: Square } | null } {
    const chess = new Chess();
    let lastMove: { from: Square; to: Square } | null = null;
    for (const san of moves) {
      const m = chess.move(san);
      lastMove = { from: m.from, to: m.to };
    }
    return { chess, lastMove };
  }

  private mount(): void {
    const categories = ['All', 'Open Game', 'Semi-Open', 'Closed Game', 'Indian Defense', 'Flank'];

    this.container.innerHTML = `
      <div class="op-layout">
        <div class="op-sidebar card">
          <div class="card-head-sm">
            <h3>ECO Opening Catalog</h3>
            <span class="status-pill" id="op-count-badge">${OPENINGS_DATASET.length} systems</span>
          </div>
          <input type="search" id="op-search" class="text-input" placeholder="Search Ruy, Sicilian, B90, London..." />
          <div class="chip-row" id="op-cat-chips">
            ${categories
              .map(
                (c) =>
                  `<button type="button" class="filter-chip ${c === 'All' ? 'active' : ''}" data-cat="${c}">${c}</button>`
              )
              .join('')}
          </div>
          <div id="op-list" class="op-list"></div>
        </div>

        <div class="op-center">
          <div class="card board-card">
            <div class="card-head-sm">
              <div>
                <h3 id="op-active-title">Opening Board</h3>
                <span class="muted-hint" id="op-active-moves"></span>
              </div>
              <div class="toolbar-actions">
                <button type="button" class="btn btn-ghost btn-sm" id="op-heat-btn">Heatmap: ON</button>
                <button type="button" class="btn btn-ghost btn-sm" id="op-drill-btn">Practice Drill</button>
                <button type="button" class="btn btn-primary btn-sm" id="op-send-lab-btn">Analyze in Board Lab →</button>
              </div>
            </div>
            <div id="op-drill-banner" class="drill-banner" hidden></div>
            <div id="op-board-mount" class="board-mount"></div>
            <div class="playback-bar">
              <button type="button" class="btn btn-ghost btn-sm" id="op-reset-btn">⏮ Start</button>
              <button type="button" class="btn btn-ghost btn-sm" id="op-back-btn">◀ Undo</button>
              <span class="muted-hint" id="op-turn-hint"></span>
            </div>
          </div>

          <div class="card">
            <div class="card-head-sm">
              <h3>Branching Move Tree</h3>
              <span class="muted-hint">Master frequency &amp; W/D/L split</span>
            </div>
            <div id="op-tree-mount" class="tree-list"></div>
          </div>
        </div>

        <div class="op-right">
          <div class="card">
            <div class="card-head-sm">
              <h3>Risk vs. Reward (Master Corpus)</h3>
              <span class="muted-hint">Click any dot to inspect</span>
            </div>
            <div id="op-scatter-mount" class="chart-box"></div>
          </div>

          <div class="card op-dna-card">
            <div class="card-head-sm">
              <h3>Opening DNA Profile</h3>
              <span id="op-len-badge" class="status-pill"></span>
            </div>
            <div id="op-wdl-mount"></div>
            <div class="op-dna-grid">
              <div id="op-radar-mount" class="radar-box"></div>
              <div id="op-notes-mount" class="op-notes"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.container.querySelector<HTMLInputElement>('#op-search')?.addEventListener('input', (e) => {
      this.searchQuery = (e.target as HTMLInputElement).value.trim().toLowerCase();
      this.renderList();
    });

    this.container.querySelectorAll<HTMLButtonElement>('#op-cat-chips .filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.categoryFilter = btn.dataset.cat ?? 'All';
        this.container.querySelectorAll('#op-cat-chips .filter-chip').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        this.renderList();
      });
    });

    this.container.querySelector('#op-heat-btn')?.addEventListener('click', () => {
      this.showHeatmap = !this.showHeatmap;
      this.renderDynamic();
    });

    this.container.querySelector('#op-drill-btn')?.addEventListener('click', () => {
      if (this.drillMode) {
        this.stopDrill();
      } else {
        this.startDrill();
      }
    });

    this.container.querySelector('#op-send-lab-btn')?.addEventListener('click', () => {
      const op = this.getSelectedOpening();
      const moves = this.drillMode ? this.drillMovesPlayed : this.currentLineMoves;
      this.callbacks.onSendToBoardLab(`${op.eco} ${op.name}`, moves);
    });

    this.container.querySelector('#op-reset-btn')?.addEventListener('click', () => {
      if (this.drillMode) {
        this.startDrill();
      } else {
        this.currentLineMoves = [];
        this.renderDynamic();
      }
    });

    this.container.querySelector('#op-back-btn')?.addEventListener('click', () => {
      if (this.drillMode) return;
      if (this.currentLineMoves.length > 0) {
        this.currentLineMoves.pop();
        this.renderDynamic();
      }
    });

    this.renderList();
    this.renderDynamic();
  }

  private selectOpening(id: string): void {
    this.selectedOpeningId = id;
    const op = this.getSelectedOpening();
    this.drillMode = false;
    this.currentLineMoves = [...op.moves];
    this.renderList();
    this.renderDynamic();
  }

  private startDrill(): void {
    const op = this.getSelectedOpening();
    this.drillMode = true;
    this.drillTargetMoves = [...op.moves];
    this.drillSide =
      op.category === 'Semi-Open' || op.category === 'Indian Defense' ? 'b' : 'w';
    this.drillMovesPlayed = [];
    this.drillFeedback = `Play ${this.drillSide === 'w' ? 'White' : 'Black'}'s repertoire moves for ${op.name}.`;

    // If drilling Black, auto-play White's first move
    if (this.drillSide === 'b' && this.drillTargetMoves.length > 0) {
      this.drillMovesPlayed.push(this.drillTargetMoves[0]);
      playMoveSfx(this.drillTargetMoves[0]);
    }
    this.renderDynamic();
  }

  private stopDrill(): void {
    this.drillMode = false;
    this.drillFeedback = '';
    this.currentLineMoves = [...this.getSelectedOpening().moves];
    this.renderDynamic();
  }

  private handleBoardMove(from: Square, to: Square, promotion?: string): boolean {
    const activeMoves = this.drillMode ? this.drillMovesPlayed : this.currentLineMoves;
    const { chess } = this.replayPosition(activeMoves);

    let playedSan: string;
    try {
      const move = chess.move({ from, to, promotion: promotion ?? 'q' });
      playedSan = move.san;
    } catch {
      return false;
    }

    if (!this.drillMode) {
      this.currentLineMoves.push(playedSan);
      playMoveSfx(playedSan);
      this.renderDynamic();
      return true;
    }

    const expectedSan = this.drillTargetMoves[this.drillMovesPlayed.length];
    if (!expectedSan) {
      sfx.play('success');
      return false;
    }

    if (playedSan === expectedSan) {
      this.drillMovesPlayed.push(playedSan);
      playMoveSfx(playedSan);

      // Auto-reply opponent's theoretical move if there is one
      const replySan = this.drillTargetMoves[this.drillMovesPlayed.length];
      if (replySan) {
        this.drillMovesPlayed.push(replySan);
      }

      if (this.drillMovesPlayed.length >= this.drillTargetMoves.length) {
        this.drillFeedback = `Line mastered! Played full ${this.drillTargetMoves.length}-ply ${this.getSelectedOpening().name} sequence.`;
        sfx.play('success');
      } else {
        const nextIdx = this.drillMovesPlayed.length + 1;
        this.drillFeedback = `Exact theory! Find move ply #${nextIdx}.`;
      }
      this.renderDynamic();
      return true;
    }

    sfx.play('error');
    this.drillFeedback = `Not the main line (${playedSan}). Hint: look for a move starting with "${expectedSan[0]}..."`;
    this.renderDynamic();
    return false;
  }

  private renderList(): void {
    const listEl = this.container.querySelector('#op-list');
    const countBadge = this.container.querySelector('#op-count-badge');
    if (!listEl) return;

    const filtered = OPENINGS_DATASET.filter((o) => {
      if (this.categoryFilter !== 'All' && o.category !== this.categoryFilter) return false;
      if (this.searchQuery) {
        const hay = `${o.eco} ${o.name} ${o.pawnStructure} ${o.moves.join(' ')}`.toLowerCase();
        if (!hay.includes(this.searchQuery)) return false;
      }
      return true;
    });

    if (countBadge) countBadge.textContent = `${filtered.length} systems`;

    listEl.innerHTML = filtered
      .map((o) => {
        const active = o.id === this.selectedOpeningId ? 'active' : '';
        return `
          <button type="button" class="op-item ${active}" data-id="${o.id}">
            <div class="op-item-top">
              <span class="eco-tag">${o.eco}</span>
              <strong>${o.name}</strong>
            </div>
            <div class="op-item-sub">
              <span>W ${o.whiteWinPct}% · D ${o.drawPct}% · B ${o.blackWinPct}%</span>
              <span>Sharpness ${o.sharpness}</span>
            </div>
          </button>
        `;
      })
      .join('');

    listEl.querySelectorAll<HTMLButtonElement>('.op-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.id) this.selectOpening(btn.dataset.id);
      });
    });
  }

  private renderDynamic(): void {
    const op = this.getSelectedOpening();
    const activeMoves = this.drillMode ? this.drillMovesPlayed : this.currentLineMoves;
    const { chess, lastMove } = this.replayPosition(activeMoves);
    const graph = analyzeBoardGraph(chess);

    const titleEl = this.container.querySelector('#op-active-title');
    if (titleEl) titleEl.textContent = `${op.eco} · ${op.name}`;

    const movesEl = this.container.querySelector('#op-active-moves');
    if (movesEl) {
      movesEl.textContent =
        activeMoves.length > 0 ? activeMoves.join(' ') : 'Starting position';
    }

    const heatBtn = this.container.querySelector<HTMLButtonElement>('#op-heat-btn');
    if (heatBtn) {
      heatBtn.textContent = `Heatmap: ${this.showHeatmap ? 'ON' : 'OFF'}`;
      heatBtn.classList.toggle('active', this.showHeatmap);
    }

    const drillBtn = this.container.querySelector<HTMLButtonElement>('#op-drill-btn');
    if (drillBtn) {
      drillBtn.textContent = this.drillMode ? 'Exit Drill' : 'Practice Drill';
      drillBtn.classList.toggle('active', this.drillMode);
    }

    const drillBanner = this.container.querySelector<HTMLElement>('#op-drill-banner');
    if (drillBanner) {
      drillBanner.hidden = !this.drillMode;
      drillBanner.textContent = this.drillFeedback;
    }

    const turnHint = this.container.querySelector('#op-turn-hint');
    if (turnHint) {
      turnHint.textContent = `Ply ${activeMoves.length} · ${chess.turn() === 'w' ? 'White' : 'Black'} to move`;
    }

    const boardMount = this.container.querySelector<HTMLElement>('#op-board-mount');
    const boardOpts = {
      fen: chess.fen(),
      orientation: this.drillMode ? this.drillSide : ('w' as const),
      interactive: true,
      allowedColor: this.drillMode ? this.drillSide : ('both' as const),
      lastMove,
      overlayMode: this.showHeatmap ? ('heatmap' as const) : ('none' as const),
      graph,
      showHeatmapNumbers: false,
      onMove: (from: Square, to: Square, promo?: string) =>
        this.handleBoardMove(from, to, promo)
    };
    if (!this.boardView && boardMount) {
      this.boardView = new ChessBoardView(boardMount, boardOpts);
    } else {
      this.boardView?.update(boardOpts);
    }

    // Branching move tree
    const treeMount = this.container.querySelector('#op-tree-mount');
    if (treeMount) {
      const children = this.getTreeChildrenForMoves(activeMoves);
      if (this.drillMode) {
        treeMount.innerHTML = `<div class="muted-hint">Tree hidden during active Practice Drill.</div>`;
      } else if (children.length === 0) {
        treeMount.innerHTML = `<div class="muted-hint">End of curated opening tree branch — play moves freely on the board or click "Analyze in Board Lab".</div>`;
      } else {
        treeMount.innerHTML = children
          .map(
            (ch) => `
            <button type="button" class="tree-row" data-san="${ch.san}">
              <span class="tree-san">${ch.san}</span>
              <span class="tree-meta">
                <strong>${ch.label}</strong>
                <small>${ch.eco} · ${ch.freqPct}% share</small>
              </span>
              <span class="tree-wdl">${renderWdlBar(ch.whiteWinPct, ch.drawPct, ch.blackWinPct)}</span>
            </button>
          `
          )
          .join('');
        treeMount.querySelectorAll<HTMLButtonElement>('.tree-row').forEach((btn) => {
          btn.addEventListener('click', () => {
            const san = btn.dataset.san;
            if (san) {
              this.currentLineMoves.push(san);
              playMoveSfx(san);
              this.renderDynamic();
            }
          });
        });
      }
    }

    // Scatter plot
    const scatterMount = this.container.querySelector<HTMLElement>('#op-scatter-mount');
    if (scatterMount) {
      const pts: ScatterOpeningPoint[] = OPENINGS_DATASET.map((o) => ({
        id: o.id,
        name: o.name,
        eco: o.eco,
        sharpness: o.sharpness,
        decisiveRate: 100 - o.drawPct,
        whiteWinPct: o.whiteWinPct,
        drawPct: o.drawPct,
        blackWinPct: o.blackWinPct,
        avgPlies: o.avgPlies
      }));
      renderOpeningScatter(scatterMount, pts, op.id, (id) => this.selectOpening(id));
    }

    // DNA Panel
    const lenBadge = this.container.querySelector('#op-len-badge');
    if (lenBadge) lenBadge.textContent = `Avg ${op.avgPlies} plies`;

    const wdlMount = this.container.querySelector('#op-wdl-mount');
    if (wdlMount) {
      wdlMount.innerHTML = `
        <div class="wdl-labels">
          <span>White Win ${op.whiteWinPct}%</span>
          <span>Draw ${op.drawPct}%</span>
          <span>Black Win ${op.blackWinPct}%</span>
        </div>
        ${renderWdlBar(op.whiteWinPct, op.drawPct, op.blackWinPct)}
      `;
    }

    const radarMount = this.container.querySelector<HTMLElement>('#op-radar-mount');
    if (radarMount) {
      renderRadarChart(radarMount, [
        { label: 'Aggression', value: op.dna.aggression },
        { label: 'Theory', value: op.dna.theoryLoad },
        { label: 'Symmetry', value: op.dna.symmetry },
        { label: 'Tactics', value: op.dna.tacticalDensity },
        { label: 'Endgame', value: op.dna.endgameBias }
      ]);
    }

    const notesMount = this.container.querySelector('#op-notes-mount');
    if (notesMount) {
      notesMount.innerHTML = `
        <p><strong>Pawn Structure:</strong> ${op.pawnStructure}</p>
        <p><strong>Theme:</strong> ${op.strategicTheme}</p>
        <p><strong>White Plan:</strong> ${op.whitePlan}</p>
        <p><strong>Black Plan:</strong> ${op.blackPlan}</p>
      `;
    }
  }
}
