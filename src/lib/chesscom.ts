// Public Chess.com API (CORS-enabled, no key). Archives are fetched newest-first.
import type { GameRecord } from './games';

const API = 'https://api.chess.com/pub/player/';

export class ApiError extends Error {
  constructor(public kind: 'notfound' | 'ratelimit' | 'network' | 'other', msg: string) { super(msg); }
}

async function get<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new ApiError('network', 'Network error – check your connection and try again.');
  }
  if (res.status === 404) throw new ApiError('notfound', 'User not found on Chess.com.');
  if (res.status === 429) throw new ApiError('ratelimit', 'Chess.com is rate-limiting requests. Wait a moment and retry.');
  if (!res.ok) throw new ApiError('other', `Chess.com returned ${res.status}.`);
  return res.json();
}

export const getArchives = (u: string) => get<{ archives: string[] }>(`${API}${encodeURIComponent(u.toLowerCase())}/games/archives`).then((r) => r.archives);
export const getMonth = (url: string) =>
  get<{ games: any[] }>(url).then((r) =>
    r.games
      .filter((g) => g.pgn && g.rules === 'chess')
      .map<GameRecord>((g) => ({
        id: g.uuid || g.url,
        url: g.url,
        pgn: g.pgn,
        time_class: g.time_class,
        time_control: g.time_control,
        rules: g.rules,
        end_time: g.end_time,
        white: { username: g.white.username, rating: g.white.rating, result: g.white.result },
        black: { username: g.black.username, rating: g.black.rating, result: g.black.result },
        accuracies: g.accuracies,
      }))
  );

export interface PlayerStats { blitz?: number; rapid?: number; bullet?: number; puzzles?: number; best?: number }
export async function getStats(u: string): Promise<PlayerStats> {
  const s = await get<any>(`${API}${encodeURIComponent(u.toLowerCase())}/stats`);
  return {
    blitz: s.chess_blitz?.last?.rating,
    rapid: s.chess_rapid?.last?.rating,
    bullet: s.chess_bullet?.last?.rating,
    puzzles: s.tactics?.highest?.rating,
    best: s.chess_blitz?.best?.rating,
  };
}

/** Load recent months until we have `target` games or `maxMonths` months. Returns the
 *  games (newest first) and how many archive months remain for "load older". */
export async function loadRecent(u: string, target = 100, maxMonths = 3) {
  const archives = await getArchives(u);
  const games: GameRecord[] = [];
  let used = 0;
  for (let i = archives.length - 1; i >= 0 && used < maxMonths && games.length < target; i--) {
    games.push(...(await getMonth(archives[i])));
    used++;
  }
  games.sort((a, b) => b.end_time - a.end_time);
  return { games, archives, nextIndex: archives.length - 1 - used };
}
