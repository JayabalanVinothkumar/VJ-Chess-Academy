// Strategy statistics computed from loaded games (+ engine analysis where available).
import { Chess, type Square } from 'chess.js';
import { classify, accuracy, phaseOf, isMate, clampCp, type GameAnalysis, type ParsedGame, type MoveReview } from './games';

export interface WDL { w: number; d: number; l: number; n: number; score: number }
const wdl = (gs: ParsedGame[]): WDL => {
  const w = gs.filter((g) => g.result === 'W').length, d = gs.filter((g) => g.result === 'D').length, l = gs.length - w - d;
  return { w, d, l, n: gs.length, score: gs.length ? Math.round(((w + d / 2) / gs.length) * 100) : 0 };
};
const groupBy = <T,>(xs: T[], f: (x: T) => string) => xs.reduce<Record<string, T[]>>((m, x) => ((m[f(x)] ??= []).push(x), m), {});
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

const PIECE_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Pawn-structure label for the player's side around move 15. */
function structureOf(fen: string, me: 'w' | 'b') {
  const c = new Chess(fen);
  const files = 'abcdefgh';
  const mine: number[] = Array(8).fill(0), theirs: number[] = Array(8).fill(0);
  for (const row of c.board()) for (const sq of row) if (sq && sq.type === 'p') (sq.color === me ? mine : theirs)[files.indexOf(sq.square[0])]++;
  if (mine[3] === 1 && mine[2] === 0 && mine[4] === 0) return 'Isolated d-pawn';
  if (mine.some((n) => n >= 2)) return 'Doubled pawns';
  const centre = mine[2] + mine[3] + mine[4] + theirs[2] + theirs[3] + theirs[4];
  if (centre <= 2) return 'Open centre';
  const locked = ['d', 'e'].some((f) => {
    const w = c.get((f + (me === 'w' ? '4' : '5')) as Square), b = c.get((f + (me === 'w' ? '5' : '4')) as Square);
    return w?.type === 'p' && b?.type === 'p' && w.color !== b.color;
  });
  if (locked) return 'Closed / locked centre';
  if (mine.every((n, i) => n === theirs[i])) return 'Symmetrical';
  return 'Semi-open';
}

function mobility(fen: string, color: 'w' | 'b') {
  const parts = fen.split(' ');
  parts[1] = color;
  parts[3] = '-';
  try { return new Chess(parts.join(' ')).moves().length; } catch { return NaN; }
}

/** Simple motif tag for a missed best move. */
function motifOf(fen: string, uci: string, bestEval: number) {
  if (isMate(bestEval)) return 'Mate';
  try {
    const c = new Chess(fen);
    const m = c.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: (uci[4] as any) || undefined });
    const me = m.color;
    const targets = c.moves({ verbose: true, square: m.to as Square }).filter((x) => x.captured && (x.captured === 'k' || PIECE_VAL[x.captured] >= 3));
    if (m.captured && PIECE_VAL[m.captured] >= 3 && c.attackers(m.to as Square, me === 'w' ? 'b' : 'w').length === 0) return 'Hanging piece';
    if (targets.length >= 2 || (m.san.includes('+') && targets.length >= 1)) return 'Fork';
    if (m.promotion) return 'Promotion';
    if (m.captured) return 'Winning capture';
    if (m.san.includes('+')) return 'Check / attack';
    return 'Positional / quiet move';
  } catch { return 'Other'; }
}

export interface Weakness { id: string; title: string; detail: string; score: number; lesson: { label: string; to: string }; puzzles: { label: string; theme: string } }

function baseStats(parsed: ParsedGame[], analyses: Record<string, GameAnalysis>) {
  const games = parsed;
  const byColor = { white: wdl(games.filter((g) => g.myColor === 'w')), black: wdl(games.filter((g) => g.myColor === 'b')) };
  const byTime = Object.fromEntries(Object.entries(groupBy(games, (g) => g.rec.time_class)).map(([k, v]) => [k, wdl(v)]));
  const analysed = games.filter((g) => analyses[g.rec.id]);
  const reviews = new Map<string, MoveReview[]>();
  analysed.forEach((g) => reviews.set(g.rec.id, classify(g, analyses[g.rec.id])));

  // ----- openings -----
  const openingRows = Object.entries(groupBy(games, (g) => (g.academy ? g.academy.name : g.openingName.split(':')[0]) + ' · ' + (g.myColor === 'w' ? 'White' : 'Black')))
    .map(([name, gs]) => {
      const an = gs.filter((g) => analyses[g.rec.id]);
      const accs = an.map((g) => accuracy(reviews.get(g.rec.id)!, g.myColor));
      const ev10 = an.map((g) => (g.myColor === 'w' ? 1 : -1) * clampCp(analyses[g.rec.id].evals[20] ?? analyses[g.rec.id].evals.at(-1) ?? 0));
      const res = wdl(gs);
      return { name, games: gs.length, score: res.score, wdl: res, accuracy: avg(accs), eval10: avg(ev10), academy: gs.find((g) => g.academy)?.academy };
    })
    .sort((a, b) => b.games - a.games);
  const weakestOpening = openingRows.filter((r) => r.games >= 2).sort((a, b) => a.score - b.score || a.eval10 - b.eval10)[0];

  // ----- phases (engine) -----
  const phaseLoss: Record<string, number[]> = { opening: [], middlegame: [], endgame: [] };
  const decided: Record<string, number> = { opening: 0, middlegame: 0, endgame: 0 };
  let myMoves = 0, blunders = 0, mistakes = 0, hanging = 0, missedMates = 0;
  const missedMotifs: Record<string, number> = {};
  let winningGames = 0, converted = 0;
  let tradesAhead = 0, tradesBehind = 0, tradeOpportunitiesAhead = 0, tradeOpportunitiesBehind = 0;
  for (const g of analysed) {
    const a = analyses[g.rec.id];
    const rv = reviews.get(g.rec.id)!;
    let decidedAt: string | null = null;
    let reachedWinning = false;
    for (const m of rv) {
      if (m.color !== g.myColor) continue;
      myMoves++;
      const ph = phaseOf(g.fens[m.ply], m.ply);
      phaseLoss[ph].push(Math.min(m.cpLoss, 500));
      if (m.cls === 'blunder') blunders++;
      if (m.cls === 'mistake') mistakes++;
      if (m.before >= 300) reachedWinning = true;
      if (!decidedAt && (m.cls === 'blunder' || m.cls === 'mistake') && Math.abs(m.after) > 300 && m.after < 0) decidedAt = ph;
      if (m.cls === 'blunder' || m.cls === 'miss' || m.cls === 'mistake') {
        const reply = a.best[m.ply + 1];
        if (reply && m.cls === 'blunder') {
          try {
            const c = new Chess(g.fens[m.ply + 1]);
            const r = c.move({ from: reply.slice(0, 2) as Square, to: reply.slice(2, 4) as Square, promotion: (reply[4] as any) || undefined });
            if (r.captured && PIECE_VAL[r.captured] >= 3) hanging++;
          } catch { /* ignore */ }
        }
        if (isMate(m.before) && m.before > 0) missedMates++;
        if (m.before - m.after >= 150 && m.before >= 150) {
          const motif = motifOf(g.fens[m.ply], m.best, m.before);
          missedMotifs[motif] = (missedMotifs[motif] ?? 0) + 1;
        }
      }
      // trades: our captures that are recaptured next move
      const capture = g.sans[m.ply].includes('x') && g.sans[m.ply + 1]?.includes('x');
      if (m.before > 150) { tradeOpportunitiesAhead++; if (capture) tradesAhead++; }
      if (m.before < -150) { tradeOpportunitiesBehind++; if (capture) tradesBehind++; }
    }
    if (decidedAt) decided[decidedAt]++;
    if (reachedWinning) { winningGames++; if (g.result === 'W') converted++; }
  }

  // ----- tendencies (PGN only, all games) -----
  const castled = games.map((g) => {
    const idx = g.sans.findIndex((s, i) => (i % 2 === 0) === (g.myColor === 'w') && s.startsWith('O-O'));
    return idx < 0 ? null : { move: Math.floor(idx / 2) + 1, long: g.sans[idx] === 'O-O-O' };
  });
  const castleRate = castled.filter(Boolean).length / Math.max(1, games.length);
  const castleMove = avg(castled.filter(Boolean).map((c) => c!.move));
  const earlyQueen = games.filter((g) => g.sans.some((s, i) => i < 12 && (i % 2 === 0) === (g.myColor === 'w') && s.startsWith('Q'))).length / Math.max(1, games.length);

  const structures = Object.entries(
    groupBy(games.filter((g) => g.fens.length > 30), (g) => structureOf(g.fens[30], g.myColor))
  ).map(([name, gs]) => ({ name, ...wdl(gs) })).sort((a, b) => a.score - b.score);

  const mob = games.filter((g) => g.fens.length > 40).map((g) => {
    const mine: number[] = [], theirs: number[] = [];
    for (let i = 20; i <= Math.min(50, g.fens.length - 1); i += 2) {
      mine.push(mobility(g.fens[i], g.myColor));
      theirs.push(mobility(g.fens[i], g.myColor === 'w' ? 'b' : 'w'));
    }
    return { mine: avg(mine), theirs: avg(theirs) };
  });

  const timeLosses = games.filter((g) => g.result === 'L' && g.howEnded === 'timeout').length;
  const lowClockLosses = games.filter((g) => {
    if (g.result !== 'L') return false;
    const myClocks = g.clocks.filter((_, i) => (i % 2 === 0) === (g.myColor === 'w')).filter((c): c is number => c != null);
    const last = myClocks.at(-1);
    return last != null && last < Math.max(10, g.base * 0.08);
  }).length;

  const rv = (k: number[]) => Math.round(avg(k));
  const stats = {
    total: games.length,
    analysedCount: analysed.length,
    overall: wdl(games),
    byColor, byTime,
    openingRows, weakestOpening,
    phase: { opening: rv(phaseLoss.opening), middlegame: rv(phaseLoss.middlegame), endgame: rv(phaseLoss.endgame) },
    decided,
    tendencies: {
      castleRate, castleMove, earlyQueen,
      tradesAheadPct: tradeOpportunitiesAhead ? tradesAhead / tradeOpportunitiesAhead : NaN,
      tradesBehindPct: tradeOpportunitiesBehind ? tradesBehind / tradeOpportunitiesBehind : NaN,
      structures,
      mobility: { mine: avg(mob.map((m) => m.mine)), theirs: avg(mob.map((m) => m.theirs)) },
      timeLosses, lowClockLosses,
      blundersPer100: myMoves ? (blunders / myMoves) * 100 : NaN,
    },
    tactics: { missedMotifs, hanging, missedMates, conversion: winningGames ? converted / winningGames : NaN, winningGames, blunders, mistakes },
    avgAccuracy: avg(analysed.map((g) => accuracy(reviews.get(g.rec.id)!, g.myColor))),
  };
  return stats;
}
type BaseStats = ReturnType<typeof baseStats>;

export function computeStats(parsed: ParsedGame[], analyses: Record<string, GameAnalysis>) {
  const s = baseStats(parsed, analyses);
  return { ...s, weaknesses: rankWeaknesses(s) };
}
export type Stats = ReturnType<typeof computeStats>;

function rankWeaknesses(s: BaseStats): Weakness[] {
  const out: Weakness[] = [];
  const t = s.tendencies, tac = s.tactics;
  if (!isNaN(t.blundersPer100)) out.push({ id: 'blunders', title: 'Pieces left hanging', detail: `${t.blundersPer100.toFixed(1)} blunders per 100 moves, ${tac.hanging} pieces dropped to a direct capture.`, score: t.blundersPer100 * 12 + tac.hanging * 2, lesson: { label: 'Blunder-check routine: checks, captures, threats', to: 'puzzles' }, puzzles: { label: 'Hanging piece set', theme: 'hangingPiece' } });
  const motifs = Object.entries(tac.missedMotifs).filter(([k]) => k !== 'Positional / quiet move').sort((a, b) => b[1] - a[1]);
  if (motifs[0]) {
    const theme = motifs[0][0] === 'Fork' ? 'fork' : motifs[0][0] === 'Mate' ? 'mateIn2' : motifs[0][0] === 'Hanging piece' || motifs[0][0] === 'Winning capture' ? 'hangingPiece' : motifs[0][0] === 'Promotion' ? 'promotion' : 'fork';
    out.push({ id: 'missed', title: `Missed tactics: ${motifs[0][0].toLowerCase()}`, detail: `${motifs[0][1]} missed ${motifs[0][0].toLowerCase()} chances; ${tac.missedMates} missed mates.`, score: motifs[0][1] * 8 + tac.missedMates * 6, lesson: { label: 'Traps & tactics in the Academy', to: 'learn' }, puzzles: { label: `${motifs[0][0]} puzzles`, theme } });
  }
  if (!isNaN(tac.conversion) && tac.winningGames >= 2) out.push({ id: 'conversion', title: 'Converting winning positions', detail: `You won ${Math.round(tac.conversion * 100)}% of games where you were +3 or better.`, score: (1 - tac.conversion) * 60, lesson: { label: 'Endgame concepts on the dashboard', to: 'home' }, puzzles: { label: 'Endgame puzzles', theme: 'endgame' } });
  if (s.weakestOpening && s.weakestOpening.score < 50) out.push({ id: 'opening', title: `Opening: ${s.weakestOpening.name}`, detail: `Score ${s.weakestOpening.score}% over ${s.weakestOpening.games} games.`, score: (50 - s.weakestOpening.score) * 0.9 + s.weakestOpening.games, lesson: { label: s.weakestOpening.academy ? `Academy: ${s.weakestOpening.academy.name}` : 'Build your repertoire', to: s.weakestOpening.academy ? `learn/${s.weakestOpening.academy.openingId}/${s.weakestOpening.academy.variationId}` : 'learn' }, puzzles: { label: 'Opening puzzles', theme: 'opening' } });
  if (t.lowClockLosses >= 2) out.push({ id: 'time', title: 'Time trouble', detail: `${t.lowClockLosses} losses with under 10% of your clock left (${t.timeLosses} on time).`, score: t.lowClockLosses * 6, lesson: { label: 'Puzzle Rush for speed', to: 'puzzles' }, puzzles: { label: 'Puzzle Rush', theme: 'rush' } });
  const worstPhase = (Object.entries(s.phase) as [string, number][]).filter(([, v]) => !isNaN(v)).sort((a, b) => b[1] - a[1])[0];
  if (worstPhase && worstPhase[1] > 40) out.push({ id: 'phase', title: `${worstPhase[0][0].toUpperCase() + worstPhase[0].slice(1)} accuracy`, detail: `Average ${worstPhase[1]} centipawn loss per move in the ${worstPhase[0]}.`, score: worstPhase[1] * 0.5, lesson: { label: worstPhase[0] === 'endgame' ? 'Endgame concepts' : worstPhase[0] === 'opening' ? 'Openings Academy' : 'Middlegame tactics', to: worstPhase[0] === 'opening' ? 'learn' : worstPhase[0] === 'endgame' ? 'home' : 'puzzles' }, puzzles: { label: worstPhase[0] === 'endgame' ? 'Endgame puzzles' : 'Rated puzzles', theme: worstPhase[0] === 'endgame' ? 'endgame' : 'rated' } });
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}
