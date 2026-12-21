// "Fix my mistakes": where the player loses points, and guided puzzle drills per pattern.
import { useEffect, useMemo, useRef, useState } from 'react';
import { go } from '../App';
import { Card, Button, Pill, Ring, Empty } from './Glass';
import { ClsIcon } from './ClsIcon';
import { Confetti } from './Confetti';
import { PuzzleView } from '../pages/Puzzles';
import { useGames, analyseAll, stopBatch } from '../lib/gameStore';
import { collectMistakes, puzzleFromMistake, PATTERNS, type PatternId, type MistakeReport } from '../lib/mistakes';
import { themedSet, recordResult, type Puzzle } from '../lib/puzzles';
import { useStored } from '../lib/storage';
import { SoundManager } from '../lib/sound';
import { logActivity } from '../lib/activity';

type DrillLog = Record<string, { best: number; last: number; runs: number; at: number }>;
export const useDrillLog = () => useStored<DrillLog>('drills', {});

const PHASE_LABEL = { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' } as const;
const PIECE_NAME: Record<string, string> = { P: 'Pawn', N: 'Knight', B: 'Bishop', R: 'Rook', Q: 'Queen', K: 'King' };

export function useMistakeReport(): MistakeReport {
  const games = useGames();
  return useMemo(() => collectMistakes(games.parsed, games.analyses), [games.parsed, games.analyses]);
}

/** Compact "your #1 mistake" card for the Home screen. */
export function TopMistakeCard() {
  const rep = useMistakeReport();
  const top = rep.ranked[0];
  if (!top) return null;
  return (
    <Card tilt className="p-4 sm:p-5 flex items-center gap-4">
      <div className="text-4xl" aria-hidden>{top.info.icon}</div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-white/60">Your #1 mistake</div>
        <div className="font-bold">{top.info.title}</div>
        <div className="text-sm text-white/70">{top.examples.length} times in your last {rep.analysed} games</div>
      </div>
      <Button variant="primary" className="!py-2.5 shrink-0" onClick={() => go(`puzzles?mode=drill&pattern=${top.info.id}`)}>Train</Button>
    </Card>
  );
}

/** The full guide: where mistakes happen + ranked patterns with drills. */
export function MistakeCoach() {
  const games = useGames();
  const rep = useMistakeReport();
  const [log] = useDrillLog();
  const unanalysed = games.parsed.length - rep.analysed;
  const phases = (Object.keys(rep.phases) as (keyof typeof rep.phases)[]).map((k) => ({ k, ...rep.phases[k], rate: rep.phases[k].moves ? (rep.phases[k].errors / rep.phases[k].moves) * 100 : 0 }));
  const worstPhase = [...phases].sort((a, b) => b.rate - a.rate)[0];
  const pieces = Object.entries(rep.pieces).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-3 sm:space-y-4">
      <Card className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="text-3xl" aria-hidden>🧑‍🏫</div>
          <div className="flex-1">
            <h2 className="font-bold text-lg leading-tight">Where you lose points</h2>
            <p className="text-sm text-white/70">From {rep.analysed} analysed game{rep.analysed === 1 ? '' : 's'}: {rep.total} mistakes, blunders and misses – about <b>{rep.per100.toFixed(1)} per 100 moves</b>.</p>
          </div>
        </div>
        {unanalysed > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm p-3 rounded-2xl bg-white/5 border border-white/10">
            <span className="flex-1">{unanalysed} game{unanalysed > 1 ? 's are' : ' is'} not analysed yet. More games make this guide more accurate.</span>
            {games.batch.running
              ? <Button className="!py-1.5" onClick={stopBatch}>Analysing {games.batch.done}/{games.batch.total} · Stop</Button>
              : <Button className="!py-1.5" onClick={() => analyseAll(games.parsed.map((g) => g.rec.id))}>Analyse them</Button>}
          </div>
        )}
        {rep.total > 0 && (
          <>
            <h3 className="font-semibold text-sm mt-4 mb-2">When it happens</h3>
            <div className="grid grid-cols-3 gap-2">
              {phases.map((p) => (
                <div key={p.k} className={`p-2.5 rounded-2xl text-center border ${p.k === worstPhase.k ? 'bg-blunder/15 border-blunder/50' : 'bg-white/5 border-white/10'}`}>
                  <div className="text-xs text-white/70">{PHASE_LABEL[p.k]}</div>
                  <div className="text-xl font-extrabold tabular-nums">{p.errors}</div>
                  <div className="text-[11px] text-white/60">{p.rate.toFixed(1)} per 100 moves</div>
                  {p.k === worstPhase.k && <div className="text-[11px] font-semibold text-blunder mt-0.5">⚠ Weakest</div>}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-3 text-sm">
              <span className="text-white/70">Piece you erred with most:</span>
              {pieces.slice(0, 4).map(([p, n]) => <Pill key={p}>{PIECE_NAME[p]} · {n}</Pill>)}
            </div>
            {rep.timeTrouble > 0 && <p className="text-sm text-white/80 mt-2">⏱ {rep.timeTrouble} of these happened with under 10% of your clock left – <a className="underline" href="#/puzzles?mode=rush">Puzzle Rush</a> builds speed.</p>}
          </>
        )}
      </Card>

      <h2 className="font-bold text-lg px-1">Your mistake patterns</h2>
      {rep.ranked.length === 0 && <Card className="p-6"><Empty>No analysed mistakes yet. Review a few games or tap “Analyse them” above.</Empty></Card>}
      {rep.ranked.slice(0, 5).map((r, i) => {
        const blunders = r.examples.filter((e) => e.review.cls === 'blunder').length;
        const ex = r.examples[0];
        const d = log[r.info.id];
        return (
          <Card key={r.info.id} className={`p-4 sm:p-5 ${i === 0 ? 'ring-2 ring-[#ff9440]/60' : ''}`}>
            <div className="flex items-start gap-3">
              <div className="text-3xl" aria-hidden>{r.info.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-white/60">#{i + 1}{i === 0 ? ' · Fix this first' : ''}</div>
                <h3 className="font-bold text-base sm:text-lg leading-tight">{r.info.title}</h3>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-sm">
                  <span>{r.examples.length} time{r.examples.length > 1 ? 's' : ''}</span>
                  {blunders > 0 && <span className="inline-flex items-center gap-1"><ClsIcon cls="blunder" size={16} /> {blunders} blunder{blunders > 1 ? 's' : ''}</span>}
                  {d && <Pill color={d.best >= 8 ? '#3fbf5f' : '#f2c14e'}>Drill best {d.best}/10</Pill>}
                </div>
              </div>
            </div>
            <p className="text-sm text-white/85 mt-3">{r.info.why}</p>
            <div className="mt-3 p-3 rounded-2xl bg-[#3fbf5f]/10 border border-[#3fbf5f]/30">
              <div className="text-xs font-semibold text-[#7fe09a] mb-1">How to avoid it</div>
              <ul className="text-sm space-y-1 list-disc pl-5">{r.info.rules.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              <Button variant="primary" className="!py-2.5" onClick={() => go(`puzzles?mode=drill&pattern=${r.info.id}`)}>🧩 Train this · 10 puzzles</Button>
              {ex && <Button className="!py-2.5" onClick={() => go(`review/${encodeURIComponent(ex.game.rec.id)}?ply=${ex.review.ply + 1}`)}>See it in your game</Button>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/** Guided drill: intro → up to 5 positions from your games → pool puzzles of the same theme. */
export function Drill({ pattern }: { pattern: PatternId }) {
  const info = PATTERNS[pattern] ?? PATTERNS.hanging;
  const games = useGames();
  const rep = useMistakeReport();
  const [, setLog] = useDrillLog();
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [queue, setQueue] = useState<{ p: Puzzle; fromGame: boolean }[]>([]);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [answered, setAnswered] = useState<boolean | null>(null);
  const [confetti, setConfetti] = useState(0);
  const built = useRef(false);

  const examples = rep.ranked.find((r) => r.info.id === pattern)?.examples ?? [];
  useEffect(() => {
    if (built.current) return;
    built.current = true;
    (async () => {
      const own = examples.slice(0, 5).map((e) => puzzleFromMistake(e, games.analyses[e.game.rec.id])).filter((p): p is Puzzle => !!p).map((p) => ({ p, fromGame: true }));
      const rest = await themedSet({ themes: info.themes.length ? info.themes : ['advantage'], openingOnly: pattern === 'opening', n: 10 - own.length, exclude: new Set(own.map((o) => o.p.id)) });
      setQueue([...own, ...rest.map((p) => ({ p, fromGame: false }))]);
    })();
  }, []);

  const cur = queue[i];
  const onDone = (ok: boolean, secs: number) => {
    recordResult(cur.p, ok, secs, false);
    setAnswered(ok);
    setResults((r) => [...r, ok]);
  };
  const next = () => {
    setAnswered(null);
    if (i + 1 >= queue.length) {
      const score = results.filter(Boolean).length;
      setLog((l) => ({ ...l, [pattern]: { best: Math.max(l[pattern]?.best ?? 0, score), last: score, runs: (l[pattern]?.runs ?? 0) + 1, at: Date.now() } }));
      logActivity('drills');
      if (score >= 8) { setConfetti(Date.now()); SoundManager.play('streak'); } else SoundManager.play('gameEnd');
      setStage('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setI(i + 1);
    if (window.matchMedia('(max-width: 767px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (stage === 'intro') {
    const ownCount = queue.filter((q) => q.fromGame).length;
    return (
      <Card className="p-5 sm:p-6">
        <div className="text-4xl" aria-hidden>{info.icon}</div>
        <div className="text-xs text-white/60 mt-2">Drill · {info.title}</div>
        <h2 className="text-2xl font-extrabold">{info.drillTitle}</h2>
        <p className="text-white/85 mt-2">{info.why}</p>
        <div className="mt-3 p-3 rounded-2xl bg-[#3fbf5f]/10 border border-[#3fbf5f]/30">
          <div className="text-xs font-semibold text-[#7fe09a] mb-1">Remember while you solve</div>
          <ul className="text-sm space-y-1 list-disc pl-5">{info.rules.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <p className="text-sm text-white/70 mt-3">{queue.length ? <>{ownCount ? <><b>{ownCount}</b> position{ownCount > 1 ? 's' : ''} from your own games, then </> : ''}<b>{queue.length - ownCount}</b> matching puzzles. Unrated – take your time.</> : 'Preparing puzzles…'}</p>
        <Button variant="primary" className="w-full mt-4 !py-3 !text-base" disabled={!queue.length} onClick={() => setStage('play')}>Start drill</Button>
      </Card>
    );
  }

  if (stage === 'done') {
    const score = results.filter(Boolean).length;
    const missed = queue.filter((_, k) => results[k] === false);
    return (
      <Card className="p-6 text-center">
        <Ring value={score / queue.length} size={120} stroke={11} label="Drill score"><div><div className="text-3xl font-extrabold">{score}/{queue.length}</div><div className="text-[11px] text-white/60">correct</div></div></Ring>
        <h2 className="text-xl font-bold mt-3">{score >= 8 ? 'Excellent – this pattern is getting automatic!' : score >= 5 ? 'Good progress. One more round will lock it in.' : 'Tough set. Read the rules once more and try again.'}</h2>
        <p className="text-sm text-white/70 mt-1">{info.rules[0]}</p>
        {missed.length > 0 && <p className="text-sm text-white/70 mt-2">The {missed.length} you missed are saved in <a className="underline" href="#/puzzles?mode=review">Review mistakes</a>.</p>}
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          <Button variant="primary" onClick={() => go(`puzzles?mode=drill&pattern=${pattern}&r=${Date.now()}`)}>Drill again</Button>
          <Button onClick={() => go('coach')}>Back to Coach</Button>
        </div>
        <Confetti fire={confetti} />
      </Card>
    );
  }

  if (!cur) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">{info.icon} {info.short}</span>
        <div className="flex-1 flex gap-1" aria-label={`Puzzle ${i + 1} of ${queue.length}`}>
          {queue.map((_, k) => <span key={k} className="h-1.5 flex-1 rounded-full" style={{ background: results[k] === true ? '#3fbf5f' : results[k] === false ? '#ff4d5e' : k === i ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.18)' }} />)}
        </div>
        <span className="text-sm tabular-nums text-white/70">{i + 1}/{queue.length}</span>
      </div>
      {cur.fromGame && <Pill color="#f2c14e">From your game</Pill>}
      <PuzzleView key={cur.p.id} puzzle={cur.p} onDone={onDone} rated={false} footer={answered !== null && (
        <div className="mt-3 pt-3 border-t border-white/10 animate-sheet">
          <div className="flex items-start gap-2 text-sm">
            <ClsIcon cls={answered ? 'best' : 'mistake'} size={22} />
            <div className="flex-1">
              <b>{answered ? 'Correct!' : 'Not this time.'}</b> {cur.fromGame && !answered ? 'This is the move you missed in your game.' : ''}
              <div className="text-white/75 mt-1">💡 {info.rules[i % info.rules.length]}</div>
            </div>
          </div>
          <Button variant="primary" className="w-full mt-3 !py-2.5" onClick={next} autoFocus>{i + 1 >= queue.length ? 'See results' : 'Next puzzle →'}</Button>
        </div>
      )} />
    </div>
  );
}
