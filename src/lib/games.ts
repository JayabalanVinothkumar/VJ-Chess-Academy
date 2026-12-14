// Game records (Chess.com shape), parsing and move classification.
import { Chess, type Square } from 'chess.js';
import { matchOpening } from '../data/openings';

export interface PlayerSide { username: string; rating: number; result: string }
export interface GameRecord {
  id: string; url: string; pgn: string; time_class: string; time_control: string; rules: string; end_time: number;
  white: PlayerSide; black: PlayerSide; accuracies?: { white: number; black: number };
}
export interface GameAnalysis { depth: number; evals: number[]; best: string[]; second: (number | null)[]; lines: string[] }

export type Cls = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';

export const CLS_META: Record<Cls, { label: string; icon: string; color: string }> = {
  brilliant: { label: 'Brilliant', icon: '!!', color: '#26c2a3' },
  great: { label: 'Great', icon: '!', color: '#5c8bb0' },
  best: { label: 'Best', icon: '★', color: '#3fbf5f' },
  excellent: { label: 'Excellent', icon: '👍', color: '#7fc455' },
  good: { label: 'Good', icon: '✓', color: '#95b776' },
  book: { label: 'Book', icon: '📖', color: '#5aa9ff' },
  inaccuracy: { label: 'Inaccuracy', icon: '?!', color: '#f2c14e' },
  mistake: { label: 'Mistake', icon: '?', color: '#ff9440' },
  miss: { label: 'Miss', icon: '✗', color: '#ff7769' },
  blunder: { label: 'Blunder', icon: '??', color: '#ff4d5e' },
};

export interface ParsedGame {
  rec: GameRecord;
  sans: string[];
  ucis: string[];
  fens: string[];
  clocks: (number | null)[];
  myColor: 'w' | 'b';
  result: 'W' | 'L' | 'D';
  howEnded: string;
  opponent: string;
  myRating: number;
  oppRating: number;
  openingName: string;
  eco: string;
  academy?: { openingId: string; variationId: string; name: string };
  bookDepth: number;
  date: Date;
  base: number;
}

const prettyOpening = (url?: string) =>
  url ? decodeURIComponent(url.split('/openings/')[1] ?? '').replace(/-/g, ' ').replace(/\.\.\.\d.*$/, '').replace(/ \d+\..*$/, '').trim() : '';

export function parseGame(rec: GameRecord, me: string): ParsedGame | null {
  const chess = new Chess();
  try {
    chess.loadPgn(rec.pgn);
  } catch {
    return null;
  }
  const hist = chess.history({ verbose: true });
  const fens = [hist[0]?.before ?? new Chess().fen(), ...hist.map((m) => m.after)];
  const clocks = [...rec.pgn.matchAll(/%clk (\d+):(\d+):(\d+(?:\.\d+)?)/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]);
  const header = chess.getHeaders();
  const isWhite = rec.white.username.toLowerCase() === me.toLowerCase();
  const mine = isWhite ? rec.white : rec.black;
  const theirs = isWhite ? rec.black : rec.white;
  const result: 'W' | 'L' | 'D' = mine.result === 'win' ? 'W' : theirs.result === 'win' ? 'L' : 'D';
  const sans = hist.map((m) => m.san);
  const match = matchOpening(sans);
  return {
    rec,
    sans,
    ucis: hist.map((m) => m.from + m.to + (m.promotion ?? '')),
    fens,
    clocks: hist.map((_, i) => clocks[i] ?? null),
    myColor: isWhite ? 'w' : 'b',
    result,
    howEnded: result === 'W' ? theirs.result : mine.result,
    opponent: theirs.username,
    myRating: mine.rating,
    oppRating: theirs.rating,
    openingName: prettyOpening(header.ECOUrl) || (match ? `${match.opening.name}: ${match.variation.name}` : 'Unknown opening'),
    eco: header.ECO || match?.variation.eco || '',
    academy: match ? { openingId: match.opening.id, variationId: match.variation.id, name: match.opening.name } : undefined,
    bookDepth: match?.depth ?? Math.min(6, sans.length),
    date: new Date(rec.end_time * 1000),
    base: Number(rec.time_control.split('+')[0]) || 180,
  };
}

// ---------- evaluation helpers ----------
export const MATE = 10000;
export const clampCp = (cp: number) => Math.max(-1000, Math.min(1000, cp));
export const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clampCp(cp))) - 1);
export const isMate = (cp: number) => Math.abs(cp) > 9000;
export function fmtEval(cp: number) {
  if (isMate(cp)) {
    const n = Math.max(1, Math.round((MATE - Math.abs(cp)) / 10));
    return (cp > 0 ? '' : '-') + 'M' + n;
  }
  return (cp > 0 ? '+' : '') + (cp / 100).toFixed(1);
}
/** UCI engine score (side-to-move POV) → white POV centipawns with mate encoded near ±10000. */
export function toWhiteCp(line: { cp?: number; mate?: number }, turn: 'w' | 'b') {
  const s = turn === 'w' ? 1 : -1;
  if (line.mate != null) return s * (line.mate > 0 ? MATE - line.mate * 10 : -MATE - line.mate * 10);
  return s * (line.cp ?? 0);
}

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Rough "piece left hanging" test used for brilliant-move detection. */
function isSacrifice(fenBefore: string, uci: string) {
  const c = new Chess(fenBefore);
  const mover = c.turn();
  const m = c.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: (uci[4] as any) || undefined });
  const piece = m.piece;
  if (VAL[piece] < 3) return false;
  const gained = m.captured ? VAL[m.captured] : 0;
  const attackers = c.attackers(m.to as Square, mover === 'w' ? 'b' : 'w');
  if (!attackers.length) return false;
  const defended = c.attackers(m.to as Square, mover).length > 0;
  const minAtt = Math.min(...attackers.map((sq) => VAL[c.get(sq)!.type]));
  return gained + 1 < VAL[piece] && (!defended || minAtt < VAL[piece]);
}

export interface MoveReview { ply: number; san: string; uci: string; color: 'w' | 'b'; cls: Cls; cpLoss: number; wpLoss: number; before: number; after: number; best: string; bestSan: string }

export function classify(g: ParsedGame, a: GameAnalysis): MoveReview[] {
  const out: MoveReview[] = [];
  for (let i = 0; i < g.sans.length; i++) {
    const color = i % 2 === 0 ? 'w' : 'b';
    const s = color === 'w' ? 1 : -1;
    const before = s * (a.evals[i] ?? 0);
    const after = s * (a.evals[i + 1] ?? a.evals[i] ?? 0);
    const cpLoss = Math.max(0, clampCp(before) - clampCp(after));
    const wpLoss = Math.max(0, winPct(before) - winPct(after));
    const best = a.best[i] ?? '';
    let bestSan = '';
    try { if (best) bestSan = new Chess(g.fens[i]).move({ from: best.slice(0, 2) as Square, to: best.slice(2, 4) as Square, promotion: (best[4] as any) || undefined }).san; } catch { /* ignore */ }
    const played = g.ucis[i];
    const isBest = played === best;
    let cls: Cls;
    if (i < g.bookDepth && cpLoss < 60) cls = 'book';
    else if ((isBest || cpLoss < 10) && after > -50 && before < 500 && isSacrifice(g.fens[i], played)) cls = 'brilliant';
    else if (isBest && a.second[i] != null && before - s * (a.second[i] as number) >= 150 && before < 700 && before > -300) cls = 'great';
    else if (isBest || cpLoss <= 5) cls = 'best';
    else if (cpLoss <= 20) cls = 'excellent';
    else if (cpLoss <= 50) cls = 'good';
    else if (cpLoss <= 100) cls = 'inaccuracy';
    else if (cpLoss <= 250) cls = 'mistake';
    else cls = 'blunder';
    // Missed opportunity: the opponent just erred and we let it go.
    const prev = out[i - 1];
    if ((cls === 'mistake' || cls === 'blunder' || cls === 'inaccuracy') && prev && (prev.cls === 'mistake' || prev.cls === 'blunder') && before >= 200 && after < before - 150) cls = 'miss';
    // Still completely winning: don't shout "blunder" for a slightly slower win.
    if ((cls === 'blunder' || cls === 'mistake') && Math.min(before, after) > 600) cls = 'inaccuracy';
    if (isMate(before) && before > 0 && !isMate(after) && after > 500 && cls === 'blunder') cls = 'miss';
    out.push({ ply: i, san: g.sans[i], uci: played, color, cls, cpLoss, wpLoss, before, after, best, bestSan });
  }
  return out;
}

/** Per-move accuracy (0–100) from the win-percentage drop. */
export const moveAccuracy = (m: MoveReview) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * m.wpLoss) - 3.1669 + 1));

export function accuracy(moves: MoveReview[], color: 'w' | 'b') {
  const accs = moves.filter((m) => m.color === color).map((m) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * m.wpLoss) - 3.1669 + 1)));
  if (!accs.length) return 0;
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  const harm = accs.length / accs.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
  return Math.round(((mean + harm) / 2) * 10) / 10;
}

export function countCls(moves: MoveReview[], color: 'w' | 'b') {
  const c = Object.fromEntries(Object.keys(CLS_META).map((k) => [k, 0])) as Record<Cls, number>;
  moves.filter((m) => m.color === color).forEach((m) => c[m.cls]++);
  return c;
}

/** Plain-language explanation of what went wrong on one move. */
export function explainMove(g: ParsedGame, a: GameAnalysis, m: MoveReview): string {
  const moveNo = Math.floor(m.ply / 2) + 1;
  const replyUci = a.best[m.ply + 1];
  const afterFen = g.fens[m.ply + 1];
  if (isMate(m.after) && m.after < 0) {
    const n = Math.max(1, Math.round((MATE - Math.abs(m.after)) / 10));
    return `On move ${moveNo}, ${m.san} allowed a forced mate in ${n}. ${m.bestSan ? `${m.bestSan} was needed.` : ''}`;
  }
  if (isMate(m.before) && m.before > 0 && !(isMate(m.after) && m.after > 0)) {
    return `On move ${moveNo} there was a forced mate starting with ${m.bestSan}, but ${m.san} was played.`;
  }
  if (replyUci && afterFen) {
    try {
      const c = new Chess(afterFen);
      const r = c.move({ from: replyUci.slice(0, 2) as Square, to: replyUci.slice(2, 4) as Square, promotion: (replyUci[4] as any) || undefined });
      if (r.captured && VAL[r.captured] >= 3) {
        return `This drops a ${NAME[r.captured]} on move ${moveNo}: after ${m.san}, ${r.san} wins the ${NAME[r.captured]} on ${r.to}. ${m.bestSan ? `${m.bestSan} kept everything protected.` : ''}`;
      }
      if (r.san.includes('+') && m.cpLoss > 250) return `On move ${moveNo}, ${m.san} let your opponent start an attack with ${r.san}. Check every forcing reply before you move.`;
    } catch { /* ignore */ }
  }
  if (m.bestSan) {
    try {
      const c = new Chess(g.fens[m.ply]);
      const b = c.move(m.bestSan);
      if (b.captured && VAL[b.captured] >= 3) return `On move ${moveNo}, ${b.san} would have won a ${NAME[b.captured]}; ${m.san} missed it.`;
    } catch { /* ignore */ }
  }
  return `On move ${moveNo}, ${m.san} dropped the evaluation from ${fmtEval(m.before)} to ${fmtEval(m.after)} (from the mover's side). ${m.bestSan} was stronger.`;
}

/** Non-pawn material of both sides (Q9 R5 B3 N3). */
export function material(fen: string) {
  let t = 0;
  for (const ch of fen.split(' ')[0]) {
    const v = VAL[ch.toLowerCase()];
    if (v && ch.toLowerCase() !== 'p') t += v;
  }
  return t;
}
export const phaseOf = (fen: string, ply: number): 'opening' | 'middlegame' | 'endgame' =>
  material(fen) <= 26 ? 'endgame' : ply < 20 ? 'opening' : 'middlegame';
