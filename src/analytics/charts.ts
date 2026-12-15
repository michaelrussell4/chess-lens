import type { Square } from 'chess.js';
import type { BoardGraphAnalysis, PieceNode } from './boardGraph';
import type { PlyTelemetry } from './telemetry';

export type TelemetryMetric = 'winProbWhite' | 'evalCp' | 'centerControlDiff' | 'mobilityDiff' | 'materialDiff';

const PIECE_UNICODE: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚'
};

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export type NetworkEdgeFilter = 'tactical' | 'all';

export function renderTelemetryChart(
  container: HTMLElement,
  series: PlyTelemetry[],
  activePly: number,
  metric: TelemetryMetric,
  onSelectPly: (ply: number) => void
): void {
  const W = 560;
  const H = 132;
  const padL = 40;
  const padR = 14;
  const padT = 10;
  const padB = 20;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (series.length === 0) {
    container.innerHTML = `<div class="chart-empty">No ply data loaded.</div>`;
    return;
  }

  let minY = 0;
  let maxY = 100;
  let midY = 50;
  let yFmt = (v: number) => `${Math.round(v)}%`;

  if (metric === 'evalCp') {
    minY = -800;
    maxY = 800;
    midY = 0;
    yFmt = (v) => (v > 0 ? `+${(v / 100).toFixed(0)}` : `${(v / 100).toFixed(0)}`);
  } else if (metric === 'centerControlDiff' || metric === 'mobilityDiff' || metric === 'materialDiff') {
    const vals = series.map((s) => s[metric]);
    const absMax = Math.max(4, ...vals.map((v) => Math.abs(v)));
    minY = -absMax;
    maxY = absMax;
    midY = 0;
    yFmt = (v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`);
  }

  const getVal = (pt: PlyTelemetry): number => {
    const raw = pt[metric];
    return Math.max(minY, Math.min(maxY, raw));
  };

  const xOf = (idx: number) =>
    series.length === 1 ? padL + plotW / 2 : padL + (idx / (series.length - 1)) * plotW;
  const yOf = (val: number) =>
    padT + plotH - ((val - minY) / (maxY - minY || 1)) * plotH;

  const baseLineY = yOf(midY);
  const points = series.map((pt, i) => ({ x: xOf(i), y: yOf(getVal(pt)), pt }));
  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseLineY.toFixed(1)} ` +
    `L ${points[0].x.toFixed(1)} ${baseLineY.toFixed(1)} Z`;

  // Top turning point marker
  let turnPt: PlyTelemetry | null = null;
  for (const pt of series) {
    if (pt.ply > 0 && (!turnPt || pt.swing > turnPt.swing)) turnPt = pt;
  }

  const curPoint = points[Math.max(0, Math.min(points.length - 1, activePly))];

  const gridTicks = [maxY, midY, minY];
  const gridSvg = gridTicks
    .map((t) => {
      const yy = yOf(t);
      const isMid = t === midY;
      return `
        <line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}"
          stroke="var(${isMid ? '--chart-axis' : '--chart-grid'})"
          stroke-width="${isMid ? 1.2 : 1}"
          ${isMid ? 'stroke-dasharray="4 3"' : ''}/>
        <text x="${padL - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" class="svg-axis-label">${escapeXml(yFmt(t))}</text>
      `;
    })
    .join('');

  const xTickStep = Math.max(1, Math.ceil(series.length / 8));
  const xTicksSvg = series
    .filter((_, idx) => idx % xTickStep === 0 || idx === series.length - 1)
    .map((pt) => {
      const xx = xOf(pt.ply);
      return `<text x="${xx.toFixed(1)}" y="${H - 7}" text-anchor="middle" class="svg-axis-label">${pt.ply}</text>`;
    })
    .join('');

  const swingCircle =
    turnPt && turnPt.swing >= 6
      ? `<circle cx="${xOf(turnPt.ply).toFixed(1)}" cy="${yOf(getVal(turnPt)).toFixed(1)}" r="4.5" fill="var(--warning)" stroke="var(--surface)" stroke-width="1.5">
          <title>Biggest swing: Ply ${turnPt.ply} (${escapeXml(turnPt.san)}) Δ${turnPt.swing.toFixed(1)}% win prob</title>
        </circle>`
      : '';

  const hitTargets = points
    .map((p) => {
      const title = `Ply ${p.pt.ply}: ${p.pt.san} · Win% ${p.pt.winProbWhite.toFixed(1)}% · Eval ${(p.pt.evalCp / 100).toFixed(2)}`;
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="7" fill="transparent" class="chart-hit-pt" data-ply="${p.pt.ply}">
        <title>${escapeXml(title)}</title>
      </circle>`;
    })
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="telemetry-svg" role="img" aria-label="Game telemetry chart">
      <defs>
        <linearGradient id="telAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.03"/>
        </linearGradient>
      </defs>
      ${gridSvg}
      ${xTicksSvg}
      <path d="${areaPath}" fill="url(#telAreaGrad)"/>
      <path d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${swingCircle}
      <line x1="${curPoint.x.toFixed(1)}" y1="${padT}" x2="${curPoint.x.toFixed(1)}" y2="${padT + plotH}"
        stroke="var(--text)" stroke-width="1.3" stroke-dasharray="3 2" opacity="0.7"/>
      <circle cx="${curPoint.x.toFixed(1)}" cy="${curPoint.y.toFixed(1)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>
      ${hitTargets}
    </svg>
  `;

  container.querySelectorAll<SVGCircleElement>('.chart-hit-pt').forEach((el) => {
    el.addEventListener('click', () => {
      const ply = Number(el.dataset.ply);
      if (!Number.isNaN(ply)) onSelectPly(ply);
    });
  });
}

export function renderNetworkGraph(
  container: HTMLElement,
  graph: BoardGraphAnalysis,
  selectedSquare: Square | null,
  onHoverSquare: (sq: Square | null) => void,
  onSelectSquare: (sq: Square) => void,
  edgeFilter: NetworkEdgeFilter = 'tactical'
): void {
  const W = 560;
  const H = 152;
  const WHITE_Y = 44;
  const BLACK_Y = 108;

  const pickSideNodes = (color: 'w' | 'b'): PieceNode[] => {
    const candidates = graph.nodes.filter(
      (n) =>
        n.color === color &&
        (n.square === selectedSquare || n.type !== 'p' || n.attacksCount > 0 || n.attackedByCount > 0)
    );
    const ranked = [...candidates].sort((a, b) => {
      const aPri =
        (a.square === selectedSquare ? 500 : 0) +
        (a.attacksCount + a.attackedByCount) * 20 +
        (a.hanging ? 35 : 0) +
        a.centrality * 3 +
        Math.min(12, a.value);
      const bPri =
        (b.square === selectedSquare ? 500 : 0) +
        (b.attacksCount + b.attackedByCount) * 20 +
        (b.hanging ? 35 : 0) +
        b.centrality * 3 +
        Math.min(12, b.value);
      return bPri - aPri || a.file - b.file;
    });
    // Cap at 9 per lane -> minimum horizontal pitch >= 56px on 468px span (zero overlap)
    return ranked.slice(0, 9).sort((a, b) => a.file - b.file || a.rank - b.rank);
  };

  const whiteNodes = pickSideNodes('w');
  const blackNodes = pickSideNodes('b');

  if (whiteNodes.length === 0 && blackNodes.length === 0) {
    container.innerHTML = `<div class="chart-empty">No active piece interactions.</div>`;
    return;
  }

  const coords = new Map<Square, { x: number; y: number; node: PieceNode }>();

  const placeLane = (list: PieceNode[], y: number) => {
    const n = list.length;
    const minX = 46;
    const maxX = W - 46;
    list.forEach((node, idx) => {
      const x = n === 1 ? W / 2 : minX + (idx / (n - 1)) * (maxX - minX);
      coords.set(node.square, { x, y, node });
    });
  };

  placeLane(whiteNodes, WHITE_Y);
  placeLane(blackNodes, BLACK_Y);

  const visibleEdges = graph.edges.filter((e) => {
    if (!coords.has(e.from) || !coords.has(e.to)) return false;
    if (e.kind === 'attack' || e.kind === 'xray') return true;
    // Defenses (same-side green edges): hide at rest in 'tactical' mode; show for focused piece or in 'all' mode
    if (edgeFilter === 'all') return true;
    return Boolean(selectedSquare && (e.from === selectedSquare || e.to === selectedSquare));
  });

  const crossEdgeCount = visibleEdges.filter((e) => e.kind !== 'defend').length;

  const edgesSvg = visibleEdges
    .map((e) => {
      const a = coords.get(e.from)!;
      const b = coords.get(e.to)!;
      const active =
        !selectedSquare || e.from === selectedSquare || e.to === selectedSquare;
      const opacity = active ? (e.kind === 'defend' ? 0.78 : 0.88) : 0.14;
      const stroke =
        e.kind === 'attack'
          ? 'var(--danger)'
          : e.kind === 'defend'
          ? 'var(--success)'
          : 'var(--violet)';
      const dash = e.kind === 'xray' ? 'stroke-dasharray="4 3"' : '';
      const sameSide = e.fromColor === e.toColor;
      const span = Math.max(24, Math.abs(b.x - a.x));
      const arcLift = Math.min(24, 10 + span * 0.08);
      const mx = (a.x + b.x) / 2;
      const my = sameSide
        ? e.fromColor === 'w'
          ? a.y + arcLift
          : a.y - arcLift
        : (a.y + b.y) / 2;
      return `<path d="M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}"
        fill="none" stroke="${stroke}" stroke-width="${active ? 1.85 : 1}" opacity="${opacity}" ${dash}>
        <title>${e.from} ${e.kind}s ${e.to}${e.via ? ` (via ${e.via})` : ''}</title>
      </path>`;
    })
    .join('');

  const nodesSvg = Array.from(coords.values())
    .map(({ x, y, node }) => {
      const radius = 12 + Math.min(2.5, node.centrality * 0.28);
      const glyph = PIECE_UNICODE[`${node.color}${node.type}`] ?? node.type.toUpperCase();
      const isSelected = selectedSquare === node.square;
      const strokeColor = node.hanging
        ? 'var(--danger)'
        : node.overloaded
        ? 'var(--warning)'
        : isSelected
        ? 'var(--accent)'
        : node.color === 'w'
        ? '#475569'
        : '#94a3b8';
      const fill = node.color === 'w' ? '#f8fafc' : '#1e293b';
      const textFill = node.color === 'w' ? '#0f172a' : '#f8fafc';
      const sqY = node.color === 'w' ? y - radius - 5 : y + radius + 11;

      return `<g class="net-node" data-square="${node.square}" style="cursor:pointer">
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}"
          fill="${fill}" stroke="${strokeColor}" stroke-width="${isSelected || node.hanging || node.overloaded ? 2.5 : 1.5}"/>
        <text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" font-size="14" fill="${textFill}">${glyph}</text>
        <text x="${x.toFixed(1)}" y="${sqY.toFixed(1)}" text-anchor="middle" class="svg-node-sq">${node.square}</text>
        <title>${node.color === 'w' ? 'White' : 'Black'} ${node.type.toUpperCase()} on ${node.square} · Centrality ${node.centrality} · Attacks ${node.attacksCount} · Defenses ${node.defensesCount}${node.hanging ? ' · HANGING!' : ''}${node.overloaded ? ' · OVERLOADED!' : ''}</title>
      </g>`;
    })
    .join('');

  const quietHint =
    crossEdgeCount === 0 && visibleEdges.length === 0
      ? `<text x="${W / 2}" y="${(WHITE_Y + BLACK_Y) / 2 + 3}" text-anchor="middle" class="svg-axis-label">Quiet position (0 cross-side attacks) — hover a piece to inspect defenses</text>`
      : '';

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="network-svg" role="img" aria-label="Piece interaction network">
      <text x="12" y="14" class="svg-axis-label">WHITE</text>
      <text x="12" y="${H - 6}" class="svg-axis-label">BLACK</text>
      <line x1="56" y1="${(WHITE_Y + BLACK_Y) / 2}" x2="${W - 14}" y2="${(WHITE_Y + BLACK_Y) / 2}" stroke="var(--chart-grid)" stroke-dasharray="3 3" opacity="0.65"/>
      ${quietHint}
      ${edgesSvg}
      ${nodesSvg}
    </svg>
  `;

  container.querySelectorAll<SVGGElement>('.net-node').forEach((g) => {
    const sq = g.dataset.square as Square;
    g.addEventListener('mouseenter', () => onHoverSquare(sq));
    g.addEventListener('mouseleave', () => onHoverSquare(null));
    g.addEventListener('click', () => onSelectSquare(sq));
  });
}

export interface ScatterOpeningPoint {
  id: string;
  name: string;
  eco: string;
  sharpness: number; // 0..100
  decisiveRate: number; // 100 - drawPct
  whiteWinPct: number;
  drawPct: number;
  blackWinPct: number;
  avgPlies: number;
}

export function renderOpeningScatter(
  container: HTMLElement,
  items: ScatterOpeningPoint[],
  selectedId: string,
  onSelect: (id: string) => void
): void {
  const W = 500;
  const H = 205;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minX = 15;
  const maxX = 100;
  const minY = 50;
  const maxY = 90;

  const xOf = (s: number) => padL + ((s - minX) / (maxX - minX)) * plotW;
  const yOf = (d: number) => padT + plotH - ((d - minY) / (maxY - minY)) * plotH;

  const dotsSvg = items
    .map((item) => {
      const cx = xOf(Math.max(minX, Math.min(maxX, item.sharpness)));
      const cy = yOf(Math.max(minY, Math.min(maxY, item.decisiveRate)));
      const isSel = item.id === selectedId;
      const color =
        item.whiteWinPct - item.blackWinPct >= 8
          ? 'var(--accent)'
          : item.blackWinPct > item.whiteWinPct
          ? 'var(--danger)'
          : 'var(--violet)';
      const r = isSel ? 9.5 : 6.2;

      return `<g class="scatter-dot" data-id="${escapeXml(item.id)}" style="cursor:pointer">
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${color}"
          fill-opacity="${isSel ? 0.95 : 0.72}" stroke="${isSel ? 'var(--text)' : 'var(--surface)'}" stroke-width="${isSel ? 2.2 : 1.2}"/>
        ${
          isSel
            ? `<text x="${cx.toFixed(1)}" y="${(cy - 13).toFixed(1)}" text-anchor="middle" class="svg-highlight-label">${escapeXml(item.eco)}</text>`
            : ''
        }
        <title>${escapeXml(item.eco)} ${escapeXml(item.name)} · Sharpness ${item.sharpness} · Decisive ${item.decisiveRate}% (W ${item.whiteWinPct}% / D ${item.drawPct}% / B ${item.blackWinPct}%)</title>
      </g>`;
    })
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="scatter-svg" role="img" aria-label="Opening risk versus reward scatter plot">
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="var(--chart-axis)" stroke-width="1"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--chart-axis)" stroke-width="1"/>
      <line x1="${xOf(55).toFixed(1)}" y1="${padT}" x2="${xOf(55).toFixed(1)}" y2="${padT + plotH}" stroke="var(--chart-grid)" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${yOf(70).toFixed(1)}" x2="${W - padR}" y2="${yOf(70).toFixed(1)}" stroke="var(--chart-grid)" stroke-dasharray="3 3"/>
      <text x="${padL + plotW / 2}" y="${H - 6}" text-anchor="middle" class="svg-axis-label">TACTICAL SHARPNESS →</text>
      <text x="14" y="${padT + plotH / 2}" text-anchor="middle" transform="rotate(-90 14 ${padT + plotH / 2})" class="svg-axis-label">DECISIVE RATE % →</text>
      ${dotsSvg}
    </svg>
  `;

  container.querySelectorAll<SVGGElement>('.scatter-dot').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.dataset.id) onSelect(el.dataset.id);
    });
  });
}

export interface RadarAxis {
  label: string;
  value: number; // 0..100
}

export function renderRadarChart(container: HTMLElement, axes: RadarAxis[], accentVar = '--accent'): void {
  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 76;
  const n = axes.length;

  const ptAt = (idx: number, ratio: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio];
  };

  const rings = [0.25, 0.5, 0.75, 1.0]
    .map((ratio) => {
      const pts = axes.map((_, i) => ptAt(i, ratio).map((v) => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="var(--chart-grid)" stroke-width="1"/>`;
    })
    .join('');

  const spokes = axes
    .map((ax, i) => {
      const [px, py] = ptAt(i, 1);
      const [lx, ly] = ptAt(i, 1.24);
      const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
      return `
        <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>
        <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" class="svg-radar-label">${escapeXml(ax.label)}</text>
      `;
    })
    .join('');

  const polyPts = axes
    .map((ax, i) => ptAt(i, Math.max(0.08, Math.min(1, ax.value / 100))).map((v) => v.toFixed(1)).join(','))
    .join(' ');

  const dots = axes
    .map((ax, i) => {
      const [dx, dy] = ptAt(i, Math.max(0.08, Math.min(1, ax.value / 100)));
      return `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="3.5" fill="var(${accentVar})" stroke="var(--surface)" stroke-width="1.3">
        <title>${escapeXml(ax.label)}: ${Math.round(ax.value)} / 100</title>
      </circle>`;
    })
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${size} ${size}" class="radar-svg" role="img" aria-label="Multi-axis radar chart">
      ${rings}
      ${spokes}
      <polygon points="${polyPts}" fill="var(${accentVar})" fill-opacity="0.22" stroke="var(${accentVar})" stroke-width="2"/>
      ${dots}
    </svg>
  `;
}

export function renderWdlBar(whitePct: number, drawPct: number, blackPct: number): string {
  return `
    <div class="wdl-bar" role="img" aria-label="White ${whitePct}%, Draw ${drawPct}%, Black ${blackPct}%">
      <div class="wdl-seg wdl-w" style="width:${whitePct}%" title="White win ${whitePct}%">${whitePct >= 18 ? `${whitePct}%` : ''}</div>
      <div class="wdl-seg wdl-d" style="width:${drawPct}%" title="Draw ${drawPct}%">${drawPct >= 18 ? `${drawPct}%` : ''}</div>
      <div class="wdl-seg wdl-b" style="width:${blackPct}%" title="Black win ${blackPct}%">${blackPct >= 18 ? `${blackPct}%` : ''}</div>
    </div>
  `;
}
