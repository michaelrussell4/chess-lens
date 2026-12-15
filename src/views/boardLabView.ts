import { Chess, type Square } from 'chess.js';
import { playMoveSfx } from '../audio/sfx';
import {
  renderNetworkGraph,
  renderTelemetryChart,
  renderWdlBar,
  type NetworkEdgeFilter,
  type TelemetryMetric
} from '../analytics/charts';
import { computeGameTelemetry, type PlyTelemetry } from '../analytics/telemetry';
import { ChessBoardView, type BoardOverlayMode } from '../chess/boardView';
import { MASTER_GAMES } from '../data/games';
import {
  fetchOnlinePlayerGames,
  type OnlinePlatform,
  type PlayerScoutSummary
} from '../data/onlineGames';
import { formatCp } from '../engine/eval';

export class BoardLabView {
  private container: HTMLElement;
  private series: PlyTelemetry[] = [];
  private activePly = 0;
  private selectedGameId = MASTER_GAMES[0].id;
  private customTitle: string | null = null;
  private overlayMode: BoardOverlayMode = 'both';
  private metric: TelemetryMetric = 'winProbWhite';
  private orientation: 'w' | 'b' = 'w';
  private selectedSquare: Square | null = null;
  private hoverSquare: Square | null = null;
  private showNumbers = true;
  private networkFilter: NetworkEdgeFilter = 'tactical';

  private boardView: ChessBoardView | null = null;
  private boardMount: HTMLElement | null = null;
  private chartMount: HTMLElement | null = null;
  private networkMount: HTMLElement | null = null;
  private kpiMount: HTMLElement | null = null;
  private movesMount: HTMLElement | null = null;
  private alertsMount: HTMLElement | null = null;
  private statusMount: HTMLElement | null = null;
  private importPanel: HTMLElement | null = null;
  private importError: HTMLElement | null = null;
  private onlinePanel: HTMLElement | null = null;
  private onlinePlatform: OnlinePlatform = 'lichess';
  private onlineLoading = false;
  private onlineError: string | null = null;
  private onlineSummary: PlayerScoutSummary | null = null;
  private mounted = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.loadMasterGame(MASTER_GAMES[0].id, MASTER_GAMES[0].defaultPly);
    this.mount();
    window.addEventListener('keydown', this.handleKeydown);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeydown);
  }

  private handleKeydown = (e: KeyboardEvent): void => {
    if (this.container.hidden) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.goToPly(this.activePly - 1, true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.goToPly(this.activePly + 1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      this.goToPly(0, false);
    } else if (e.key === 'End') {
      e.preventDefault();
      this.goToPly(this.series.length - 1, false);
    }
  };

  public loadMasterGame(gameId: string, initialPly?: number): void {
    const game = MASTER_GAMES.find((g) => g.id === gameId) ?? MASTER_GAMES[0];
    this.selectedGameId = game.id;
    this.customTitle = null;
    const { series } = computeGameTelemetry(game.pgn);
    this.series = series;
    const targetPly = initialPly ?? game.defaultPly;
    this.activePly = Math.max(0, Math.min(series.length - 1, targetPly));
    this.selectedSquare = null;
    this.hoverSquare = null;
    if (this.mounted) this.refreshAll();
  }

  public loadCustomMoves(title: string, moves: string[]): void {
    this.customTitle = title;
    const { series } = computeGameTelemetry(moves);
    this.series = series;
    this.activePly = series.length - 1;
    this.selectedSquare = null;
    this.hoverSquare = null;
    if (this.mounted) this.refreshAll();
  }

  public loadPgnOrFen(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return 'Paste a PGN game or FEN string first.';

    // Try FEN first if it looks like 4+ space-separated segments containing slashes
    if (trimmed.split('/').length === 8 && !trimmed.includes('1.')) {
      try {
        const chess = new Chess(trimmed);
        const { series } = computeGameTelemetry([]);
        // Build single snapshot from arbitrary FEN
        const { computePositionSnapshot } = awaitFreeImportHack();
        const snap = computePositionSnapshot(chess, 0, 'FEN Position', null, null, 50);
        this.series = [snap ?? series[0]];
        this.activePly = 0;
        this.customTitle = 'Custom FEN Position';
        this.selectedSquare = null;
        this.refreshAll();
        return null;
      } catch {
        // Fall through to PGN parse
      }
    }

    try {
      const { series } = computeGameTelemetry(trimmed);
      this.series = series;
      this.activePly = Math.min(series.length - 1, Math.max(0, series.length - 1));
      this.customTitle = 'Imported PGN Game';
      this.selectedSquare = null;
      this.refreshAll();
      return null;
    } catch {
      return 'Could not parse input as valid PGN or FEN.';
    }
  }

  private goToPly(nextPly: number, withAudio = false): void {
    const clamped = Math.max(0, Math.min(this.series.length - 1, nextPly));
    if (clamped === this.activePly) return;
    this.activePly = clamped;
    this.selectedSquare = null;
    this.hoverSquare = null;
    if (withAudio && this.series[clamped].san !== 'Start') {
      playMoveSfx(this.series[clamped].san);
    }
    this.refreshDynamic();
  }

  private mount(): void {
    this.container.innerHTML = `
      <div class="lab-toolbar card">
        <div class="toolbar-group">
          <label class="field-label" for="lab-game-select">Dataset</label>
          <select id="lab-game-select" class="select-input">
            ${MASTER_GAMES.map(
              (g) => `<option value="${g.id}">${g.title}</option>`
            ).join('')}
            <option value="__custom__" hidden>Custom Game / Line</option>
          </select>
        </div>

        <div class="toolbar-group">
          <span class="field-label">Overlay</span>
          <div class="segmented" id="lab-overlay-seg" role="group" aria-label="Board overlay mode">
            <button type="button" class="seg-btn" data-mode="both">Heatmap + Vectors</button>
            <button type="button" class="seg-btn" data-mode="heatmap">Heatmap</button>
            <button type="button" class="seg-btn" data-mode="vectors">Vectors</button>
            <button type="button" class="seg-btn" data-mode="none">Clean</button>
          </div>
        </div>

        <div class="toolbar-actions">
          <button type="button" class="btn btn-ghost btn-sm" id="lab-nums-btn" title="Toggle numeric square control deltas"># Numbers</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lab-flip-btn" title="Flip chessboard">⇅ Flip</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lab-online-btn" title="Pull games directly from Lichess or Chess.com">☁ Lichess / Chess.com</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lab-import-btn">⇩ Paste PGN / FEN</button>
        </div>
      </div>

      <div id="lab-online-panel" class="card online-panel" hidden>
        <div class="online-controls">
          <div class="segmented" id="lab-online-platform" role="group" aria-label="Chess platform">
            <button type="button" class="seg-btn active" data-plat="lichess">Lichess</button>
            <button type="button" class="seg-btn" data-plat="chesscom">Chess.com</button>
          </div>
          <input type="text" id="lab-online-user" class="text-input online-user-input" placeholder="Username (e.g. DrNykterstein)" />
          <button type="button" class="btn btn-primary btn-sm" id="lab-online-fetch">Fetch Recent Games</button>
          <div class="online-presets">
            <span class="muted-hint">Try:</span>
            <button type="button" class="filter-chip" data-try-plat="lichess" data-try-user="DrNykterstein">DrNykterstein (Lichess)</button>
            <button type="button" class="filter-chip" data-try-plat="chesscom" data-try-user="hikaru">hikaru (Chess.com)</button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="lab-online-close" style="margin-left:auto">Close</button>
        </div>
        <div id="lab-online-status" class="muted-hint" hidden></div>
        <div id="lab-online-results" hidden></div>
      </div>

      <div id="lab-import-panel" class="card import-panel" hidden>
        <div class="import-row">
          <textarea id="lab-import-text" class="text-area" rows="2" placeholder="Paste any PGN moves (e.g. 1. e4 e5 2. Nf3 Nc6...) or a FEN string..."></textarea>
          <div class="import-btns">
            <button type="button" class="btn btn-primary btn-sm" id="lab-import-load">Analyze</button>
            <button type="button" class="btn btn-ghost btn-sm" id="lab-import-cancel">Close</button>
          </div>
        </div>
        <div id="lab-import-err" class="error-text" hidden></div>
      </div>

      <div class="lab-grid">
        <div class="lab-left">
          <div class="card board-card">
            <div class="board-status-row" id="lab-board-status"></div>
            <div id="lab-board-mount" class="board-mount"></div>
            <div class="playback-bar">
              <button type="button" class="btn btn-ghost btn-sm" id="lab-first" title="Start (Home)">⏮</button>
              <button type="button" class="btn btn-ghost btn-sm" id="lab-prev" title="Previous Move (←)">◀</button>
              <input type="range" id="lab-ply-slider" class="ply-slider" min="0" max="1" value="0" aria-label="Game ply scrubber"/>
              <button type="button" class="btn btn-ghost btn-sm" id="lab-next" title="Next Move (→)">▶</button>
              <button type="button" class="btn btn-ghost btn-sm" id="lab-last" title="End (End)">⏭</button>
            </div>
            <div class="overlay-legend" id="lab-overlay-legend">
              <span class="leg-item"><span class="swatch sw-green"></span>White Control / Defense</span>
              <span class="leg-item"><span class="swatch sw-red"></span>Black Control / Attack</span>
              <span class="leg-item"><span class="swatch sw-cyan"></span>Center Rays</span>
              <span class="leg-item"><span class="swatch sw-amber"></span>Contested</span>
              <span class="leg-item"><span class="swatch sw-violet"></span>Pin / X-Ray</span>
            </div>
          </div>

          <div class="card move-list-card">
            <div class="card-head-sm">
              <h3>Move Timeline</h3>
              <span class="muted-hint">← / → arrow keys</span>
            </div>
            <div id="lab-moves-mount" class="move-list"></div>
          </div>
        </div>

        <div class="lab-right">
          <div id="lab-kpi-mount" class="kpi-strip"></div>

          <div class="card">
            <div class="card-head-sm">
              <h3>Win Probability &amp; Positional Telemetry</h3>
              <select id="lab-metric-select" class="select-input select-sm" aria-label="Telemetry metric">
                <option value="winProbWhite">Win Probability %</option>
                <option value="evalCp">PeSTO Eval (cp)</option>
                <option value="centerControlDiff">Center 4 Control (Δ)</option>
                <option value="mobilityDiff">Legal Mobility (Δ)</option>
                <option value="materialDiff">Material Balance (Δ)</option>
              </select>
            </div>
            <div id="lab-chart-mount" class="chart-box"></div>
          </div>

          <div class="card">
            <div class="card-head-sm">
              <div>
                <h3>Piece Interaction Graph</h3>
                <span class="muted-hint" id="lab-net-subtitle">Click or hover a piece node to filter board vectors</span>
              </div>
              <div class="segmented" id="lab-net-filter-seg" role="group" aria-label="Network edge filter">
                <button type="button" class="seg-btn active" data-net-filter="tactical">Tactical</button>
                <button type="button" class="seg-btn" data-net-filter="all">+ Defenses</button>
              </div>
            </div>
            <div id="lab-network-mount" class="chart-box"></div>
            <div id="lab-alerts-mount" class="alerts-strip"></div>
          </div>
        </div>
      </div>
    `;

    this.boardMount = this.container.querySelector('#lab-board-mount');
    this.chartMount = this.container.querySelector('#lab-chart-mount');
    this.networkMount = this.container.querySelector('#lab-network-mount');
    this.kpiMount = this.container.querySelector('#lab-kpi-mount');
    this.movesMount = this.container.querySelector('#lab-moves-mount');
    this.alertsMount = this.container.querySelector('#lab-alerts-mount');
    this.statusMount = this.container.querySelector('#lab-board-status');
    this.importPanel = this.container.querySelector('#lab-import-panel');
    this.importError = this.container.querySelector('#lab-import-err');
    this.onlinePanel = this.container.querySelector('#lab-online-panel');

    const gameSel = this.container.querySelector<HTMLSelectElement>('#lab-game-select')!;
    gameSel.addEventListener('change', () => {
      if (gameSel.value !== '__custom__') {
        this.loadMasterGame(gameSel.value);
      }
    });

    this.container.querySelectorAll<HTMLButtonElement>('#lab-overlay-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.overlayMode = (btn.dataset.mode as BoardOverlayMode) ?? 'both';
        this.refreshDynamic();
      });
    });

    this.container.querySelector('#lab-nums-btn')?.addEventListener('click', () => {
      this.showNumbers = !this.showNumbers;
      this.refreshDynamic();
    });

    this.container.querySelector('#lab-flip-btn')?.addEventListener('click', () => {
      this.orientation = this.orientation === 'w' ? 'b' : 'w';
      this.refreshDynamic();
    });

    const setDrawer = (drawer: 'none' | 'online' | 'import'): void => {
      if (this.onlinePanel) this.onlinePanel.hidden = drawer !== 'online';
      if (this.importPanel) this.importPanel.hidden = drawer !== 'import';
      this.container.querySelector('#lab-online-btn')?.classList.toggle('active', drawer === 'online');
      this.container.querySelector('#lab-import-btn')?.classList.toggle('active', drawer === 'import');
      if (drawer === 'online') {
        this.container.querySelector<HTMLInputElement>('#lab-online-user')?.focus();
      } else if (drawer === 'import') {
        this.container.querySelector<HTMLTextAreaElement>('#lab-import-text')?.focus();
      }
    };

    this.container.querySelector('#lab-import-btn')?.addEventListener('click', () => {
      const next = this.importPanel?.hidden ? 'import' : 'none';
      setDrawer(next);
    });
    this.container.querySelector('#lab-import-cancel')?.addEventListener('click', () => {
      setDrawer('none');
    });
    this.container.querySelector('#lab-online-btn')?.addEventListener('click', () => {
      const next = this.onlinePanel?.hidden ? 'online' : 'none';
      setDrawer(next);
    });
    this.container.querySelector('#lab-online-close')?.addEventListener('click', () => {
      setDrawer('none');
    });
    this.container.querySelectorAll<HTMLButtonElement>('#lab-online-platform .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onlinePlatform = (btn.dataset.plat as OnlinePlatform) ?? 'lichess';
        this.container.querySelectorAll('#lab-online-platform .seg-btn').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        const inp = this.container.querySelector<HTMLInputElement>('#lab-online-user');
        if (inp) {
          inp.placeholder =
            this.onlinePlatform === 'lichess'
              ? 'Username (e.g. DrNykterstein)'
              : 'Username (e.g. hikaru)';
        }
      });
    });
    this.container.querySelector('#lab-online-fetch')?.addEventListener('click', () => {
      const user = this.container.querySelector<HTMLInputElement>('#lab-online-user')?.value ?? '';
      void this.runOnlineScout(this.onlinePlatform, user);
    });
    this.container.querySelector<HTMLInputElement>('#lab-online-user')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const user = (e.target as HTMLInputElement).value;
        void this.runOnlineScout(this.onlinePlatform, user);
      }
    });
    this.container.querySelectorAll<HTMLButtonElement>('[data-try-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const plat = (btn.dataset.tryPlat as OnlinePlatform) ?? 'lichess';
        const user = btn.dataset.tryUser ?? '';
        this.onlinePlatform = plat;
        this.container.querySelectorAll<HTMLButtonElement>('#lab-online-platform .seg-btn').forEach((b) =>
          b.classList.toggle('active', b.dataset.plat === plat)
        );
        const inp = this.container.querySelector<HTMLInputElement>('#lab-online-user');
        if (inp) inp.value = user;
        void this.runOnlineScout(plat, user);
      });
    });
    this.container.querySelector('#lab-import-load')?.addEventListener('click', () => {
      const txt = this.container.querySelector<HTMLTextAreaElement>('#lab-import-text')?.value ?? '';
      const err = this.loadPgnOrFen(txt);
      if (this.importError) {
        this.importError.hidden = !err;
        this.importError.textContent = err ?? '';
      }
      if (!err && this.importPanel) {
        this.importPanel.hidden = true;
        this.container.querySelector('#lab-import-btn')?.classList.remove('active');
      }
    });

    this.container.querySelectorAll<HTMLButtonElement>('#lab-net-filter-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.networkFilter = (btn.dataset.netFilter as NetworkEdgeFilter) ?? 'tactical';
        this.refreshNetwork();
      });
    });

    this.container.querySelector('#lab-first')?.addEventListener('click', () => this.goToPly(0));
    this.container.querySelector('#lab-prev')?.addEventListener('click', () => this.goToPly(this.activePly - 1, true));
    this.container.querySelector('#lab-next')?.addEventListener('click', () => this.goToPly(this.activePly + 1, true));
    this.container.querySelector('#lab-last')?.addEventListener('click', () => this.goToPly(this.series.length - 1));

    const slider = this.container.querySelector<HTMLInputElement>('#lab-ply-slider')!;
    slider.addEventListener('input', () => {
      this.goToPly(Number(slider.value), false);
    });

    const metricSel = this.container.querySelector<HTMLSelectElement>('#lab-metric-select')!;
    metricSel.addEventListener('change', () => {
      this.metric = metricSel.value as TelemetryMetric;
      this.refreshChart();
    });

    this.mounted = true;
    this.refreshAll();
  }

  private refreshAll(): void {
    const gameSel = this.container.querySelector<HTMLSelectElement>('#lab-game-select');
    if (gameSel) {
      const customOpt = gameSel.querySelector<HTMLOptionElement>('option[value="__custom__"]');
      if (this.customTitle && customOpt) {
        customOpt.hidden = false;
        customOpt.textContent = this.customTitle;
        gameSel.value = '__custom__';
      } else {
        if (customOpt) customOpt.hidden = true;
        gameSel.value = this.selectedGameId;
      }
    }

    const slider = this.container.querySelector<HTMLInputElement>('#lab-ply-slider');
    if (slider) {
      slider.max = String(Math.max(0, this.series.length - 1));
    }

    this.refreshDynamic();
  }

  private refreshDynamic(): void {
    const snap = this.series[this.activePly];
    if (!snap) return;

    // Overlay toggle active buttons
    this.container.querySelectorAll<HTMLButtonElement>('#lab-overlay-seg .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === this.overlayMode);
    });
    const numsBtn = this.container.querySelector<HTMLButtonElement>('#lab-nums-btn');
    if (numsBtn) {
      numsBtn.classList.toggle('active', this.showNumbers);
      numsBtn.style.display = this.overlayMode === 'heatmap' || this.overlayMode === 'both' ? '' : 'none';
    }

    const slider = this.container.querySelector<HTMLInputElement>('#lab-ply-slider');
    if (slider) slider.value = String(this.activePly);

    // Status strip above board
    if (this.statusMount) {
      const gameObj = this.customTitle
        ? null
        : MASTER_GAMES.find((g) => g.id === this.selectedGameId);
      const badgeTitle = this.customTitle ?? (gameObj ? `${gameObj.eco} · ${gameObj.opening}` : '');
      const moveLabel = snap.ply === 0 ? 'Initial Position' : `Ply ${snap.ply}: ${snap.san}`;
      this.statusMount.innerHTML = `
        <span class="status-pill">${badgeTitle}</span>
        <span class="status-move">${moveLabel}</span>
        <span class="eval-badge ${snap.evalCp >= 0 ? 'pos' : 'neg'}">${formatCp(snap.evalCp)}</span>
      `;
    }

    // Board update
    const focus = this.hoverSquare ?? this.selectedSquare;
    const boardOpts = {
      fen: snap.fen,
      orientation: this.orientation,
      interactive: false,
      lastMove: snap.from && snap.to ? { from: snap.from, to: snap.to } : null,
      overlayMode: this.overlayMode,
      graph: snap.graph,
      focusSquare: focus,
      showHeatmapNumbers: this.showNumbers,
      onSquareSelect: (sq: Square | null) => {
        this.selectedSquare = sq;
        this.hoverSquare = null;
        this.refreshNetworkAndBoardHighlight();
      }
    };

    if (!this.boardView && this.boardMount) {
      this.boardView = new ChessBoardView(this.boardMount, boardOpts);
    } else {
      this.boardView?.update(boardOpts);
    }

    // KPI Strip
    if (this.kpiMount) {
      const g = snap.graph;
      const wp = snap.winProbWhite;
      this.kpiMount.innerHTML = `
        <div class="kpi-card">
          <span class="kpi-label">Win Prob (W/B)</span>
          <strong class="kpi-val">${wp.toFixed(0)}% / ${(100 - wp).toFixed(0)}%</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Center 4 Control</span>
          <strong class="kpi-val ${g.zones.center4.delta >= 0 ? 'pos' : 'neg'}">${g.zones.center4.delta > 0 ? '+' : ''}${g.zones.center4.delta} <small>(${g.zones.center4.white}:${g.zones.center4.black})</small></strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Mobility (W/B)</span>
          <strong class="kpi-val">${g.mobility.white} vs ${g.mobility.black}</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Hanging Targets</span>
          <strong class="kpi-val ${g.hangingPieces.length > 0 ? 'warn' : ''}">${g.hangingPieces.length}</strong>
        </div>
      `;
    }

    this.refreshChart();
    this.refreshNetwork();
    this.refreshMoveList();
  }

  private refreshChart(): void {
    if (!this.chartMount) return;
    renderTelemetryChart(
      this.chartMount,
      this.series,
      this.activePly,
      this.metric,
      (ply) => this.goToPly(ply, true)
    );
  }

  private refreshNetworkAndBoardHighlight(): void {
    const snap = this.series[this.activePly];
    if (!snap) return;
    this.boardView?.update({ focusSquare: this.hoverSquare ?? this.selectedSquare });
    this.refreshNetwork();
  }

  private refreshNetwork(): void {
    const snap = this.series[this.activePly];
    if (!snap || !this.networkMount || !this.alertsMount) return;
    const focus = this.hoverSquare ?? this.selectedSquare;

    renderNetworkGraph(
      this.networkMount,
      snap.graph,
      focus,
      (sq) => {
        this.hoverSquare = sq;
        this.boardView?.update({ focusSquare: sq ?? this.selectedSquare });
      },
      (sq) => {
        this.selectedSquare = this.selectedSquare === sq ? null : sq;
        this.hoverSquare = null;
        this.refreshNetworkAndBoardHighlight();
      },
      this.networkFilter
    );

    this.container.querySelectorAll<HTMLButtonElement>('#lab-net-filter-seg .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.netFilter === this.networkFilter);
    });

    const subtitle = this.container.querySelector('#lab-net-subtitle');
    if (subtitle) {
      if (focus) {
        const node = snap.graph.nodes.find((n) => n.square === focus);
        subtitle.textContent = node
          ? `Focused ${node.color === 'w' ? 'White' : 'Black'} ${node.type.toUpperCase()}@${node.square} · Centrality ${node.centrality}`
          : `Focused ${focus}`;
      } else {
        subtitle.textContent = 'Click or hover a piece node to filter board vectors';
      }
    }

    const alerts: string[] = [];
    for (const hp of snap.graph.hangingPieces.slice(0, 4)) {
      alerts.push(
        `<span class="alert-chip danger">Hanging: ${hp.color === 'w' ? 'W' : 'B'}${hp.type.toUpperCase()}@${hp.square}</span>`
      );
    }
    for (const ov of snap.graph.overloadedPieces.slice(0, 3)) {
      alerts.push(
        `<span class="alert-chip warn">Overloaded: ${ov.color === 'w' ? 'W' : 'B'}${ov.type.toUpperCase()}@${ov.square}</span>`
      );
    }
    const xrays = snap.graph.edges.filter((e) => e.kind === 'xray').slice(0, 3);
    for (const xr of xrays) {
      alerts.push(
        `<span class="alert-chip violet">Pin / X-Ray: ${xr.from} → ${xr.via} → ${xr.to}</span>`
      );
    }
    if (alerts.length === 0) {
      alerts.push(`<span class="alert-chip neutral">No hanging or overloaded pieces detected.</span>`);
    }
    this.alertsMount.innerHTML = alerts.join('');
  }

  private refreshMoveList(): void {
    if (!this.movesMount) return;
    if (this.series.length <= 1) {
      this.movesMount.innerHTML = `<span class="muted-hint">Single static FEN position loaded.</span>`;
      return;
    }

    const items: string[] = [];
    for (let i = 1; i < this.series.length; i += 2) {
      const moveNum = Math.ceil(i / 2);
      const w = this.series[i];
      const b = this.series[i + 1];
      const wCls = w.ply === this.activePly ? 'move-chip active' : 'move-chip';
      const bCls = b && b.ply === this.activePly ? 'move-chip active' : 'move-chip';
      items.push(`<span class="move-pair">
        <span class="move-num">${moveNum}.</span>
        <button type="button" class="${wCls}" data-ply="${w.ply}">${w.san}</button>
        ${b ? `<button type="button" class="${bCls}" data-ply="${b.ply}">${b.san}</button>` : ''}
      </span>`);
    }
    this.movesMount.innerHTML = items.join('');
    this.movesMount.querySelectorAll<HTMLButtonElement>('.move-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ply = Number(btn.dataset.ply);
        if (!Number.isNaN(ply)) this.goToPly(ply, true);
      });
    });

    const activeEl = this.movesMount.querySelector<HTMLElement>('.move-chip.active');
    activeEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private async runOnlineScout(platform: OnlinePlatform, username: string): Promise<void> {
    this.onlineLoading = true;
    this.onlineError = null;
    this.renderOnlineScout();
    try {
      this.onlineSummary = await fetchOnlinePlayerGames(platform, username, 15);
      this.onlineError = null;
    } catch (err) {
      this.onlineError = err instanceof Error ? err.message : 'Failed to fetch online games.';
    } finally {
      this.onlineLoading = false;
      this.renderOnlineScout();
    }
  }

  private renderOnlineScout(): void {
    const statusEl = this.container.querySelector<HTMLElement>('#lab-online-status');
    const resultsEl = this.container.querySelector<HTMLElement>('#lab-online-results');
    const fetchBtn = this.container.querySelector<HTMLButtonElement>('#lab-online-fetch');
    if (fetchBtn) fetchBtn.disabled = this.onlineLoading;

    if (statusEl) {
      if (this.onlineLoading) {
        statusEl.hidden = false;
        statusEl.className = 'muted-hint';
        statusEl.textContent = `Fetching recent standard games from ${this.onlinePlatform === 'lichess' ? 'Lichess' : 'Chess.com'}...`;
      } else if (this.onlineError) {
        statusEl.hidden = false;
        statusEl.className = 'error-text';
        statusEl.textContent = this.onlineError;
      } else {
        statusEl.hidden = true;
        statusEl.textContent = '';
      }
    }

    if (!resultsEl) return;
    if (!this.onlineSummary || this.onlineError) {
      resultsEl.hidden = true;
      resultsEl.innerHTML = '';
      return;
    }

    const s = this.onlineSummary;
    const platLabel = s.platform === 'lichess' ? 'Lichess' : 'Chess.com';
    const esc = (v: string) =>
      v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

    resultsEl.hidden = false;
    resultsEl.innerHTML = `
      <div class="online-summary">
        <div class="online-sum-stat">
          <span><strong>${esc(s.username)}</strong> (${platLabel} · ${s.games.length} recent)</span>
          <div class="wdl-labels">
            <span>W ${s.winPct}% (${s.wins})</span>
            <span>D ${s.drawPct}% (${s.draws})</span>
            <span>L ${s.lossPct}% (${s.losses})</span>
          </div>
          ${renderWdlBar(s.winPct, s.drawPct, s.lossPct)}
        </div>
        <div class="online-sum-stat">
          <span class="kpi-label">Avg Opponent Elo</span>
          <strong>${s.avgOpponentRating ? s.avgOpponentRating : '—'}</strong>
          <span class="muted-hint">Click any game below to analyze</span>
        </div>
        <div class="online-sum-stat">
          <span class="kpi-label">Top Openings</span>
          <div class="online-openings-chips">
            ${s.topOpenings
              .map((o) => `<span class="eco-tag">${esc(o.name)} (${o.count})</span>`)
              .join('')}
          </div>
        </div>
      </div>
      <div class="online-games-list" style="margin-top:7px">
        ${s.games
          .map(
            (g, idx) => `
          <button type="button" class="online-game-item" data-og-idx="${idx}">
            <div class="online-game-top">
              <span><strong>${esc(g.whiteName)}</strong>${g.whiteRating ? ` (${g.whiteRating})` : ''} vs <strong>${esc(g.blackName)}</strong>${g.blackRating ? ` (${g.blackRating})` : ''}</span>
              <span class="online-res-badge ${g.playerResult}">${g.playerResult} · ${g.resultLabel}</span>
            </div>
            <div class="online-game-sub">
              <span>${esc(g.opening)}</span>
              <span>${g.speed}${typeof g.accuracy === 'number' ? ` · ${g.accuracy.toFixed(0)}% acc` : ''} · ${g.dateLabel}</span>
            </div>
          </button>
        `
          )
          .join('')}
      </div>
    `;

    resultsEl.querySelectorAll<HTMLButtonElement>('[data-og-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.ogIdx);
        const game = s.games[idx];
        if (!game) return;
        try {
          const { series, biggestTurningPoint } = computeGameTelemetry(game.pgn);
          this.series = series;
          this.orientation = game.playerColor;
          this.activePly =
            biggestTurningPoint && biggestTurningPoint.swing >= 6
              ? biggestTurningPoint.ply
              : series.length - 1;
          this.customTitle = `${platLabel}: ${game.whiteName} vs ${game.blackName}`;
          this.selectedSquare = null;
          this.hoverSquare = null;
          if (this.onlinePanel) this.onlinePanel.hidden = true;
          this.container.querySelector('#lab-online-btn')?.classList.remove('active');
          this.refreshAll();
        } catch {
          if (statusEl) {
            statusEl.hidden = false;
            statusEl.className = 'error-text';
            statusEl.textContent = 'Could not parse PGN for this game.';
          }
        }
      });
    });
  }
}

// Helper avoids circular runtime issue while still supporting direct FEN snapshots
import { computePositionSnapshot } from '../analytics/telemetry';
function awaitFreeImportHack() {
  return { computePositionSnapshot };
}
