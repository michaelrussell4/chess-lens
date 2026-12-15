import { Chess } from 'chess.js';

export type OnlinePlatform = 'lichess' | 'chesscom';

export interface OnlineGameSummary {
  id: string;
  platform: OnlinePlatform;
  url: string;
  timestampMs: number;
  dateLabel: string;
  speed: string;
  whiteName: string;
  whiteRating: number | null;
  blackName: string;
  blackRating: number | null;
  opening: string;
  resultLabel: string;
  playerResult: 'win' | 'loss' | 'draw';
  playerColor: 'w' | 'b';
  pgn: string;
  accuracy?: number;
}

export interface PlayerScoutSummary {
  platform: OnlinePlatform;
  username: string;
  games: OnlineGameSummary[];
  wins: number;
  draws: number;
  losses: number;
  winPct: number;
  drawPct: number;
  lossPct: number;
  avgOpponentRating: number | null;
  topOpenings: Array<{ name: string; count: number }>;
}

interface LichessPlayerSlot {
  user?: { name?: string; id?: string };
  rating?: number;
  analysis?: { accuracy?: number };
}

interface LichessRawGame {
  id?: string;
  variant?: string;
  speed?: string;
  status?: string;
  winner?: 'white' | 'black';
  createdAt?: number;
  moves?: string;
  pgn?: string;
  opening?: { eco?: string; name?: string };
  players?: {
    white?: LichessPlayerSlot;
    black?: LichessPlayerSlot;
  };
}

interface ChessComPlayerSlot {
  username?: string;
  rating?: number;
  result?: string;
}

interface ChessComRawGame {
  url?: string;
  uuid?: string;
  rules?: string;
  time_class?: string;
  end_time?: number;
  pgn?: string;
  eco?: string;
  white?: ChessComPlayerSlot;
  black?: ChessComPlayerSlot;
  accuracies?: { white?: number; black?: number };
}

const CHESSCOM_DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient'
]);

function formatShortDate(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  try {
    return new Date(ms).toISOString().slice(0, 10);
  } catch {
    return '—';
  }
}

function pgnFromMovesString(movesStr: string, white: string, black: string, result: string): string {
  const c = new Chess();
  for (const tok of movesStr.trim().split(/\s+/)) {
    if (!tok) continue;
    try {
      c.move(tok);
    } catch {
      break;
    }
  }
  c.setHeader('White', white);
  c.setHeader('Black', black);
  c.setHeader('Result', result);
  return c.pgn();
}

function parseChessComOpeningName(pgn: string, ecoUrl?: string): string {
  const ecoUrlMatch = pgn.match(/\[ECOUrl\s+"([^"]+)"\]/);
  const urlSource = ecoUrlMatch?.[1] ?? ecoUrl ?? '';
  if (urlSource.includes('/openings/')) {
    const slug = urlSource.split('/openings/')[1]?.split(/[?#]/)[0] ?? '';
    if (slug) {
      return decodeURIComponent(slug).replaceAll('-', ' ');
    }
  }
  const ecoMatch = pgn.match(/\[ECO\s+"([^"]+)"\]/);
  return ecoMatch ? `ECO ${ecoMatch[1]}` : 'Unclassified Opening';
}

export function parseLichessNdjson(ndjsonText: string, username: string): OnlineGameSummary[] {
  const target = username.trim().toLowerCase();
  const lines = ndjsonText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: OnlineGameSummary[] = [];

  for (const line of lines) {
    let raw: LichessRawGame;
    try {
      raw = JSON.parse(line) as LichessRawGame;
    } catch {
      continue;
    }

    if (raw.variant && raw.variant !== 'standard') continue;

    const wName = raw.players?.white?.user?.name ?? 'White';
    const bName = raw.players?.black?.user?.name ?? 'Black';
    const wId = (raw.players?.white?.user?.id ?? wName).toLowerCase();
    const bId = (raw.players?.black?.user?.id ?? bName).toLowerCase();

    const playerColor: 'w' | 'b' =
      bId === target && wId !== target ? 'b' : 'w';

    let resultLabel = '½-½';
    let playerResult: 'win' | 'loss' | 'draw' = 'draw';
    if (raw.winner === 'white') {
      resultLabel = '1-0';
      playerResult = playerColor === 'w' ? 'win' : 'loss';
    } else if (raw.winner === 'black') {
      resultLabel = '0-1';
      playerResult = playerColor === 'b' ? 'win' : 'loss';
    }

    const pgn =
      raw.pgn?.trim() ||
      (raw.moves ? pgnFromMovesString(raw.moves, wName, bName, resultLabel) : '');
    if (!pgn) continue;

    const ecoPrefix = raw.opening?.eco ? `${raw.opening.eco} ` : '';
    const opening = raw.opening?.name
      ? `${ecoPrefix}${raw.opening.name}`.trim()
      : 'Unclassified Opening';

    const createdMs = raw.createdAt ?? 0;
    const accuracy =
      playerColor === 'w'
        ? raw.players?.white?.analysis?.accuracy
        : raw.players?.black?.analysis?.accuracy;

    out.push({
      id: raw.id ?? `lichess-${out.length}`,
      platform: 'lichess',
      url: raw.id ? `https://lichess.org/${raw.id}` : 'https://lichess.org',
      timestampMs: createdMs,
      dateLabel: formatShortDate(createdMs),
      speed: raw.speed ?? 'rapid',
      whiteName: wName,
      whiteRating: raw.players?.white?.rating ?? null,
      blackName: bName,
      blackRating: raw.players?.black?.rating ?? null,
      opening,
      resultLabel,
      playerResult,
      playerColor,
      pgn,
      accuracy
    });
  }

  return out;
}

export function parseChessComGames(gamesArr: unknown[], username: string, limit = 15): OnlineGameSummary[] {
  const target = username.trim().toLowerCase();
  const parsed: OnlineGameSummary[] = [];

  for (const item of gamesArr) {
    if (!item || typeof item !== 'object') continue;
    const g = item as ChessComRawGame;
    if (g.rules && g.rules !== 'chess') continue;
    if (!g.pgn || !g.pgn.trim()) continue;

    const wName = g.white?.username ?? 'White';
    const bName = g.black?.username ?? 'Black';
    const playerColor: 'w' | 'b' =
      bName.toLowerCase() === target && wName.toLowerCase() !== target ? 'b' : 'w';

    const wRes = g.white?.result ?? '';
    const bRes = g.black?.result ?? '';

    let resultLabel = '½-½';
    if (wRes === 'win') resultLabel = '1-0';
    else if (bRes === 'win') resultLabel = '0-1';

    const playerRawRes = playerColor === 'w' ? wRes : bRes;
    let playerResult: 'win' | 'loss' | 'draw' = 'loss';
    if (playerRawRes === 'win') {
      playerResult = 'win';
    } else if (CHESSCOM_DRAW_RESULTS.has(playerRawRes)) {
      playerResult = 'draw';
    }

    const endMs = (g.end_time ?? 0) * 1000;
    const accuracy =
      playerColor === 'w' ? g.accuracies?.white : g.accuracies?.black;

    parsed.push({
      id: g.uuid ?? g.url ?? `cc-${parsed.length}`,
      platform: 'chesscom',
      url: g.url ?? 'https://www.chess.com',
      timestampMs: endMs,
      dateLabel: formatShortDate(endMs),
      speed: g.time_class ?? 'blitz',
      whiteName: wName,
      whiteRating: g.white?.rating ?? null,
      blackName: bName,
      blackRating: g.black?.rating ?? null,
      opening: parseChessComOpeningName(g.pgn, g.eco),
      resultLabel,
      playerResult,
      playerColor,
      pgn: g.pgn,
      accuracy
    });
  }

  return parsed
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, limit);
}

export function summarizeScoutGames(
  platform: OnlinePlatform,
  username: string,
  games: OnlineGameSummary[]
): PlayerScoutSummary {
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let oppRatingSum = 0;
  let oppRatingCount = 0;
  const openingCounts = new Map<string, number>();

  for (const g of games) {
    if (g.playerResult === 'win') wins += 1;
    else if (g.playerResult === 'draw') draws += 1;
    else losses += 1;

    const oppRating = g.playerColor === 'w' ? g.blackRating : g.whiteRating;
    if (typeof oppRating === 'number' && oppRating > 0) {
      oppRatingSum += oppRating;
      oppRatingCount += 1;
    }

    const shortOpening = g.opening.split(':')[0].trim() || g.opening;
    openingCounts.set(shortOpening, (openingCounts.get(shortOpening) ?? 0) + 1);
  }

  const total = games.length || 1;
  const winPct = Math.round((wins / total) * 100);
  const drawPct = Math.round((draws / total) * 100);
  const lossPct = Math.max(0, 100 - winPct - drawPct);

  const topOpenings = Array.from(openingCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }));

  return {
    platform,
    username,
    games,
    wins,
    draws,
    losses,
    winPct,
    drawPct,
    lossPct,
    avgOpponentRating: oppRatingCount > 0 ? Math.round(oppRatingSum / oppRatingCount) : null,
    topOpenings
  };
}

export async function fetchOnlinePlayerGames(
  platform: OnlinePlatform,
  username: string,
  maxGames = 15
): Promise<PlayerScoutSummary> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    throw new Error('Enter a Lichess or Chess.com username.');
  }

  if (platform === 'lichess') {
    const url =
      `https://lichess.org/api/games/user/${encodeURIComponent(cleanUser)}` +
      `?max=${maxGames}&pgnInJson=true&opening=true&perfType=bullet,blitz,rapid,classical`;
    const res = await fetch(url, {
      headers: { Accept: 'application/x-ndjson' }
    });
    if (res.status === 404) {
      throw new Error(`Lichess user "${cleanUser}" was not found.`);
    }
    if (res.status === 429) {
      throw new Error('Lichess rate limit reached — wait a moment and try again.');
    }
    if (!res.ok) {
      throw new Error(`Lichess API error (HTTP ${res.status}).`);
    }
    const text = await res.text();
    const games = parseLichessNdjson(text, cleanUser);
    if (games.length === 0) {
      throw new Error(`No recent standard rated/casual games found for "${cleanUser}".`);
    }
    return summarizeScoutGames('lichess', cleanUser, games);
  }

  // Chess.com public PubAPI (no custom User-Agent in browser fetch)
  const archUrl = `https://api.chess.com/pub/player/${encodeURIComponent(cleanUser.toLowerCase())}/games/archives`;
  const archRes = await fetch(archUrl);
  if (archRes.status === 404) {
    throw new Error(`Chess.com user "${cleanUser}" was not found.`);
  }
  if (!archRes.ok) {
    throw new Error(`Chess.com API error (HTTP ${archRes.status}).`);
  }
  const archJson = (await archRes.json()) as { archives?: string[] };
  const archives = archJson.archives ?? [];
  if (archives.length === 0) {
    throw new Error(`No monthly game archives found for Chess.com user "${cleanUser}".`);
  }

  const collectedRaw: unknown[] = [];
  for (let i = archives.length - 1; i >= Math.max(0, archives.length - 2); i--) {
    const monthRes = await fetch(archives[i]);
    if (!monthRes.ok) continue;
    const monthJson = (await monthRes.json()) as { games?: unknown[] };
    if (Array.isArray(monthJson.games)) {
      collectedRaw.push(...monthJson.games);
    }
    if (collectedRaw.length >= maxGames * 2) break;
  }

  const games = parseChessComGames(collectedRaw, cleanUser, maxGames);
  if (games.length === 0) {
    throw new Error(`No standard chess games with PGN found in recent archives for "${cleanUser}".`);
  }
  return summarizeScoutGames('chesscom', cleanUser, games);
}
