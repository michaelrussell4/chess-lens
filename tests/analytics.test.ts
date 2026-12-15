import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { analyzeBoardGraph, fromSquare } from '../src/analytics/boardGraph';
import { computeGameTelemetry } from '../src/analytics/telemetry';
import { winProbabilityWhite } from '../src/engine/eval';
import { MASTER_GAMES } from '../src/data/games';

describe('Board Graph & Telemetry Analytics', () => {
  it('computes equal control on the starting board and positive white control after e4', () => {
    const start = analyzeBoardGraph(new Chess());
    expect(start.zones.center4.delta).toBe(0);
    expect(start.mobility.white).toBe(20);
    expect(start.mobility.black).toBe(20);

    const afterE4 = new Chess();
    afterE4.move('e4');
    const g2 = analyzeBoardGraph(afterE4);
    const d5 = fromSquare('d5');
    expect(g2.squareControl[d5.rankIdx][d5.file].white).toBeGreaterThanOrEqual(1);
    expect(g2.zones.center4.white).toBeGreaterThan(g2.zones.center4.black);
  });

  it('detects hanging pieces and x-ray pin rays accurately', () => {
    // White Rook e1 pins Black Queen e7 against Black King e8, and Black Knight a5 is attacked & undefended by White Qa4
    const chess = new Chess('4k3/4q3/8/n7/Q7/8/8/4R1K1 w - - 0 1');
    const g = analyzeBoardGraph(chess);

    const hasXray = g.edges.some(
      (e) => e.kind === 'xray' && e.from === 'e1' && e.via === 'e7' && e.to === 'e8'
    );
    expect(hasXray).toBe(true);
    expect(g.hangingPieces.some((p) => p.square === 'a5' && p.type === 'n')).toBe(true);
  });

  it('maps centipawns symmetrically onto the Elo win probability sigmoid', () => {
    expect(winProbabilityWhite(0)).toBeCloseTo(50, 4);
    expect(winProbabilityWhite(400)).toBeCloseTo(90.909, 2);
    expect(winProbabilityWhite(-400)).toBeCloseTo(9.091, 2);
  });

  it('computes full ply telemetry series for the Opera Game', () => {
    const opera = MASTER_GAMES[0];
    const { series, biggestTurningPoint } = computeGameTelemetry(opera.pgn);
    expect(series.length).toBeGreaterThan(30);
    expect(series[0].ply).toBe(0);
    expect(series[series.length - 1].san).toBe('Rd8#');
    expect(series[series.length - 1].winProbWhite).toBeGreaterThan(99);
    expect(biggestTurningPoint).not.toBeNull();
  });

  it('produces non-empty central controlRays on quiet openings like Nimzo-Indian Ply 5', () => {
    const nimzo = new Chess();
    for (const san of ['d4', 'Nf6', 'c4', 'e6', 'Nc3']) {
      nimzo.move(san);
    }
    const g = analyzeBoardGraph(nimzo);
    expect(g.controlRays.length).toBeGreaterThan(0);
  });
});
