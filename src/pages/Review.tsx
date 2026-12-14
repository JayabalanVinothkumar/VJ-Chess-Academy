import { useEffect, useMemo, useRef, useState } from 'react';
import { GameReview } from '../components/ReviewView';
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
          <BlurWords text="Review My Games" className="text-xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70 text-xs sm:text-sm">{games.demo ? <>Showing <b>demo games</b> for “{demoUsername}”. Connect your Chess.com account to review your own.</> : <>Chess.com · <b>{games.username}</b> · {games.parsed.length} games loaded</>}</p>
        </div>
        {games.demo && <Pill color="#f2c14e">Demo data</Pill>}
      </header>
      {selected ? <GameReview key={selected.rec.id} game={selected} /> : games.loading ? <Card className="p-8 text-center">Loading games…</Card> : null}
      {games.demo && <ConnectCard />}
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

