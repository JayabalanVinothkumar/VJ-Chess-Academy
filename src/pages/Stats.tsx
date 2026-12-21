import { useMemo, useState } from 'react';
import { Card, Button, Pill, CountUp, BlurWords, Empty } from '../components/Glass';
import { useGames, analyseAll, stopBatch } from '../lib/gameStore';
import { computeStats, type WDL } from '../lib/stats';
import { MistakeCoach } from '../components/MistakeCoach';

const pct = (x: number) => (isNaN(x) ? '–' : `${Math.round(x * 100)}%`);
const num = (x: number, d = 0) => (isNaN(x) ? '–' : x.toFixed(d));

/** Win/draw/loss stacked bar with labels (colour is never the only cue). */
function WDLBar({ r, label }: { r: WDL; label: string }) {
  const seg = (n: number, color: string, name: string) => n > 0 && (
    <div className="h-full first:rounded-l-md last:rounded-r-md" style={{ width: `${(n / r.n) * 100}%`, background: color }} title={`${name}: ${n} (${Math.round((n / r.n) * 100)}%)`} />
  );
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="w-28 shrink-0 truncate" title={label}>{label}</div>
      <div className="flex-1 flex h-3.5 gap-[2px] bg-white/5 rounded-md" role="img" aria-label={`${label}: ${r.w} wins, ${r.d} draws, ${r.l} losses`}>
        {seg(r.w, '#3fbf5f', 'Wins')}{seg(r.d, '#9aa4b5', 'Draws')}{seg(r.l, '#ff4d5e', 'Losses')}
      </div>
      <div className="w-36 shrink-0 text-right tabular-nums text-white/80 text-xs sm:text-sm whitespace-nowrap">{r.w}W {r.d}D {r.l}L · <b>{r.score}%</b></div>
    </div>
  );
}

function HBar({ label, value, max, suffix = '', title }: { label: string; value: number; max: number; suffix?: string; title?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm" title={title}>
      <div className="w-28 shrink-0 capitalize">{label}</div>
      <div className="flex-1 h-3.5 bg-white/5 rounded-md overflow-hidden"><div className="h-full rounded-r-md bg-[#6aa8ff]" style={{ width: `${isNaN(value) ? 0 : Math.min(100, (value / max) * 100)}%` }} /></div>
      <div className="w-16 text-right tabular-nums">{num(value)}{suffix}</div>
    </div>
  );
}

export default function Stats() {
  const games = useGames();
  const stats = useMemo(() => computeStats(games.parsed, games.analyses), [games.parsed, games.analyses]);
  const [showTable, setShowTable] = useState(false);
  if (!games.parsed.length) return <Card className="p-8"><Empty>No games loaded yet. Connect Chess.com in the Review tab.</Empty></Card>;
  const t = stats.tendencies, tac = stats.tactics;
  const phaseMax = Math.max(60, ...Object.values(stats.phase).filter((x) => !isNaN(x)));
  const missed = Object.entries(tac.missedMotifs).sort((a, b) => b[1] - a[1]);
  const unanalysed = games.parsed.length - stats.analysedCount;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <BlurWords text="Coach" className="text-2xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70 text-sm">{stats.total} games · engine stats from {stats.analysedCount} analysed game{stats.analysedCount === 1 ? '' : 's'}</p>
        </div>
        <div className="flex items-center gap-2">
          {games.demo && <Pill color="#f2c14e">Demo data</Pill>}
          {unanalysed > 0 && (games.batch.running
            ? <Button onClick={stopBatch}>Analysing {games.batch.done}/{games.batch.total} · Stop</Button>
            : <Button variant="primary" onClick={() => analyseAll(games.parsed.map((g) => g.rec.id))}>Analyse {unanalysed} more game{unanalysed > 1 ? 's' : ''}</Button>)}
        </div>
      </header>

      <MistakeCoach />
      <h2 className="font-bold text-lg px-1 pt-2">Your stats</h2>
      <Card className="p-5 sm:p-6">
        <h2 className="font-bold text-lg mb-1">🛣️ Path to 1500</h2>
        <p className="text-sm text-white/70 mb-4">Your three biggest leaks, ranked by how many points they cost.</p>
        {stats.weaknesses.length ? (
          <div className="grid gap-3 md:grid-cols-3">
            {stats.weaknesses.map((w, i) => (
              <Card key={w.id} tilt className="p-4 !rounded-3xl bg-white/5">
                <div className="text-xs text-white/60">Priority {i + 1}</div>
                <div className="font-bold">{w.title}</div>
                <p className="text-sm text-white/80 mt-1">{w.detail}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <a href={`#/${w.lesson.to}`}><Button className="!py-1 !px-3 !text-xs">📚 {w.lesson.label}</Button></a>
                  <a href={`#/puzzles?${w.puzzles.theme === 'rush' ? 'mode=rush' : w.puzzles.theme === 'opening' ? 'mode=opening' : w.puzzles.theme === 'rated' ? 'mode=rated' : 'mode=themed&theme=' + w.puzzles.theme}`}><Button className="!py-1 !px-3 !text-xs">🧩 {w.puzzles.label}</Button></a>
                </div>
              </Card>
            ))}
          </div>
        ) : <Empty>Analyse a few games to find your weaknesses.</Empty>}
        <div className="mt-4 p-4 rounded-2xl bg-white/5 border border-white/10 text-sm">
          <div className="font-semibold mb-1">Weekly plan</div>
          <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-1 list-disc pl-5 text-white/85">
            <li>Mon/Wed/Fri: 15 puzzles{stats.weaknesses[0] ? ` focused on “${stats.weaknesses[0].puzzles.label}”` : ''}.</li>
            <li>Tue/Thu: one Academy drill + recall of due lines.</li>
            <li>Sat: play 5–8 blitz games, no pre-moves in critical spots.</li>
            <li>Sun: review every loss with the coach summary; turn blunders into puzzles.</li>
          </ul>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 space-y-2.5">
          <h2 className="font-bold text-lg">Results</h2>
          <WDLBar r={stats.overall} label="All games" />
          <WDLBar r={stats.byColor.white} label="As White" />
          <WDLBar r={stats.byColor.black} label="As Black" />
          {Object.entries(stats.byTime).map(([k, v]) => <WDLBar key={k} r={v} label={k[0].toUpperCase() + k.slice(1)} />)}
          <div className="flex gap-4 text-xs text-white/60 pt-1"><span>■ <span className="text-best">Win</span></span><span>■ Draw</span><span>■ <span className="text-blunder">Loss</span></span></div>
        </Card>
        <Card className="p-5 space-y-2.5">
          <h2 className="font-bold text-lg">Phase analysis</h2>
          <p className="text-xs text-white/60">Average centipawn loss per move (lower is better).</p>
          {(['opening', 'middlegame', 'endgame'] as const).map((p) => <HBar key={p} label={p} value={stats.phase[p]} max={phaseMax} title={`${p}: ${num(stats.phase[p])} cp per move`} />)}
          <div className="text-sm pt-2">Games decided by your first big error in: {(['opening', 'middlegame', 'endgame'] as const).map((p) => <Pill key={p} className="ml-1">{p} {stats.decided[p]}</Pill>)}</div>
          <div className="text-sm">Average accuracy: <b><CountUp value={stats.avgAccuracy} decimals={1} /></b></div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-bold text-lg">Opening performance</h2>
        </div>
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-sm min-w-[620px]">
            <thead className="text-xs text-white/60 text-left"><tr><th className="py-1.5">Opening</th><th>Games</th><th>Score</th><th>W/D/L</th><th>Avg accuracy</th><th>Eval @ move 10</th><th /></tr></thead>
            <tbody>
              {stats.openingRows.slice(0, 15).map((r) => {
                const weakest = stats.weakestOpening?.name === r.name;
                return (
                  <tr key={r.name} className={`border-t border-white/10 ${weakest ? 'bg-blunder/15' : ''}`}>
                    <td className="py-1.5">{weakest && <span title="Weakest line" aria-label="Weakest line">⚠️ </span>}{r.name}</td>
                    <td className="tabular-nums">{r.games}</td>
                    <td className="tabular-nums font-semibold">{r.score}%</td>
                    <td className="tabular-nums text-white/70">{r.wdl.w}/{r.wdl.d}/{r.wdl.l}</td>
                    <td className="tabular-nums">{num(r.accuracy, 1)}</td>
                    <td className="tabular-nums">{isNaN(r.eval10) ? '–' : `${r.eval10 >= 0 ? '+' : ''}${(r.eval10 / 100).toFixed(1)}`}</td>
                    <td>{r.academy && <a className="underline text-[#8fc0ff] whitespace-nowrap" href={`#/learn/${r.academy.openingId}/${r.academy.variationId}`}>Lesson →</a>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-bold text-lg mb-2">Strategic tendencies</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 text-sm">
            <dt>Games where you castled</dt><dd className="tabular-nums font-semibold">{pct(t.castleRate)}</dd>
            <dt>Average castling move</dt><dd className="tabular-nums font-semibold">{num(t.castleMove, 1)}</dd>
            <dt>Queen moved in the first 6 moves</dt><dd className="tabular-nums font-semibold">{pct(t.earlyQueen)}</dd>
            <dt>Trades when ahead (+1.5)</dt><dd className="tabular-nums font-semibold">{pct(t.tradesAheadPct)}</dd>
            <dt>Trades when behind (−1.5)</dt><dd className="tabular-nums font-semibold">{pct(t.tradesBehindPct)}</dd>
            <dt>Piece mobility (you vs opponent, moves 10–25)</dt><dd className="tabular-nums font-semibold">{num(t.mobility.mine, 1)} vs {num(t.mobility.theirs, 1)}</dd>
            <dt>Losses in time trouble / on time</dt><dd className="tabular-nums font-semibold">{t.lowClockLosses} / {t.timeLosses}</dd>
            <dt>Blunders per 100 moves</dt><dd className="tabular-nums font-semibold">{num(t.blundersPer100, 1)}</dd>
          </dl>
          <h3 className="font-semibold mt-4 mb-1 text-sm">Pawn structures (worst first, at move 15)</h3>
          <div className="space-y-1.5">{t.structures.slice(0, 5).map((s) => <WDLBar key={s.name} r={s} label={s.name} />)}</div>
        </Card>
        <Card className="p-5">
          <h2 className="font-bold text-lg mb-2">Tactical stats</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 text-sm mb-3">
            <dt>Pieces left hanging</dt><dd className="tabular-nums font-semibold">{tac.hanging}</dd>
            <dt>Missed mates</dt><dd className="tabular-nums font-semibold">{tac.missedMates}</dd>
            <dt>Blunders / mistakes</dt><dd className="tabular-nums font-semibold">{tac.blunders} / {tac.mistakes}</dd>
            <dt>Winning positions converted ({tac.winningGames} games ≥ +3)</dt><dd className="tabular-nums font-semibold">{pct(tac.conversion)}</dd>
          </dl>
          <h3 className="font-semibold mb-1 text-sm">Missed tactics by theme</h3>
          {missed.length ? <div className="space-y-1.5">{missed.map(([k, v]) => <HBar key={k} label={k} value={v} max={missed[0][1]} title={`${k}: ${v}`} />)}</div> : <Empty>No missed tactics found in analysed games.</Empty>}
          <Button className="mt-3 !py-1 !text-xs" onClick={() => setShowTable(!showTable)}>{showTable ? 'Hide' : 'Show'} data table</Button>
          {showTable && (
            <table className="w-full text-xs mt-2"><tbody>{missed.map(([k, v]) => <tr key={k} className="border-t border-white/10"><td className="py-1">{k}</td><td className="text-right tabular-nums">{v}</td></tr>)}</tbody></table>
          )}
        </Card>
      </div>
    </div>
  );
}
