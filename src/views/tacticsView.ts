import { Chess, type Square } from 'chess.js';
import { playMoveSfx, sfx } from '../audio/sfx';
import { analyzeBoardGraph } from '../analytics/boardGraph';
import { renderRadarChart } from '../analytics/charts';
import { ChessBoardView, type BoardHintArrow } from '../chess/boardView';
import {
  TACTICAL_MOTIFS,
  TACTICAL_PUZZLES,
  type TacticalMotif,
  type TacticalPuzzle
} from '../data/tactics';

const STATS_STORAGE_KEY = 'chess_lens_tactics_stats_v1';

interface MotifStats {
  attempts: number;
  solvedClean: number;
}

type TacticsStatsMap = Record<TacticalMotif, MotifStats>;

function loadStats(): TacticsStatsMap {
  const base: TacticsStatsMap = {
    Fork: { attempts: 0, solvedClean: 0 },
    Pin: { attempts: 0, solvedClean: 0 },
    Skewer: { attempts: 0, solvedClean: 0 },
    'Discovered Attack': { attempts: 0, solvedClean: 0 },
    'Back-Rank Mate': { attempts: 0, solvedClean: 0 },
    'Mate in 2': { attempts: 0, solvedClean: 0 }
  };
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<TacticsStatsMap>;
    for (const m of TACTICAL_MOTIFS) {
      if (parsed[m]) base[m] = parsed[m]!;
    }
  } catch {
    // Ignore storage issues
  }
  return base;
}

function saveStats(stats: TacticsStatsMap): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
}

export class TacticsView {
  private container: HTMLElement;
  private motifFilter: TacticalMotif | 'All' = 'All';
  private puzzleIdx = 0;
  private stepIdx = 0;
  private currentFen = '';
  private lastMove: { from: Square; to: Square } | null = null;
  private status: 'solving' | 'solved' | 'failed' = 'solving';
  private usedHintOrMistake = false;
  private hintActive = false;
  private showGraphVectors = false;
  private feedbackText = 'Find the winning tactic for White.';
  private stats: TacticsStatsMap = loadStats();
  private streak = 0;

  private boardView: ChessBoardView | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.resetCurrentPuzzle(false);
    this.mount();
  }

  private getFilteredPuzzles(): TacticalPuzzle[] {
    return this.motifFilter === 'All'
      ? TACTICAL_PUZZLES
      : TACTICAL_PUZZLES.filter((p) => p.motif === this.motifFilter);
  }

  private getActivePuzzle(): TacticalPuzzle {
    const list = this.getFilteredPuzzles();
    return list[this.puzzleIdx % list.length];
  }

  private resetCurrentPuzzle(playSfxFlag = false): void {
    const p = this.getActivePuzzle();
    this.stepIdx = 0;
    this.currentFen = p.fen;
    this.lastMove = null;
    this.status = 'solving';
    this.usedHintOrMistake = false;
    this.hintActive = false;
    this.feedbackText = `White to move · Motif: ${p.motif} (Est. ${p.rating})`;
    if (playSfxFlag) sfx.play('move');
  }

  private mount(): void {
    this.container.innerHTML = `
      <div class="tactics-layout">
        <div class="tactics-left card board-card">
          <div class="card-head-sm">
            <div>
              <h3 id="tac-title">Tactics Trainer</h3>
              <span class="muted-hint" id="tac-meta"></span>
            </div>
            <div class="toolbar-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="tac-vec-btn">Graph Vectors</button>
              <button type="button" class="btn btn-ghost btn-sm" id="tac-hint-btn">Graph Hint</button>
              <button type="button" class="btn btn-primary btn-sm" id="tac-next-btn">Next Puzzle →</button>
            </div>
          </div>

          <div id="tac-feedback" class="drill-banner"></div>
          <div id="tac-board-mount" class="board-mount"></div>

          <div class="playback-bar">
            <button type="button" class="btn btn-ghost btn-sm" id="tac-retry-btn">↺ Retry</button>
            <button type="button" class="btn btn-ghost btn-sm" id="tac-sol-btn">Show Solution</button>
            <span class="status-pill" id="tac-streak-pill">Streak: 0</span>
          </div>
        </div>

        <div class="tactics-right">
          <div class="card">
            <div class="card-head-sm">
              <h3>Select Motif Drill</h3>
              <span class="muted-hint" id="tac-counter"></span>
            </div>
            <div class="chip-row" id="tac-motif-chips">
              <button type="button" class="filter-chip active" data-motif="All">All (${TACTICAL_PUZZLES.length})</button>
              ${TACTICAL_MOTIFS.map(
                (m) =>
                  `<button type="button" class="filter-chip" data-motif="${m}">${m}</button>`
              ).join('')}
            </div>
            <div id="tac-puzzle-pills" class="puzzle-pills"></div>
          </div>

          <div class="card">
            <div class="card-head-sm">
              <h3>6-Axis Tactical Skill Radar</h3>
              <button type="button" class="btn btn-ghost btn-sm" id="tac-reset-stats">Reset Stats</button>
            </div>
            <div class="op-dna-grid">
              <div id="tac-radar-mount" class="radar-box"></div>
              <div id="tac-breakdown-mount" class="motif-stats-list"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('#tac-motif-chips .filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = (btn.dataset.motif as TacticalMotif | 'All') ?? 'All';
        this.motifFilter = m;
        this.puzzleIdx = 0;
        this.container.querySelectorAll('#tac-motif-chips .filter-chip').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        this.resetCurrentPuzzle();
        this.renderDynamic();
      });
    });

    this.container.querySelector('#tac-vec-btn')?.addEventListener('click', () => {
      this.showGraphVectors = !this.showGraphVectors;
      this.renderDynamic();
    });

    this.container.querySelector('#tac-hint-btn')?.addEventListener('click', () => {
      this.usedHintOrMistake = true;
      this.hintActive = true;
      const p = this.getActivePuzzle();
      this.feedbackText = `Hint: ${p.hint}`;
      this.renderDynamic();
    });

    this.container.querySelector('#tac-next-btn')?.addEventListener('click', () => {
      const list = this.getFilteredPuzzles();
      this.puzzleIdx = (this.puzzleIdx + 1) % list.length;
      this.resetCurrentPuzzle();
      this.renderDynamic();
    });

    this.container.querySelector('#tac-retry-btn')?.addEventListener('click', () => {
      this.resetCurrentPuzzle();
      this.renderDynamic();
    });

    this.container.querySelector('#tac-sol-btn')?.addEventListener('click', () => {
      this.usedHintOrMistake = true;
      this.streak = 0;
      const p = this.getActivePuzzle();
      const chess = new Chess(p.fen);
      let lm: { from: Square; to: Square } | null = null;
      for (const san of p.solution) {
        const m = chess.move(san);
        lm = { from: m.from, to: m.to };
      }
      this.currentFen = chess.fen();
      this.lastMove = lm;
      this.stepIdx = p.solution.length;
      this.status = 'failed';
      this.feedbackText = `Solution: ${p.solution.join(' ')} — ${p.explanation}`;
      this.renderDynamic();
    });

    this.container.querySelector('#tac-reset-stats')?.addEventListener('click', () => {
      localStorage.removeItem(STATS_STORAGE_KEY);
      this.stats = loadStats();
      this.streak = 0;
      this.renderDynamic();
    });

    this.renderDynamic();
  }

  private handleMove(from: Square, to: Square, promotion?: string): boolean {
    if (this.status === 'solved') return false;
    const p = this.getActivePuzzle();
    const expectedSan = p.solution[this.stepIdx];
    if (!expectedSan) return false;

    const chess = new Chess(this.currentFen);
    let moveObj;
    try {
      moveObj = chess.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return false;
    }

    if (moveObj.san === expectedSan) {
      playMoveSfx(moveObj.san);
      this.stepIdx += 1;
      this.hintActive = false;
      this.currentFen = chess.fen();
      this.lastMove = { from: moveObj.from, to: moveObj.to };

      // Check if puzzle finishes or needs opponent reply
      if (this.stepIdx < p.solution.length) {
        const oppSan = p.solution[this.stepIdx];
        const oppMove = chess.move(oppSan);
        this.stepIdx += 1;
        this.currentFen = chess.fen();
        this.lastMove = { from: oppMove.from, to: oppMove.to };
        this.feedbackText = `Great! Opponent plays ${oppSan}. Find the finishing blow!`;
      }

      if (this.stepIdx >= p.solution.length) {
        this.status = 'solved';
        sfx.play('success');
        if (!this.usedHintOrMistake) {
          this.streak += 1;
        }
        this.stats[p.motif].attempts += 1;
        if (!this.usedHintOrMistake) {
          this.stats[p.motif].solvedClean += 1;
        }
        saveStats(this.stats);
        this.feedbackText = `Solved! ${p.explanation}`;
      }

      this.renderDynamic();
      return true;
    }

    // Wrong move
    sfx.play('error');
    if (!this.usedHintOrMistake) {
      this.stats[p.motif].attempts += 1;
      saveStats(this.stats);
      this.streak = 0;
    }
    this.usedHintOrMistake = true;
    this.feedbackText = `${moveObj.san} misses the tactic. Try again or use Graph Hint!`;
    this.renderDynamic();
    return false;
  }

  private renderDynamic(): void {
    const p = this.getActivePuzzle();
    const list = this.getFilteredPuzzles();
    const chess = new Chess(this.currentFen);
    const graph = analyzeBoardGraph(chess);

    const titleEl = this.container.querySelector('#tac-title');
    if (titleEl) titleEl.textContent = p.title;
    const metaEl = this.container.querySelector('#tac-meta');
    if (metaEl) metaEl.textContent = `${p.motif} · Rating ${p.rating}`;
    const counterEl = this.container.querySelector('#tac-counter');
    if (counterEl) counterEl.textContent = `Puzzle ${(this.puzzleIdx % list.length) + 1} / ${list.length}`;

    const streakPill = this.container.querySelector('#tac-streak-pill');
    if (streakPill) streakPill.textContent = `Clean Streak: ${this.streak}`;

    const fb = this.container.querySelector<HTMLElement>('#tac-feedback');
    if (fb) {
      fb.textContent = this.feedbackText;
      fb.className = `drill-banner ${this.status === 'solved' ? 'ok' : ''}`;
    }

    const vecBtn = this.container.querySelector<HTMLButtonElement>('#tac-vec-btn');
    if (vecBtn) vecBtn.classList.toggle('active', this.showGraphVectors);

    // Optional graph-hint arrow showing origin square -> target square
    const hintArrows: BoardHintArrow[] = [];
    const highlightSquares: Square[] = [];
    if (this.hintActive && this.stepIdx < p.solution.length) {
      const temp = new Chess(this.currentFen);
      const target = temp.moves({ verbose: true }).find((m) => m.san === p.solution[this.stepIdx]);
      if (target) {
        highlightSquares.push(target.from);
        hintArrows.push({ from: target.from, to: target.to, color: '#f59e0b' });
      }
    }

    const boardMount = this.container.querySelector<HTMLElement>('#tac-board-mount');
    const opts = {
      fen: this.currentFen,
      orientation: 'w' as const,
      interactive: this.status !== 'solved',
      allowedColor: 'w' as const,
      lastMove: this.lastMove,
      overlayMode: this.showGraphVectors ? ('vectors' as const) : ('none' as const),
      graph,
      hintArrows,
      highlightSquares,
      onMove: (from: Square, to: Square, promo?: string) =>
        this.handleMove(from, to, promo)
    };
    if (!this.boardView && boardMount) {
      this.boardView = new ChessBoardView(boardMount, opts);
    } else {
      this.boardView?.update(opts);
    }

    // Puzzle selector pills
    const pillsMount = this.container.querySelector('#tac-puzzle-pills');
    if (pillsMount) {
      pillsMount.innerHTML = list
        .map((item, idx) => {
          const active = idx === this.puzzleIdx % list.length ? 'active' : '';
          return `<button type="button" class="puzzle-pill ${active}" data-idx="${idx}" title="${item.title}">#${idx + 1} ${item.motif.split(' ')[0]}</button>`;
        })
        .join('');
      pillsMount.querySelectorAll<HTMLButtonElement>('.puzzle-pill').forEach((b) => {
        b.addEventListener('click', () => {
          this.puzzleIdx = Number(b.dataset.idx);
          this.resetCurrentPuzzle();
          this.renderDynamic();
        });
      });
    }

    // 6-Axis Radar (score = accuracy % if attempts > 0, else baseline 35 so radar starts legible)
    const radarMount = this.container.querySelector<HTMLElement>('#tac-radar-mount');
    if (radarMount) {
      const axes = TACTICAL_MOTIFS.map((m) => {
        const s = this.stats[m];
        const pct =
          s.attempts === 0 ? 35 : Math.round((s.solvedClean / s.attempts) * 100);
        return { label: m.replace('Discovered ', 'Disc. ').replace('Back-Rank ', 'Back-Rank '), value: pct };
      });
      renderRadarChart(radarMount, axes, '--success');
    }

    const bdMount = this.container.querySelector('#tac-breakdown-mount');
    if (bdMount) {
      bdMount.innerHTML = TACTICAL_MOTIFS.map((m) => {
        const s = this.stats[m];
        const acc = s.attempts === 0 ? '—' : `${Math.round((s.solvedClean / s.attempts) * 100)}%`;
        return `
          <div class="stat-row">
            <span>${m}</span>
            <strong>${s.solvedClean}/${s.attempts} <small>(${acc})</small></strong>
          </div>
        `;
      }).join('');
    }
  }
}
