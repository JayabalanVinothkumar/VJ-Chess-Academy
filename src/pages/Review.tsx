import { useEffect, useMemo, useRef, useState } from 'react';
import { GameReview } from '../components/ReviewView';
import type { Route } from '../App';
import { go } from '../App';
import { Board, type Arrow } from '../components/Board';
import { Card, Button, Segmented, Pill, Ring, useToast, BlurWords, Empty } from '../components/Glass';
import { EvalBar, EvalGraph, MoveList, Sparkline } from '../components/Analysis';
import { useGames, connect, loadOlder, clearError, demoUsername, refreshLatest, getGameState } from '../lib/gameStore';
import { classify, accuracy, countCls, explainMove, CLS_META, fmtEval, type ParsedGame, type GameAnalysis, type MoveReview, type Cls } from '../lib/games';
import { applyMove, playMoveSound, useKeyNav } from '../lib/chessUtil';
import { addCustomPuzzle } from '../lib/puzzles';
import { logActivity } from '../lib/activity';
import { engine } from '../lib/engine';
import { load, save, todayKey } from '../lib/storage';

let autoRefreshed = false;

export default function Review({ route }: { route: Route }) {
  const games = useGames();
  const toast = useToast();
  const [filters, setFilters] = useState({ time: 'all', color: 'all', result: 'all', opening: 'all' });
  useEffect(() => {
    if (games.error) {
      toast({ kind: 'error', text: games.error.message, action: games.error.kind !== 'notfound' ? { label: 'Retry', run: () => (games.username ? refreshLatest() : undefined) } : undefined });
      clearError();
    }
  }, [games.error]);
  // Connected players: pull in games played since the last visit, once per app session.
  useEffect(() => { if (games.username && !autoRefreshed) { autoRefreshed = true; refreshLatest(); } }, [games.username]);

  const openings = useMemo(() => [...new Set(games.parsed.map((g) => g.academy?.name ?? g.openingName.split(':')[0]))].sort(), [games.parsed]);
  const list = games.parsed.filter((g) =>
    (filters.time === 'all' || g.rec.time_class === filters.time) &&
    (filters.color === 'all' || g.myColor === filters.color) &&
    (filters.result === 'all' || g.result === filters.result) &&
    (filters.opening === 'all' || (g.academy?.name ?? g.openingName.split(':')[0]) === filters.opening)
  );

  // ---- a single game's review, on its own screen with a close button
  const id = route.parts[0] ? decodeURIComponent(route.parts[0]) : null;
  const selected = id ? games.parsed.find((g) => g.rec.id === id) : null;
  if (id) {
    const idx = selected ? games.parsed.indexOf(selected) : -1;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Button onClick={() => go('review')} className="!py-2">‹ Games</Button>
          <div className="flex-1 min-w-0 text-center text-sm">
            {selected && <><b className="truncate">vs {selected.opponent}</b> <span className="text-white/60">· {selected.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></>}
          </div>
          <Button onClick={() => idx > 0 && go(`review/${encodeURIComponent(games.parsed[idx - 1].rec.id)}`)} disabled={idx <= 0} className="!py-2 !px-3" aria-label="Newer game">↑</Button>
          <Button onClick={() => idx >= 0 && idx < games.parsed.length - 1 && go(`review/${encodeURIComponent(games.parsed[idx + 1].rec.id)}`)} disabled={idx < 0 || idx >= games.parsed.length - 1} className="!py-2 !px-3" aria-label="Older game">↓</Button>
          <Button onClick={() => go('review')} className="!py-2 !px-3" aria-label="Close review">✕</Button>
        </div>
        {selected ? <GameReview key={selected.rec.id + (route.query.get('ply') ?? '')} game={selected} initialPly={route.query.get('ply') ? Number(route.query.get('ply')) : undefined} /> : <Card className="p-8 text-center text-white/70">{games.loading ? 'Loading game…' : 'This game is not loaded any more.'} <Button className="ml-2" onClick={() => go('review')}>Back to games</Button></Card>}
      </div>
    );
  }

  // ---- games list (always the starting screen)
  const latest = games.parsed[0];
  const onRefresh = async () => {
    const n = await refreshLatest();
    if (n >= 0) toast({ kind: n ? 'success' : 'info', text: n ? `${n} new game${n > 1 ? 's' : ''} loaded.` : 'You\'re up to date – no new games yet.', action: n ? { label: 'Review', run: () => go(`review/${encodeURIComponent(getGameState().parsed[0].rec.id)}`) } : undefined });
  };
  return (
    <div className="space-y-3 sm:space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <BlurWords text="My Games" className="text-xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70 text-xs sm:text-sm">{games.demo ? <>Demo games for “{demoUsername}”. Connect Chess.com to see yours.</> : <>Chess.com · <b>{games.username}</b> · {games.parsed.length} games</>}</p>
        </div>
        {games.demo ? <Pill color="#f2c14e">Demo data</Pill> : <Button variant="primary" onClick={onRefresh} disabled={games.loading} className="!py-2.5">{games.loading ? 'Checking…' : '⟳ Get latest games'}</Button>}
      </header>
      {games.demo && <ConnectCard />}
      {latest && (
        <Card tilt className="p-4 flex items-center gap-3 cursor-pointer" onClick={() => go(`review/${encodeURIComponent(latest.rec.id)}`)} role="button" tabIndex={0}>
          <span className="grid place-items-center w-11 h-11 rounded-2xl text-lg font-black text-black shrink-0" style={{ background: RES[latest.result].color }}>{RES[latest.result].label}</span>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-white/60">Latest game · {latest.date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
            <div className="font-bold truncate">vs {latest.opponent} ({latest.oppRating})</div>
            <div className="text-xs text-white/70 truncate">{latest.openingName}</div>
          </div>
          <Button variant="primary" className="!py-2.5 shrink-0" onClick={(e) => { e.stopPropagation(); go(`review/${encodeURIComponent(latest.rec.id)}`); }}>Review</Button>
        </Card>
      )}
      <Card className="p-3 sm:p-5">
        <div className="flex gap-2 items-center mb-3 overflow-x-auto scroll-thin -mx-1 px-1 pb-1">
          <select aria-label="Time class" value={filters.time} onChange={(e) => setFilters({ ...filters, time: e.target.value })} className="shrink-0 bg-white/10 border border-white/20 rounded-full px-3 py-1.5 text-sm">
            <option value="all">All times</option>
            {['bullet', 'blitz', 'rapid', 'daily'].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
          <Segmented className="shrink-0" value={filters.color} onChange={(v) => setFilters({ ...filters, color: v })} options={[{ value: 'all', label: 'Both' }, { value: 'w', label: 'White' }, { value: 'b', label: 'Black' }]} />
          <Segmented className="shrink-0" value={filters.result} onChange={(v) => setFilters({ ...filters, result: v })} options={[{ value: 'all', label: 'All' }, { value: 'W', label: 'W' }, { value: 'L', label: 'L' }, { value: 'D', label: 'D' }]} />
          <select aria-label="Opening" value={filters.opening} onChange={(e) => setFilters({ ...filters, opening: e.target.value })} className="shrink-0 bg-white/10 border border-white/20 rounded-full px-3 py-1.5 text-sm max-w-[180px]">
            <option value="all">All openings</option>
            {openings.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        {list.length ? <GameTable games={list} analyses={games.analyses} /> : <Empty>No games match these filters.</Empty>}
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

function GameTable({ games, analyses }: { games: ParsedGame[]; analyses: Record<string, GameAnalysis> }) {
  const open = (g: ParsedGame) => go(`review/${encodeURIComponent(g.rec.id)}`);
  const accOf = (g: ParsedGame) => {
    const a = analyses[g.rec.id];
    return a ? accuracy(classify(g, a), g.myColor) : g.rec.accuracies ? (g.myColor === 'w' ? g.rec.accuracies.white : g.rec.accuracies.black) : null;
  };
  return (
    <>
      {/* phones: tappable rows */}
      <ul className="md:hidden divide-y divide-white/10">
        {games.map((g) => {
          const acc = accOf(g);
          return (
            <li key={g.rec.id}>
              <button onClick={() => open(g)} className="w-full flex items-center gap-3 py-2.5 text-left active:bg-white/10 rounded-xl px-1">
                <span className="grid place-items-center w-8 h-8 rounded-full text-sm font-black text-black shrink-0" style={{ background: RES[g.result].color }} aria-label={g.result === 'W' ? 'Win' : g.result === 'L' ? 'Loss' : 'Draw'}>{RES[g.result].label}</span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-semibold"><span className={`inline-block w-2.5 h-2.5 rounded-sm border border-white/50 ${g.myColor === 'w' ? 'bg-white' : 'bg-neutral-800'}`} aria-hidden /><span className="truncate">{g.opponent}</span><span className="text-white/50 font-normal">{g.oppRating}</span></span>
                  <span className="block text-xs text-white/60 truncate">{g.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {fmtTC(g.rec.time_control)} · {g.openingName}</span>
                </span>
                <span className="text-right shrink-0">
                  <span className="block text-sm font-bold tabular-nums">{acc != null ? acc.toFixed(0) : '–'}</span>
                  <span className="block text-[10px] text-white/50">acc.</span>
                </span>
                <span className="text-white/40" aria-hidden>›</span>
              </button>
            </li>
          );
        })}
      </ul>
      {/* larger screens: table */}
      <div className="hidden md:block overflow-x-auto scroll-thin">
        <table className="w-full text-sm">
          <thead className="text-white/60 text-xs text-left">
            <tr><th className="py-2 pl-2">Date</th><th>Opponent</th><th>Colour</th><th>Result</th><th>Time</th><th>Opening</th><th>Accuracy</th><th>Eval</th></tr>
          </thead>
          <tbody>
            {games.map((g) => {
              const acc = accOf(g);
              return (
                <tr key={g.rec.id} onClick={() => open(g)} className="cursor-pointer border-t border-white/10 hover:bg-white/5" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open(g)}>
                  <td className="py-2 pl-2 whitespace-nowrap">{g.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td>
                  <td className="whitespace-nowrap">{g.opponent} <span className="text-white/50">({g.oppRating})</span></td>
                  <td><span className={`inline-block w-3.5 h-3.5 rounded-sm border border-white/40 align-middle ${g.myColor === 'w' ? 'bg-white' : 'bg-neutral-800'}`} aria-label={g.myColor === 'w' ? 'White' : 'Black'} /></td>
                  <td><span className="inline-grid place-items-center w-6 h-6 rounded-full text-xs font-bold text-black" style={{ background: RES[g.result].color }} aria-label={g.result === 'W' ? 'Win' : g.result === 'L' ? 'Loss' : 'Draw'}>{RES[g.result].label}</span></td>
                  <td className="whitespace-nowrap">{fmtTC(g.rec.time_control)}</td>
                  <td className="max-w-[260px] truncate" title={g.openingName}>{g.openingName}</td>
                  <td className="tabular-nums">{acc != null ? acc.toFixed(1) : <span className="text-white/40">–</span>}</td>
                  <td><Sparkline evals={analyses[g.rec.id]?.evals ?? []} me={g.myColor} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
const fmtTC = (tc: string) => { const [b, inc] = tc.split('+'); const m = +b / 60; return `${m >= 1 ? m + (inc ? '' : ' min') : b + 's'}${inc ? '+' + inc : ''}`; };

