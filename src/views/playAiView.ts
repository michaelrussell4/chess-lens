import { Chess, type Square } from 'chess.js';
import { playMoveSfx, sfx } from '../audio/sfx';
import { analyzeBoardGraph } from '../analytics/boardGraph';
import { ChessBoardView, type BoardHintArrow } from '../chess/boardView';
import { evaluateDetailed, formatCp, winProbabilityWhite } from '../engine/eval';
import { findBestMove, type EngineLevel, type SearchResult } from '../engine/search';
import type { EngineWorkerRequest, EngineWorkerResponse } from '../engine/worker';

export interface PlayAiCallbacks {
  onSendToBoardLab: (title: string, moves: string[]) => void;
}

export class PlayAiView {
  private container: HTMLElement;
  private callbacks: PlayAiCallbacks;

  private chess = new Chess();
  private humanSide: 'w' | 'b' = 'w';
  private level: EngineLevel = 'club';
  private orientation: 'w' | 'b' = 'w';
  private showHeatmap = false;
  private thinking = false;
  private hintArrow: BoardHintArrow[] = [];
  private lastSearch: SearchResult | null = null;

  private worker: Worker | null = null;
  private nextRequestId = 1;
  private activeRequestId = 0;

  private boardView: ChessBoardView | null = null;

  constructor(container: HTMLElement, callbacks: PlayAiCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.initWorker();
    this.mount();
  }

  private initWorker(): void {
    try {
      this.worker = new Worker(new URL('../engine/worker.ts', import.meta.url), {
        type: 'module'
      });
      this.worker.addEventListener('message', (e: MessageEvent<EngineWorkerResponse>) => {
        const { requestId, mode, result } = e.data;
        if (requestId !== this.activeRequestId) return;
        if (mode === 'hint') {
          this.applyHintReply(result);
        } else {
          this.applyEngineReply(result);
        }
      });
    } catch {
      this.worker = null;
    }
  }

  public destroy(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private mount(): void {
    this.container.innerHTML = `
      <div class="ai-layout">
        <div class="ai-left card board-card">
          <div class="card-head-sm">
            <div class="toolbar-group">
              <label class="field-label" for="ai-level-select">Engine</label>
              <select id="ai-level-select" class="select-input select-sm">
                <option value="casual">Casual (~1100 · Depth 2)</option>
                <option value="club" selected>Club (~1500 · Depth 3)</option>
                <option value="tactician">Tactician (~1800 · Depth 4)</option>
                <option value="master">Master Search (~2000 · Depth 5)</option>
              </select>
              <select id="ai-side-select" class="select-input select-sm" aria-label="Play as color">
                <option value="w" selected>Play White</option>
                <option value="b">Play Black</option>
              </select>
            </div>
            <div class="toolbar-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="ai-heat-btn">Heatmap</button>
              <button type="button" class="btn btn-ghost btn-sm" id="ai-flip-btn">⇅</button>
              <button type="button" class="btn btn-primary btn-sm" id="ai-new-btn">New Game</button>
            </div>
          </div>

          <div id="ai-status-banner" class="drill-banner">Your move as White.</div>
          <div id="ai-board-mount" class="board-mount"></div>

          <div class="playback-bar">
            <button type="button" class="btn btn-ghost btn-sm" id="ai-undo-btn">↩ Undo</button>
            <button type="button" class="btn btn-ghost btn-sm" id="ai-hint-btn">Hint Move</button>
            <button type="button" class="btn btn-primary btn-sm" id="ai-lab-btn">Analyze Game in Board Lab →</button>
          </div>
        </div>

        <div class="ai-right">
          <div class="card glass-card">
            <div class="card-head-sm">
              <h3>Glass-Box Search Telemetry</h3>
              <span id="ai-think-pill" class="status-pill">Ready</span>
            </div>
            <div id="ai-win-bar" class="win-prob-strip"></div>
            <div id="ai-telemetry-grid" class="kpi-strip"></div>

            <div class="sub-head">Top-3 Candidate Moves Evaluated</div>
            <div id="ai-top-moves" class="candidate-list"></div>

            <div class="sub-head">PeSTO Evaluation Decomposition</div>
            <div id="ai-breakdown" class="breakdown-bars"></div>
          </div>

          <div class="card">
            <div class="card-head-sm">
              <h3>Game Score</h3>
              <span class="muted-hint" id="ai-ply-count">0 plies</span>
            </div>
            <div id="ai-moves-log" class="move-list"></div>
          </div>
        </div>
      </div>
    `;

    const levelSel = this.container.querySelector<HTMLSelectElement>('#ai-level-select')!;
    levelSel.addEventListener('change', () => {
      this.level = levelSel.value as EngineLevel;
    });

    const sideSel = this.container.querySelector<HTMLSelectElement>('#ai-side-select')!;
    sideSel.addEventListener('change', () => {
      this.humanSide = sideSel.value as 'w' | 'b';
      this.orientation = this.humanSide;
      this.startNewGame();
    });

    this.container.querySelector('#ai-heat-btn')?.addEventListener('click', () => {
      this.showHeatmap = !this.showHeatmap;
      this.render();
    });
    this.container.querySelector('#ai-flip-btn')?.addEventListener('click', () => {
      this.orientation = this.orientation === 'w' ? 'b' : 'w';
      this.render();
    });
    this.container.querySelector('#ai-new-btn')?.addEventListener('click', () => {
      this.startNewGame();
    });
    this.container.querySelector('#ai-undo-btn')?.addEventListener('click', () => {
      this.undoPair();
    });
    this.container.querySelector('#ai-hint-btn')?.addEventListener('click', () => {
      if (this.chess.isGameOver() || this.thinking) return;
      this.requestHintMove();
    });
    this.container.querySelector('#ai-lab-btn')?.addEventListener('click', () => {
      this.callbacks.onSendToBoardLab('Live Game vs Glass-Box Engine', this.chess.history());
    });

    this.render();
  }

  private startNewGame(): void {
    this.activeRequestId += 1; // Invalidate any in-flight search
    this.thinking = false;
    this.chess = new Chess();
    this.hintArrow = [];
    this.lastSearch = null;
    this.render();
    if (this.chess.turn() !== this.humanSide) {
      this.requestEngineMove();
    }
  }

  private undoPair(): void {
    if (this.thinking) return;
    if (this.chess.history().length === 0) return;
    this.chess.undo();
    if (this.chess.turn() !== this.humanSide && this.chess.history().length > 0) {
      this.chess.undo();
    }
    this.hintArrow = [];
    this.render();
  }

  private handleHumanMove(from: Square, to: Square, promotion?: string): boolean {
    if (this.thinking || this.chess.isGameOver()) return false;
    if (this.chess.turn() !== this.humanSide) return false;

    try {
      const m = this.chess.move({ from, to, promotion: promotion ?? 'q' });
      this.hintArrow = [];
      playMoveSfx(m.san);
      this.render();
      if (!this.chess.isGameOver()) {
        this.requestEngineMove();
      } else {
        sfx.play('gameEnd');
      }
      return true;
    } catch {
      return false;
    }
  }

  private requestEngineMove(): void {
    this.thinking = true;
    this.render();

    const fen = this.chess.fen();
    const historyMoves = this.chess.history();
    const requestId = this.nextRequestId++;
    this.activeRequestId = requestId;

    if (this.worker) {
      const payload: EngineWorkerRequest = {
        requestId,
        fen,
        level: this.level,
        mode: 'play',
        historyMoves
      };
      this.worker.postMessage(payload);
    } else {
      setTimeout(() => {
        if (requestId !== this.activeRequestId) return;
        const result = findBestMove(fen, { level: this.level, historyMoves });
        this.applyEngineReply(result);
      }, 30);
    }
  }

  private requestHintMove(): void {
    this.thinking = true;
    this.render();

    const fen = this.chess.fen();
    const historyMoves = this.chess.history();
    const requestId = this.nextRequestId++;
    this.activeRequestId = requestId;

    if (this.worker) {
      const payload: EngineWorkerRequest = {
        requestId,
        fen,
        level: 'club',
        mode: 'hint',
        historyMoves
      };
      this.worker.postMessage(payload);
    } else {
      setTimeout(() => {
        if (requestId !== this.activeRequestId) return;
        const result = findBestMove(fen, { level: 'club', maxDepth: 3, historyMoves });
        this.applyHintReply(result);
      }, 30);
    }
  }

  private applyHintReply(result: SearchResult): void {
    this.thinking = false;
    this.lastSearch = result;
    if (result.bestUci) {
      const from = result.bestUci.slice(0, 2) as Square;
      const to = result.bestUci.slice(2, 4) as Square;
      this.hintArrow = [{ from, to, color: '#f59e0b' }];
    }
    this.render();
  }

  private applyEngineReply(result: SearchResult): void {
    this.thinking = false;
    this.lastSearch = result;
    if (result.bestMove && !this.chess.isGameOver()) {
      try {
        const mv = this.chess.move(result.bestMove);
        playMoveSfx(mv.san);
        if (this.chess.isGameOver()) sfx.play('gameEnd');
      } catch {
        // Position changed before worker replied
      }
    }
    this.render();
  }

  private getGameStatusText(): string {
    if (this.chess.isCheckmate()) {
      const winner = this.chess.turn() === 'w' ? 'Black' : 'White';
      return `Checkmate! ${winner} wins.`;
    }
    if (this.chess.isStalemate()) return 'Draw by Stalemate.';
    if (this.chess.isThreefoldRepetition()) return 'Draw by Threefold Repetition.';
    if (this.chess.isInsufficientMaterial()) return 'Draw by Insufficient Material.';
    if (this.chess.isDraw()) return 'Game Drawn (50-move rule).';
    if (this.thinking) return `Glass-Box Engine (${this.level}) searching candidate trees...`;
    return `Your turn as ${this.humanSide === 'w' ? 'White' : 'Black'}${this.chess.inCheck() ? ' (Check!)' : ''}.`;
  }

  private render(): void {
    const historyVerbose = this.chess.history({ verbose: true });
    const last = historyVerbose.length > 0 ? historyVerbose[historyVerbose.length - 1] : null;
    const graph = this.showHeatmap ? analyzeBoardGraph(this.chess) : null;

    const heatBtn = this.container.querySelector<HTMLButtonElement>('#ai-heat-btn');
    heatBtn?.classList.toggle('active', this.showHeatmap);

    const statusBanner = this.container.querySelector<HTMLElement>('#ai-status-banner');
    if (statusBanner) {
      statusBanner.textContent = this.getGameStatusText();
      statusBanner.className = `drill-banner ${this.chess.isGameOver() ? 'ok' : ''}`;
    }

    const thinkPill = this.container.querySelector('#ai-think-pill');
    if (thinkPill) {
      thinkPill.textContent = this.thinking
        ? 'Searching...'
        : this.lastSearch?.fromBook
        ? 'Opening Book'
        : `Depth ${this.lastSearch?.depth ?? 0}`;
    }

    const boardMount = this.container.querySelector<HTMLElement>('#ai-board-mount');
    const boardOpts = {
      fen: this.chess.fen(),
      orientation: this.orientation,
      interactive: !this.thinking && !this.chess.isGameOver() && this.chess.turn() === this.humanSide,
      allowedColor: this.humanSide,
      lastMove: last ? { from: last.from, to: last.to } : null,
      overlayMode: this.showHeatmap ? ('heatmap' as const) : ('none' as const),
      graph,
      hintArrows: this.hintArrow,
      onMove: (from: Square, to: Square, promo?: string) =>
        this.handleHumanMove(from, to, promo)
    };
    if (!this.boardView && boardMount) {
      this.boardView = new ChessBoardView(boardMount, boardOpts);
    } else {
      this.boardView?.update(boardOpts);
    }

    // Eval breakdown & telemetry
    const evalNow = evaluateDetailed(this.chess);
    const cp = this.lastSearch ? this.lastSearch.evalCp : evalNow.totalCp;
    const winW = winProbabilityWhite(cp);

    const winBar = this.container.querySelector('#ai-win-bar');
    if (winBar) {
      winBar.innerHTML = `
        <div class="wdl-labels">
          <span>White Win ${winW.toFixed(1)}%</span>
          <strong>Eval ${formatCp(cp)}</strong>
          <span>Black Win ${(100 - winW).toFixed(1)}%</span>
        </div>
        <div class="wdl-bar">
          <div class="wdl-seg wdl-w" style="width:${winW.toFixed(1)}%"></div>
          <div class="wdl-seg wdl-b" style="width:${(100 - winW).toFixed(1)}%"></div>
        </div>
      `;
    }

    const telGrid = this.container.querySelector('#ai-telemetry-grid');
    if (telGrid) {
      const s = this.lastSearch;
      telGrid.innerHTML = `
        <div class="kpi-card">
          <span class="kpi-label">Search Depth</span>
          <strong class="kpi-val">${s ? `${s.depth} ply` : '—'}</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Nodes Evaluated</span>
          <strong class="kpi-val">${s ? s.nodes.toLocaleString() : '—'}</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Beta Cutoffs</span>
          <strong class="kpi-val">${s ? `${s.cutoffs.toLocaleString()} (${s.pruningEfficiencyPct}%)` : '—'}</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Speed / Time</span>
          <strong class="kpi-val">${s ? `${(s.nps / 1000).toFixed(1)}k/s · ${s.elapsedMs}ms` : '—'}</strong>
        </div>
      `;
    }

    const topMount = this.container.querySelector('#ai-top-moves');
    if (topMount) {
      const top = this.lastSearch?.topMoves ?? [];
      topMount.innerHTML =
        top.length === 0
          ? `<div class="muted-hint">Make your first move to inspect the engine's candidate tree.</div>`
          : top
              .map(
                (cand, idx) => `
              <div class="cand-row">
                <span class="cand-rank">#${idx + 1}</span>
                <strong class="cand-san">${cand.san}</strong>
                <span class="eval-badge ${cand.cp >= 0 ? 'pos' : 'neg'}">${formatCp(cand.cp)}</span>
              </div>
            `
              )
              .join('');
    }

    const bdMount = this.container.querySelector('#ai-breakdown');
    if (bdMount) {
      const rows = [
        { label: 'Material', val: evalNow.material, scale: 600 },
        { label: 'Piece-Square', val: evalNow.position, scale: 180 },
        { label: 'Pawn Structure', val: evalNow.pawns, scale: 150 },
        { label: 'Mobility/Tempo', val: evalNow.mobility, scale: 80 },
        { label: 'King Safety', val: evalNow.kingSafety, scale: 80 }
      ];
      bdMount.innerHTML = rows
        .map((r) => {
          const pct = Math.min(50, Math.round((Math.abs(r.val) / r.scale) * 50));
          const left = r.val >= 0 ? 50 : 50 - pct;
          const cls = r.val >= 0 ? 'pos' : 'neg';
          return `
            <div class="bd-row">
              <span class="bd-label">${r.label}</span>
              <div class="bd-track">
                <div class="bd-center"></div>
                <div class="bd-fill ${cls}" style="left:${left}%;width:${pct}%"></div>
              </div>
              <span class="bd-val">${r.val > 0 ? '+' : ''}${r.val}</span>
            </div>
          `;
        })
        .join('');
    }

    const plyCount = this.container.querySelector('#ai-ply-count');
    if (plyCount) plyCount.textContent = `${historyVerbose.length} plies`;

    const logEl = this.container.querySelector('#ai-moves-log');
    if (logEl) {
      if (historyVerbose.length === 0) {
        logEl.innerHTML = `<span class="muted-hint">No moves played yet.</span>`;
      } else {
        const pairs: string[] = [];
        for (let i = 0; i < historyVerbose.length; i += 2) {
          const n = Math.floor(i / 2) + 1;
          pairs.push(
            `<span class="move-pair"><span class="move-num">${n}.</span> <span class="move-chip">${historyVerbose[i].san}</span> ${historyVerbose[i + 1] ? `<span class="move-chip">${historyVerbose[i + 1].san}</span>` : ''}</span>`
          );
        }
        logEl.innerHTML = pairs.join('');
      }
    }
  }
}
