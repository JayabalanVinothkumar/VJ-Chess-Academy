import { useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from '../App';
import { go } from '../App';
import { Board, type Arrow } from '../components/Board';
import { Card, Button, Segmented, Pill, Ring, useToast, BlurWords, Empty } from '../components/Glass';
import { EvalBar, EvalGraph, MoveList, Sparkline } from '../components/Analysis';
import { useGames, connect, analyse, loadOlder, clearError, demoUsername } from '../lib/gameStore';
import { classify, accuracy, countCls, explainMove, CLS_META, fmtEval, type ParsedGame, type GameAnalysis, type MoveReview, type Cls } from '../lib/games';
import { applyMove, playMoveSound, useKeyNav } from '../lib/chessUtil';
import { addCustomPuzzle } from '../lib/puzzles';
import { logActivity } from '../lib/activity';
import { engine } from '../lib/engine';
import { load, save, todayKey } from '../lib/storage';

export default function Review({ route }: { route: Route }) {
  const games = useGames();
  const toast = useToast();
  const [filters, setFilters] = useState({ time: 'blitz', color: 'all', result: 'all', opening: 'all' });
  useEffect(() => {
    if (games.error) {
      toast({ kind: 'error', text: games.error.message, action: games.error.kind !== 'notfound' ? { label: 'Retry', run: () => (games.username ? connect(games.username) : undefined) } : undefined });
      clearError();
    }
  }, [games.error]);

  const timeClasses = useMemo(() => [...new Set(games.parsed.map((g) => g.rec.time_class))], [games.parsed]);
  const openings = useMemo(() => [...new Set(games.parsed.map((g) => g.academy?.name ?? g.openingName.split(':')[0]))].sort(), [games.parsed]);
  const list = games.parsed.filter((g) =>
    (filters.time === 'all' || g.rec.time_class === filters.time || (!timeClasses.includes(filters.time) && true)) &&
    (filters.color === 'all' || g.myColor === filters.color) &&
    (filters.result === 'all' || g.result === filters.result) &&
    (filters.opening === 'all' || (g.academy?.name ?? g.openingName.split(':')[0]) === filters.opening)
  );
  const selectedId = route.parts[0] ? decodeURIComponent(route.parts[0]) : list[0]?.rec.id;
  const selected = games.parsed.find((g) => g.rec.id === selectedId) ?? list[0];

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <BlurWords text="Review My Games" className="text-3xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70 text-sm">{games.demo ? <>Showing <b>demo games</b> for “{demoUsername}”. Connect your Chess.com account to review your own.</> : <>Chess.com · <b>{games.username}</b> · {games.parsed.length} games loaded</>}</p>
        </div>
        {games.demo && <Pill color="#f2c14e">Demo data</Pill>}
      </header>
      {games.demo && <ConnectCard />}
      {selected ? <GameReview key={selected.rec.id} game={selected} /> : games.loading ? <Card className="p-8 text-center">Loading games…</Card> : null}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap gap-2 items-center mb-3">
          <h2 className="font-bold text-lg mr-auto">Games</h2>
          <select aria-label="Time class" value={filters.time} onChange={(e) => setFilters({ ...filters, time: e.target.value })} className="bg-white/10 border border-white/20 rounded-full px-3 py-1.5 text-sm">
            <option value="all">All time controls</option>
            {['bullet', 'blitz', 'rapid', 'daily'].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
          <Segmented value={filters.color} onChange={(v) => setFilters({ ...filters, color: v })} options={[{ value: 'all', label: 'All' }, { value: 'w', label: 'White' }, { value: 'b', label: 'Black' }]} />
          <Segmented value={filters.result} onChange={(v) => setFilters({ ...filters, result: v })} options={[{ value: 'all', label: 'All' }, { value: 'W', label: 'W' }, { value: 'L', label: 'L' }, { value: 'D', label: 'D' }]} />
          <select aria-label="Opening" value={filters.opening} onChange={(e) => setFilters({ ...filters, opening: e.target.value })} className="bg-white/10 border border-white/20 rounded-full px-3 py-1.5 text-sm max-w-[200px]">
            <option value="all">All openings</option>
            {openings.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        {list.length ? <GameTable games={list} selectedId={selected?.rec.id} analyses={games.analyses} /> : <Empty>No games match these filters.</Empty>}
        {!games.demo && <LoadOlder />}
      </Card>
    </div>
  );
}

function ConnectCard() {
  const games = useGames();
  const [name, setName] = useState('');
  return (
    <Card className="p-5 sm:p-6">
      <form className="flex flex-col sm:flex-row gap-3 sm:items-center" onSubmit={(e) => { e.preventDefault(); connect(name); }}>
        <div className="flex-1">
          <label htmlFor="cc-user" className="font-bold text-lg">Enter your Chess.com username</label>
          <p className="text-sm text-white/70">Your public games load automatically (last 3 months, up to 100 games). Saved on this device.</p>
        </div>
        <input id="cc-user" value={name} onChange={(e) => setName(e.target.value)} placeholder="username" autoComplete="off" className="bg-white/10 border border-white/25 rounded-full px-4 py-2.5 sm:w-56 placeholder:text-white/40" />
        <Button variant="primary" type="submit" disabled={!name.trim() || games.loading}>{games.loading ? 'Connecting…' : 'Connect'}</Button>
      </form>
    </Card>
  );
}

function LoadOlder() {
  const games = useGames();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !games.loadingOlder) loadOlder(); });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [games.loadingOlder]);
  return <div ref={ref} className="text-center mt-4"><Button onClick={() => loadOlder()} disabled={games.loadingOlder}>{games.loadingOlder ? 'Loading older games…' : 'Load older games'}</Button></div>;
}

const RES = { W: { label: 'W', color: '#3fbf5f' }, L: { label: 'L', color: '#ff4d5e' }, D: { label: 'D', color: '#9aa4b5' } };

function GameTable({ games, selectedId, analyses }: { games: ParsedGame[]; selectedId?: string; analyses: Record<string, GameAnalysis> }) {
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full text-sm min-w-[680px]">
        <thead className="text-white/60 text-xs text-left">
          <tr><th className="py-2 pl-2">Date</th><th>Opponent</th><th>Colour</th><th>Result</th><th>Time</th><th>Opening</th><th>Accuracy</th><th>Eval</th></tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const a = analyses[g.rec.id];
            const acc = a ? accuracy(classify(g, a), g.myColor) : g.rec.accuracies ? (g.myColor === 'w' ? g.rec.accuracies.white : g.rec.accuracies.black) : null;
            return (
              <tr key={g.rec.id} onClick={() => go(`review/${encodeURIComponent(g.rec.id)}`)} className={`cursor-pointer border-t border-white/10 ${selectedId === g.rec.id ? 'bg-white/15' : 'hover:bg-white/5'}`} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go(`review/${encodeURIComponent(g.rec.id)}`)}>
                <td className="py-2 pl-2 whitespace-nowrap">{g.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td>
                <td className="whitespace-nowrap">{g.opponent} <span className="text-white/50">({g.oppRating})</span></td>
                <td><span className={`inline-block w-3.5 h-3.5 rounded-sm border border-white/40 align-middle ${g.myColor === 'w' ? 'bg-white' : 'bg-neutral-800'}`} aria-label={g.myColor === 'w' ? 'White' : 'Black'} /></td>
                <td><span className="inline-grid place-items-center w-6 h-6 rounded-full text-xs font-bold text-black" style={{ background: RES[g.result].color }} aria-label={g.result === 'W' ? 'Win' : g.result === 'L' ? 'Loss' : 'Draw'}>{RES[g.result].label}</span></td>
                <td className="whitespace-nowrap">{fmtTC(g.rec.time_control)}</td>
                <td className="max-w-[220px] truncate" title={g.openingName}>{g.openingName}</td>
                <td className="tabular-nums">{acc != null ? acc.toFixed(1) : <span className="text-white/40">–</span>}</td>
                <td><Sparkline evals={a?.evals ?? []} me={g.myColor} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
const fmtTC = (tc: string) => { const [b, inc] = tc.split('+'); const m = +b / 60; return `${m >= 1 ? m : b + 's'}${inc ? '+' + inc : ''}`; };

function GameReview({ game }: { game: ParsedGame }) {
  const games = useGames();
  const toast = useToast();
  const analysis = games.analyses[game.rec.id];
  const progress = games.progress[game.rec.id] ?? 0;
  const [ply, setPly] = useState(game.sans.length);
  const [showBest, setShowBest] = useState(false);
  const [engineState, setEngineState] = useState<'idle' | 'running' | 'unavailable'>('idle');
  const orientation = game.myColor;

  useEffect(() => {
    // Log one review per game per day for the daily plan.
    const k = 'reviewed:' + todayKey();
    const done = load<string[]>(k, []);
    if (!done.includes(game.rec.id)) { save(k, [...done, game.rec.id]); logActivity('reviews'); }
    if (!analysis) {
      setEngineState('running');
      engine.init().then((ok) => {
        if (!ok) { setEngineState('unavailable'); return; }
        analyse(game.rec.id).then(() => setEngineState('idle')).catch(() => setEngineState('unavailable'));
      });
    }
  }, [game.rec.id]);

  const reviews = useMemo(() => (analysis ? classify(game, analysis) : null), [analysis, game]);
  const step = (d: number) => {
    const j = Math.max(0, Math.min(game.sans.length, ply + d));
    if (j === ply + 1) { const r = applyMove(game.fens[ply], game.ucis[ply]); r && playMoveSound(r.move); }
    setPly(j);
  };
  useEffect(() => { const h = useKeyNav(() => step(-1), () => step(1), () => setPly(0), () => setPly(game.sans.length)); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); });

  const cur = reviews?.[ply - 1];
  const evalNow = analysis?.evals[ply] ?? 0;
  const arrows: Arrow[] = [];
  if (cur && cur.cls !== 'best' && cur.cls !== 'book' && cur.cls !== 'brilliant' && cur.cls !== 'great' && cur.best) arrows.push({ from: cur.best.slice(0, 2), to: cur.best.slice(2, 4), color: 'green' });
  if (showBest && analysis?.best[ply]) arrows.push({ from: analysis.best[ply].slice(0, 2), to: analysis.best[ply].slice(2, 4), color: 'blue' });
  const lastMove = ply ? [game.ucis[ply - 1].slice(0, 2), game.ucis[ply - 1].slice(2, 4)] as [string, string] : null;
  const hl: Record<string, string> = cur ? { [cur.uci.slice(2, 4)]: CLS_META[cur.cls].color + '66' } : {};
  const engineLine = analysis?.lines[ply] ? pvToSan(game.fens[ply], analysis.lines[ply]) : '';

  const practice = () => {
    if (!reviews || !analysis) return;
    const mine = reviews.filter((m) => m.color === game.myColor && (m.cls === 'blunder' || m.cls === 'mistake' || m.cls === 'miss') && m.ply > 0);
    mine.forEach((m) => {
      const pv = (analysis.lines[m.ply] || analysis.best[m.ply]).split(' ').filter(Boolean);
      const solverMoves = pv.slice(0, pv.length >= 3 ? 3 : 1);
      addCustomPuzzle({ id: `G-${game.rec.id}-${m.ply}`, fen: game.fens[m.ply - 1], moves: [game.ucis[m.ply - 1], ...solverMoves], rating: Math.max(600, game.myRating), themes: ['fromYourGame'], opening: '', custom: true, note: `From your game vs ${game.opponent}, move ${Math.floor(m.ply / 2) + 1}.` });
    });
    toast({ kind: 'success', text: `${mine.length} position${mine.length === 1 ? '' : 's'} added to “Review mistakes”.`, action: { label: 'Open', run: () => go('puzzles?mode=review') } });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,600px)_1fr] items-start">
      <div className="lg:sticky lg:top-4">
        <div className="flex items-center justify-between text-sm mb-2 px-1">
          <span><b>{orientation === 'w' ? game.rec.black.username : game.rec.white.username}</b> ({orientation === 'w' ? game.rec.black.rating : game.rec.white.rating})</span>
          <ClockAt game={game} ply={ply} color={orientation === 'w' ? 'b' : 'w'} />
        </div>
        <div className="flex gap-2">
          <EvalBar cp={evalNow} orientation={orientation} />
          <div className="flex-1"><Board fen={game.fens[ply]} orientation={orientation} movable="none" lastMove={lastMove} arrows={arrows} highlights={hl} /></div>
        </div>
        <div className="flex items-center justify-between text-sm mt-2 px-1">
          <span><b>{orientation === 'w' ? game.rec.white.username : game.rec.black.username}</b> ({game.myRating})</span>
          <ClockAt game={game} ply={ply} color={orientation} />
        </div>
        <div className="flex justify-center gap-2 mt-3">
          <Button onClick={() => setPly(0)} aria-label="Start">⏮</Button><Button onClick={() => step(-1)} aria-label="Back">◀</Button><Button onClick={() => step(1)} aria-label="Forward">▶</Button><Button onClick={() => setPly(game.sans.length)} aria-label="End">⏭</Button>
        </div>
      </div>
      <div className="space-y-4">
        <Card className="p-4" reveal={false}>
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="font-bold truncate">{game.openingName}</div>
              <div className="text-xs text-white/60">{game.date.toLocaleString()} · {fmtTC(game.rec.time_control)} · {game.result === 'W' ? 'Won' : game.result === 'L' ? 'Lost' : 'Draw'} ({game.howEnded})</div>
            </div>
            {game.rec.url && <a href={game.rec.url} target="_blank" rel="noreferrer" className="text-xs underline text-white/70">Chess.com ↗</a>}
          </div>
          {!analysis && (
            <div className="flex items-center gap-3 mt-3">
              <Ring value={progress} size={48} stroke={5} label="Analysis progress"><span className="text-[10px] font-bold">{Math.round(progress * 100)}%</span></Ring>
              <span className="text-sm text-white/80">{engineState === 'unavailable' ? 'Engine unavailable in this browser – move classifications need Stockfish.' : 'Stockfish is analysing this game…'}</span>
            </div>
          )}
          {cur && (
            <div className="mt-3 p-3 rounded-2xl border" style={{ borderColor: CLS_META[cur.cls].color + '88', background: CLS_META[cur.cls].color + '1f' }} role="status">
              <span className="font-bold" style={{ color: CLS_META[cur.cls].color }}>{CLS_META[cur.cls].icon} {cur.san} is {['a', 'e', 'i', 'o', 'u'].includes(CLS_META[cur.cls].label[0].toLowerCase()) ? 'an' : 'a'} {CLS_META[cur.cls].label.toLowerCase()} move</span>
              <span className="text-white/70 text-sm"> · eval {fmtEval(analysis!.evals[ply])}</span>
              {['mistake', 'blunder', 'miss', 'inaccuracy'].includes(cur.cls) && cur.bestSan && <div className="text-sm mt-1">Best was <b>{cur.bestSan}</b> (green arrow).</div>}
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <Button onClick={() => setShowBest(!showBest)} disabled={!analysis}>{showBest ? 'Hide' : 'Show'} best move</Button>
            <Button onClick={practice} disabled={!reviews}>Practice my mistakes</Button>
          </div>
          {showBest && engineLine && <div className="text-sm mt-2 text-white/80">Engine line: <span className="font-mono">{engineLine}</span></div>}
          {analysis && <EvalGraph className="mt-3" evals={analysis.evals} current={ply} onSelect={setPly} marks={(reviews ?? []).filter((m) => m.cls === 'blunder' || m.cls === 'mistake' || m.cls === 'brilliant' || m.cls === 'miss').map((m) => ({ ply: m.ply + 1, color: CLS_META[m.cls].color }))} />}
          <MoveList className="mt-3 max-h-64" moves={game.sans.map((san, i) => ({ san, cls: reviews?.[i]?.cls }))} current={ply} onSelect={setPly} />
        </Card>
        {reviews && analysis && <CoachSummary game={game} reviews={reviews} analysis={analysis} onJump={setPly} />}
      </div>
    </div>
  );
}

function pvToSan(fen: string, pv: string) {
  let f = fen;
  const out: string[] = [];
  for (const u of pv.split(' ')) { const r = applyMove(f, u); if (!r) break; out.push(r.move.san); f = r.fen; }
  return out.join(' ');
}

function ClockAt({ game, ply, color }: { game: ParsedGame; ply: number; color: 'w' | 'b' }) {
  // clocks[i] = time left after ply i for the side that moved
  let t: number | null = null;
  for (let i = ply - 1; i >= 0; i--) if ((i % 2 === 0) === (color === 'w') && game.clocks[i] != null) { t = game.clocks[i]; break; }
  if (t == null) t = game.base;
  const low = t < 10;
  return <span className={`font-mono px-2 py-0.5 rounded-lg ${low ? 'bg-blunder/40' : 'bg-white/10'}`} aria-label="Clock">{Math.floor(t / 60)}:{String(Math.floor(t % 60)).padStart(2, '0')}</span>;
}

function CoachSummary({ game, reviews, analysis, onJump }: { game: ParsedGame; reviews: MoveReview[]; analysis: GameAnalysis; onJump: (p: number) => void }) {
  const accW = accuracy(reviews, 'w'), accB = accuracy(reviews, 'b');
  const cW = countCls(reviews, 'w'), cB = countCls(reviews, 'b');
  const mine = reviews.filter((m) => m.color === game.myColor);
  const critical = [...mine].sort((a, b) => b.wpLoss - a.wpLoss)[0];
  const takeaways: string[] = [];
  const myC = game.myColor === 'w' ? cW : cB;
  const blunderPhase = mine.filter((m) => m.cls === 'blunder');
  if (blunderPhase.length) takeaways.push(`You made ${blunderPhase.length} blunder${blunderPhase.length > 1 ? 's' : ''}. Before every move ask: what does my opponent's last move attack, and is everything of mine protected?`);
  const misses = mine.filter((m) => m.cls === 'miss').length;
  if (misses) takeaways.push(`You missed ${misses} chance${misses > 1 ? 's' : ''} to punish a mistake. When your opponent errs, look for checks, captures and threats first.`);
  const early = mine.filter((m) => m.ply < 20 && m.cpLoss > 100).length;
  if (early) takeaways.push(`${early} costly move${early > 1 ? 's' : ''} in the opening. Drill this line in the Academy${game.academy ? ` (${game.academy.name})` : ''}.`);
  const myClocks = game.clocks.filter((_, i) => (i % 2 === 0) === (game.myColor === 'w')).filter((c): c is number => c != null);
  if (myClocks.length && myClocks.at(-1)! < Math.max(10, game.base * 0.08)) takeaways.push('You ran low on time. Spend less in the opening by playing your prepared moves quickly.');
  const castled = game.sans.some((s, i) => (i % 2 === 0) === (game.myColor === 'w') && s.startsWith('O-O'));
  if (!castled && game.sans.length > 30) takeaways.push('You never castled. Get your king safe before starting operations.');
  if (myC.best + myC.excellent + myC.great + myC.brilliant > mine.length * 0.5) takeaways.push('Over half of your moves were best or excellent – your calculation is improving.');
  while (takeaways.length < 3) takeaways.push(['Review the eval graph: the steepest drop is where the game turned.', 'Try "Practice my mistakes" to turn this game into puzzles.', 'Play through the engine line on your critical moment to see the idea you missed.'][takeaways.length]);
  const rows: Cls[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
  return (
    <Card className="p-5">
      <h2 className="font-bold text-lg mb-3">🧑‍🏫 Coach summary</h2>
      <div className="grid grid-cols-2 gap-3 mb-4">
        {(['w', 'b'] as const).map((c) => (
          <div key={c} className={`p-3 rounded-2xl text-center ${c === game.myColor ? 'bg-white/15 border border-white/30' : 'bg-white/5'}`}>
            <div className="text-xs text-white/60">{c === 'w' ? game.rec.white.username : game.rec.black.username}{c === game.myColor ? ' (you)' : ''}</div>
            <div className="text-3xl font-extrabold tabular-nums">{(c === 'w' ? accW : accB).toFixed(1)}</div>
            <div className="text-xs text-white/60">accuracy</div>
          </div>
        ))}
      </div>
      <table className="w-full text-sm mb-4">
        <tbody>
          {rows.map((k) => (
            <tr key={k} className="border-t border-white/5">
              <td className="py-1 tabular-nums text-center w-10">{cW[k]}</td>
              <td className="py-1"><span className="inline-flex items-center gap-2"><span className="inline-grid place-items-center w-5 h-5 rounded-full text-[10px] font-black" style={{ background: CLS_META[k].color }} aria-hidden>{CLS_META[k].icon.length <= 2 ? CLS_META[k].icon : ''}</span>{CLS_META[k].label}</span></td>
              <td className="py-1 tabular-nums text-center w-10">{cB[k]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {critical && critical.wpLoss > 8 && (
        <div className="p-3 rounded-2xl bg-blunder/15 border border-blunder/40 mb-3">
          <div className="font-semibold">Critical moment</div>
          <p className="text-sm mt-1">{explainMove(game, analysis, critical)}</p>
          <Button className="mt-2 !py-1" onClick={() => onJump(critical.ply + 1)}>Jump to move {Math.floor(critical.ply / 2) + 1}</Button>
        </div>
      )}
      <div className="font-semibold mb-1">3 takeaways</div>
      <ol className="list-decimal pl-5 space-y-1 text-sm text-white/90">{takeaways.slice(0, 3).map((t, i) => <li key={i}>{t}</li>)}</ol>
    </Card>
  );
}
