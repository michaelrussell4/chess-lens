import { describe, expect, it } from 'vitest';
import {
  parseChessComGames,
  parseLichessNdjson,
  summarizeScoutGames
} from '../src/data/onlineGames';

describe('Online Game Scout (Lichess & Chess.com Parsers)', () => {
  it('parses Lichess NDJSON standard games and computes player perspective', () => {
    const ndjson = [
      JSON.stringify({
        id: 'abc12345',
        variant: 'standard',
        speed: 'blitz',
        winner: 'black',
        createdAt: 1730000000000,
        opening: { eco: 'B90', name: 'Sicilian Defense: Najdorf' },
        players: {
          white: { user: { name: 'Opponent', id: 'opponent' }, rating: 2410 },
          black: { user: { name: 'DrNykterstein', id: 'drnykterstein' }, rating: 3190 }
        },
        pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 0-1'
      }),
      JSON.stringify({
        id: 'skip960',
        variant: 'chess960',
        speed: 'blitz',
        players: {
          white: { user: { name: 'DrNykterstein', id: 'drnykterstein' } },
          black: { user: { name: 'Other', id: 'other' } }
        },
        pgn: '1. e4 e5'
      })
    ].join('\n');

    const games = parseLichessNdjson(ndjson, 'DrNykterstein');
    expect(games.length).toBe(1);
    expect(games[0].playerColor).toBe('b');
    expect(games[0].playerResult).toBe('win');
    expect(games[0].opening).toContain('Najdorf');

    const summary = summarizeScoutGames('lichess', 'DrNykterstein', games);
    expect(summary.wins).toBe(1);
    expect(summary.winPct).toBe(100);
    expect(summary.avgOpponentRating).toBe(2410);
  });

  it('parses Chess.com monthly games, draws, and ECO opening slugs cleanly', () => {
    const rawGames = [
      {
        url: 'https://www.chess.com/game/live/1',
        uuid: 'u1',
        rules: 'chess',
        time_class: 'blitz',
        end_time: 1730000500,
        white: { username: 'Hikaru', rating: 3320, result: 'win' },
        black: { username: 'Challenger', rating: 2950, result: 'checkmated' },
        accuracies: { white: 94.2, black: 82.1 },
        pgn: '[Event "Live Chess"]\n[ECO "C65"]\n[ECOUrl "https://www.chess.com/openings/Ruy-Lopez-Opening-Berlin-Defense"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 1-0'
      },
      {
        url: 'https://www.chess.com/game/live/2',
        uuid: 'u2',
        rules: 'chess',
        time_class: 'rapid',
        end_time: 1730000100,
        white: { username: 'Challenger2', rating: 2800, result: 'agreed' },
        black: { username: 'Hikaru', rating: 3315, result: 'agreed' },
        pgn: '[Event "Live Chess"]\n[ECO "D30"]\n\n1. d4 d5 2. c4 e6 1/2-1/2'
      }
    ];

    const games = parseChessComGames(rawGames, 'hikaru', 10);
    expect(games.length).toBe(2);
    expect(games[0].opening).toContain('Ruy Lopez Opening Berlin Defense');
    expect(games[0].playerResult).toBe('win');
    expect(games[0].accuracy).toBe(94.2);
    expect(games[1].playerResult).toBe('draw');

    const summary = summarizeScoutGames('chesscom', 'hikaru', games);
    expect(summary.wins).toBe(1);
    expect(summary.draws).toBe(1);
    expect(summary.winPct).toBe(50);
    expect(summary.drawPct).toBe(50);
    expect(summary.avgOpponentRating).toBe(2875);
  });
});
