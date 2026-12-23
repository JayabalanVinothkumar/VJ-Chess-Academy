import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Route } from '../App';
import { go } from '../App';
import { Drill } from '../components/MistakeCoach';
import type { PatternId } from '../lib/mistakes';
import { Board, type Arrow } from '../components/Board';
import { Card, Button, Segmented, Pill, CountUp, RollingNumber, BlurWords, Empty } from '../components/Glass';
import { Confetti } from '../components/Confetti';
import { ClsIcon } from '../components/ClsIcon';
import { applyMove, playMoveSound, turnOf } from '../lib/chessUtil';
import { nextPuzzle, recordResult, pool, THEMES, defaultProgress, type Mode, type Puzzle, type PuzzleProgress } from '../lib/puzzles';
import { useStored } from '../lib/storage';
import { useMastery } from '../lib/mastery';
import { OPENINGS } from '../data/openings';
import { SoundManager } from '../lib/sound';
import { engine } from '../lib/engine';

const THEME_LABEL: Record<string, string> = Object.fromEntries(THEMES.map((t) => [t.id, t.label]));

export default function Puzzles({ route }: { route: Route }) {
  const q = route.query;
  if (q.get('mode') === 'drill') {
    return (
      <div className="space-y-3 sm:space-y-4">
        <div className="flex items-center gap-2">
          <Button className="!py-2" onClick={() => go('coach')}>‹ Coach</Button>
          <span className="font-bold">Mistake drill</span>
        </div>
        <Drill key={(q.get('pattern') ?? '') + (q.get('r') ?? '')} pattern={(q.get('pattern') ?? 'hanging') as PatternId} />
      </div>
    );
  }
  const [mode, setMode] = useState<Mode>((q.get('mode') as Mode) || (q.get('theme') === 'rush' ? 'rush' : q.get('theme') ? 'themed' : 'rated'));
  const [theme, setTheme] = useState(q.get('theme') && q.get('theme') !== 'rush' && q.get('theme') !== 'rated' && q.get('theme') !== 'opening' ? q.get('theme')! : 'fork');
  const [pr] = useStored<PuzzleProgress>('puzzles', defaultProgress());
  const mastery = useMastery();
  const studied = useMemo(() => OPENINGS.filter((o) => mastery.studied.includes(o.id) && o.puzzleTag).map((o) => o.puzzleTag!), [mastery.studied]);
  const openingFilter = q.get('opening') ? [q.get('opening')!] : studied;
  const [poolInfo, setPoolInfo] = useState('');
  useEffect(() => { pool.init().then(() => setPoolInfo(`${pool.total.toLocaleString()} puzzles · ${pool.source === 'generated' ? 'engine-generated set' : pool.source}`)); }, []);

  const accuracy = pr.solved + pr.failed ? (pr.solved / (pr.solved + pr.failed)) * 100 : 0;
  const avgTime = pr.solved + pr.failed ? pr.totalTime / (pr.solved + pr.failed) : 0;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Phone: one compact line of stats so the board sits near the top of the screen */}
      <div className="md:hidden flex items-center gap-2 text-sm">
        <a href="#/home" className="grid place-items-center w-9 h-9 rounded-full bg-white/10 border border-white/15" aria-label="Back to Home">‹</a>
        <span className="font-bold text-base mr-auto">Puzzles</span>
        <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15">⭐ <b><RollingNumber value={pr.rating} /></b></span>
        <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15">🔥 <b>{pr.streak}</b></span>
        <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15">🎯 <b>{Math.round(accuracy)}%</b></span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="hidden md:block">
          <BlurWords text="Puzzle Trainer" className="text-3xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70 text-sm">{poolInfo || 'Loading puzzles…'}</p>
        </div>
        <div className="overflow-x-auto scroll-thin max-w-full -mx-1 px-1">
          <Segmented<Mode> value={mode} onChange={setMode} options={[{ value: 'rated', label: 'Rated' }, { value: 'themed', label: 'Themed' }, { value: 'opening', label: 'Openings' }, { value: 'rush', label: 'Rush' }, { value: 'review', label: 'Mistakes' }]} />
        </div>
      </header>
      <div className="hidden md:grid gap-3 grid-cols-5">
        <Card className="p-4"><div className="text-xs text-white/60">Puzzle rating</div><div className="text-2xl font-extrabold"><RollingNumber value={pr.rating} /></div></Card>
        <Card className="p-4"><div className="text-xs text-white/60">Streak</div><div className="text-2xl font-extrabold"><CountUp value={pr.streak} /> <span className="text-sm text-white/60">best {pr.bestStreak}</span></div></Card>
        <Card className="p-4"><div className="text-xs text-white/60">Accuracy</div><div className="text-2xl font-extrabold"><CountUp value={accuracy} />%</div></Card>
        <Card className="p-4"><div className="text-xs text-white/60">Avg time</div><div className="text-2xl font-extrabold"><CountUp value={avgTime} decimals={0} />s</div></Card>
        <Card className="p-4 col-span-2 md:col-span-1"><div className="text-xs text-white/60">Rating curve</div><RatingCurve history={pr.history} /></Card>
      </div>
      {mode === 'themed' && (
        <div className="flex flex-nowrap md:flex-wrap gap-2 overflow-x-auto scroll-thin -mx-1 px-1 pb-1">
          {THEMES.map((t) => <button key={t.id} onClick={() => setTheme(t.id)} className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold border ${theme === t.id ? 'bg-white/25 border-white/40' : 'bg-white/5 border-white/15 hover:bg-white/10'}`}>{t.label}</button>)}
        </div>
      )}
      {mode === 'opening' && <p className="text-sm text-white/70">{openingFilter.length ? `Tactics from: ${openingFilter.map((t) => OPENINGS.find((o) => o.puzzleTag === t)?.name ?? t).join(', ')}` : 'Study an opening in the Academy to focus these puzzles; showing tactics from all openings.'}</p>}
      {mode === 'rush' ? <Rush /> : <Trainer key={mode + theme + openingFilter.join()} mode={mode} theme={theme} openings={openingFilter} />}
      <Card className="md:hidden p-4">
        <div className="flex justify-between text-sm"><span className="text-white/60">Best streak</span><b>{pr.bestStreak}</b></div>
        <div className="flex justify-between text-sm mt-1"><span className="text-white/60">Average time</span><b>{Math.round(avgTime)}s</b></div>
        <div className="text-xs text-white/60 mt-3">Rating curve</div>
        <RatingCurve history={pr.history} />
        <div className="text-xs text-white/50 mt-2">{poolInfo}</div>
      </Card>
    </div>
  );
}

function RatingCurve({ history }: { history: { t: number; r: number }[] }) {
  const pts = history.slice(-40);
  if (pts.length < 2) return <div className="h-10 text-xs text-white/50 grid place-items-center">Solve puzzles to draw it</div>;
  const min = Math.min(...pts.map((p) => p.r)) - 10, max = Math.max(...pts.map((p) => p.r)) + 10;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1)) * 100},${40 - ((p.r - min) / (max - min)) * 36}`).join(' ');
  return (
    <svg viewBox="0 0 100 42" className="w-full h-10" preserveAspectRatio="none" role="img" aria-label="Puzzle rating curve">
      <defs><linearGradient id="rc" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6aa8ff" stopOpacity=".5" /><stop offset="1" stopColor="#6aa8ff" stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L100,42 L0,42 Z`} fill="url(#rc)" />
      <path d={d} fill="none" stroke="#9cc4ff" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

interface PuzzleViewProps {
  puzzle: Puzzle; onDone: (ok: boolean, seconds: number) => void; rated: boolean; compact?: boolean; autoNext?: boolean; footer?: React.ReactNode;
  /** Rating change to show once the puzzle is over (Trainer). */
  result?: { ok: boolean; before: number; after: number } | null;
  /** When given, a Chess.com-style docked bar with Hint / Retry / Solution / Next is shown. */
  onNext?: () => void;
  extra?: React.ReactNode;
}

const GREEN_SQ = 'rgba(115,190,70,.6)', RED_SQ = 'rgba(226,65,47,.55)', HINT_SQ = 'rgba(90,169,255,.55)';

function Elapsed({ start, running }: { start: number; running: boolean }) {
  const [now, setNow] = useState(Date.now());
  const frozen = useRef<number | null>(null);
  useEffect(() => {
    if (!running) { frozen.current = frozen.current ?? Date.now(); return; }
    frozen.current = null;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  const s = Math.max(0, Math.floor(((frozen.current ?? now) - start) / 1000));
  return <span className="font-mono tabular-nums">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>;
}

/** Plays one puzzle the Chess.com way: opponent's move animates in, each of your moves gets a
 *  ✓ or ✗ on the board, a wrong move stays on the board until you Retry or ask for the Solution,
 *  and the puzzle's rating is revealed at the end with your rating change. */
export function PuzzleView({ puzzle, onDone, rated, compact, footer, result, onNext, extra }: PuzzleViewProps) {
  const startFen = puzzle.fen;
  const [fen, setFen] = useState(startFen);
  const [idx, setIdx] = useState(0);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [state, setState] = useState<'intro' | 'play' | 'wrong' | 'solved' | 'shown'>('intro');
  const [hintLevel, setHintLevel] = useState(0);
  const [shake, setShake] = useState(0);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<Record<string, string>>({});
  const [badge, setBadge] = useState<{ square: string; cls: 'correct' | 'incorrect' } | null>(null);
  const [goodMove, setGoodMove] = useState(false);
  const [start, setStart] = useState(Date.now());
  const failed = useRef(false);
  const reported = useRef(false);
  const fenBefore = useRef(startFen);
  const solver = puzzle.moves.length ? (turnOf(startFen) === 'w' ? 'b' : 'w') : turnOf(startFen);
  const done = state === 'solved' || state === 'shown';
  const finished = reported.current || done;

  const report = (ok: boolean) => { if (reported.current) return; reported.current = true; onDone(ok, Math.round((Date.now() - start) / 1000)); };

  // Docked bar replaces the app's tab bar on phones while a puzzle is open.
  useEffect(() => {
    if (!onNext) return;
    document.body.classList.add('docked-ui');
    return () => document.body.classList.remove('docked-ui');
  }, [!!onNext]);

  // Play the opponent's setup move.
  useEffect(() => {
    const t = setTimeout(() => {
      const r = applyMove(startFen, puzzle.moves[0]);
      if (r) { playMoveSound(r.move); setFen(r.fen); setLast([r.move.from, r.move.to]); fenBefore.current = r.fen; }
      setIdx(1); setState('play'); setStart(Date.now());
    }, 550);
    return () => clearTimeout(t);
  }, [puzzle.id]);

  const markMove = (from: string, to: string, kind: 'correct' | 'incorrect') => {
    const c = kind === 'correct' ? GREEN_SQ : RED_SQ;
    setHighlights({ [from]: c, [to]: c });
    setBadge({ square: to, cls: kind });
    setLast(null);
  };

  const [checking, setChecking] = useState(false);
  const onMove = async (from: string, to: string, promotion?: string) => {
    if (state !== 'play' || checking) return;
    const r = applyMove(fen, { from, to, promotion });
    if (!r) return;
    const expected = puzzle.moves[idx];
    const uci = r.move.from + r.move.to + (r.move.promotion ?? '');
    const mate = new Chess(r.fen).isCheckmate();
    let ok = uci === expected || mate;
    // Puzzles from your games: a move nearly as good as the engine's also counts.
    if (!ok && puzzle.targetCp != null && idx + 1 >= puzzle.moves.length) {
      setChecking(true); setFen(r.fen); setLast([r.move.from, r.move.to]);
      try {
        const a = await engine.analyse(r.fen, { depth: 11 });
        const l = a.lines[0] ?? {};
        const mine = l.mate != null ? (l.mate > 0 ? -10000 : 10000) : -(l.cp ?? 0);
        ok = Math.min(mine, 1000) >= Math.min(puzzle.targetCp, 1000) - 60;
      } catch { ok = false; }
      setChecking(false);
    }
    setFen(r.fen); setArrows([]);
    if (ok) {
      playMoveSound(r.move);
      markMove(r.move.from, r.move.to, 'correct');
      if (idx + 1 >= puzzle.moves.length || mate) {
        setState('solved'); SoundManager.play('correct'); report(!failed.current); return;
      }
      setGoodMove(true);
      SoundManager.play('correct');
      const reply = applyMove(r.fen, puzzle.moves[idx + 1])!;
      setIdx(idx + 1);
      setTimeout(() => {
        playMoveSound(reply.move); setFen(reply.fen); fenBefore.current = reply.fen;
        setHighlights({}); setBadge(null); setLast([reply.move.from, reply.move.to]); setIdx(idx + 2); setGoodMove(false);
      }, 650);
    } else {
      SoundManager.play('wrong');
      setShake((x) => x + 1);
      failed.current = true;
      markMove(r.move.from, r.move.to, 'incorrect');
      setState('wrong');
      report(false);
      engine.analyse(r.fen, { depth: 10 }).then((a) => { if (a.best) setArrows([{ from: a.best.slice(0, 2), to: a.best.slice(2, 4), color: 'red' }]); }).catch(() => {});
    }
  };
  const retry = () => { setFen(fenBefore.current); setArrows([]); setHighlights({}); setBadge(null); setLast(null); setState('play'); };
  const showSolution = async () => {
    setState('shown'); setArrows([]); setBadge(null); setHighlights({}); report(false);
    let f = fenBefore.current;
    setFen(f);
    for (let k = idx; k < puzzle.moves.length; k++) {
      const r = applyMove(f, puzzle.moves[k]);
      if (!r) break;
      await new Promise((res) => setTimeout(res, 700));
      playMoveSound(r.move); f = r.fen; setFen(f); setLast([r.move.from, r.move.to]);
    }
  };
  const hint = () => {
    const next = Math.min(3, hintLevel + 1);
    setHintLevel(next);
    failed.current = failed.current || next >= 3;
    const mv = puzzle.moves[idx];
    if (next >= 2) setHighlights({ [mv.slice(0, 2)]: HINT_SQ });
    if (next >= 3) setArrows([{ from: mv.slice(0, 2), to: mv.slice(2, 4), color: 'blue' }]);
  };
  const themeText = puzzle.themes.filter((t) => THEME_LABEL[t] || t === 'mate' || t === 'advantage').map((t) => THEME_LABEL[t] ?? (t === 'mate' ? 'Checkmate' : 'Win material')).join(', ') || 'Tactic';
  const delta = result ? result.after - result.before : 0;

  // ---- banner above the board
  const tone = state === 'wrong' ? 'bg-[#e2412f]' : state === 'solved' || goodMove ? 'bg-[#5fae3a]' : 'bg-white/12';
  const banner = (
    <div className={`flex items-center gap-2.5 rounded-xl px-3 py-2 mb-2 text-white transition-colors ${tone} border border-white/15`} role="status">
      {state === 'wrong' ? <ClsIcon cls="incorrect" size={26} />
        : state === 'solved' || goodMove ? <ClsIcon cls="correct" size={26} />
        : <span className={`w-6 h-6 rounded-md border-2 border-white/60 shrink-0 ${solver === 'w' ? 'bg-white' : 'bg-[#2a2622]'}`} aria-hidden />}
      <div className="flex-1 min-w-0 leading-tight">
        <div className="font-extrabold">
          {state === 'intro' ? 'Get ready…'
            : state === 'wrong' ? 'Incorrect'
            : state === 'solved' ? (failed.current ? 'Solved with help' : 'Solved!')
            : state === 'shown' ? 'Solution'
            : goodMove ? 'Best move! Keep going…'
            : checking ? 'Checking your move…'
            : 'Your turn'}
        </div>
        <div className="text-xs text-white/80">
          {state === 'play' && !goodMove ? `Find the best move for ${solver === 'w' ? 'White' : 'Black'}` : state === 'wrong' ? 'Try again or see the solution' : done ? themeText : ' '}
        </div>
      </div>
      {result && rated && <span key={result.after} className={`pop-in px-2 py-0.5 rounded-lg font-extrabold tabular-nums ${delta >= 0 ? 'bg-white text-[#3e8a1e]' : 'bg-white text-[#c4321f]'}`}>{delta >= 0 ? '+' : ''}{delta}</span>}
      <span className="text-sm text-white/85"><Elapsed start={start} running={state === 'play'} /></span>
    </div>
  );

  // ---- buttons (desktop card + phone dock)
  const leftButtons = (
    <>
      {state === 'wrong'
        ? <Button onClick={retry} className="!py-3">↻ Retry</Button>
        : <Button onClick={hint} disabled={state !== 'play' || hintLevel >= 3} className="!py-3">💡 Hint{hintLevel ? ` ${hintLevel}/3` : ''}</Button>}
      <Button onClick={showSolution} disabled={done || state === 'intro'} className="!py-3">Solution</Button>
    </>
  );
  const nextBtn = onNext && (
    <button onClick={onNext} disabled={!finished} className="rounded-full font-extrabold text-white text-base py-3 bg-gradient-to-b from-[#7fc455] to-[#4d9a2a] border border-white/30 shadow-[0_6px_0_#2f6a14] active:translate-y-[3px] active:shadow-[0_3px_0_#2f6a14] transition disabled:opacity-40 disabled:shadow-none">
      Next ▶
    </button>
  );

  return (
    <div className={`grid gap-3 sm:gap-4 ${compact ? '' : 'lg:grid-cols-[minmax(0,560px)_1fr]'} items-start`}>
      <div>
        {banner}
        <Board className="board-fit" fen={fen} orientation={solver} movable={state === 'play' && !goodMove ? solver : 'none'} onMove={(f, t, p) => { void onMove(f, t, p); }} lastMove={last} arrows={arrows} highlights={highlights} badge={badge} shake={shake} />
      </div>
      <Card className="p-3.5 sm:p-5" reveal={false}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm text-white/70">Puzzle rating</div>
          {done || state === 'wrong'
            ? <span key="r" className="pop-in font-extrabold text-lg tabular-nums">{puzzle.rating}</span>
            : <span className="font-extrabold text-lg text-white/40 tracking-widest" aria-label="Hidden until solved">• • •</span>}
        </div>
        {!rated && <div className="text-xs text-white/50">Unrated</div>}
        {puzzle.note && <p className="text-sm text-white/70 mt-2">{puzzle.note}</p>}
        {state === 'play' && hintLevel >= 1 && <div className="mt-2 text-sm text-[#8fc0ff]">💡 Theme: {themeText}{hintLevel >= 2 ? ' · move the highlighted piece' : ''}</div>}
        {state === 'wrong' && <div className="mt-2 text-sm text-white/80">The red arrow shows how your opponent answers that move.</div>}
        {done && <div className="mt-2 text-sm text-white/80">Theme: <b>{themeText}</b></div>}
        <div className={`${onNext ? 'hidden md:grid' : 'grid'} grid-cols-2 gap-2 mt-3`}>{leftButtons}</div>
        {onNext && <div className="hidden md:block mt-2">{nextBtn && <div className="grid">{nextBtn}</div>}</div>}
        {extra}
        {footer}
        <div className="text-[11px] sm:text-xs text-white/40 mt-3">#{puzzle.id}</div>
      </Card>
      {onNext && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 glass glass-strong !rounded-none !border-x-0 !border-b-0 px-3 pt-2 pb-[max(.6rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">{leftButtons}{nextBtn}</div>
        </div>
      )}
    </div>
  );
}

function Trainer({ mode, theme, openings }: { mode: Mode; theme: string; openings: string[] }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null | undefined>(undefined);
  const [result, setResult] = useState<{ ok: boolean; before: number; after: number } | null>(null);
  const [confetti, setConfetti] = useState(0);
  const [autoNext, setAutoNext] = useStored<boolean>('puzzleAutoNext', false);
  const seen = useRef(new Set<string>());
  const load = useCallback(async () => {
    setResult(null);
    if (window.matchMedia('(max-width: 767px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
    const p = await nextPuzzle({ mode, theme, openings, exclude: seen.current });
    if (p) seen.current.add(p.id);
    setPuzzle(p);
  }, [mode, theme, openings.join()]);
  useEffect(() => { load(); }, [load]);
  // Auto-advance after a correct solve, like Chess.com's "auto next".
  useEffect(() => {
    if (!autoNext || !result?.ok) return;
    const t = setTimeout(load, 1300);
    return () => clearTimeout(t);
  }, [result, autoNext]);
  const rated = mode !== 'review';
  const onDone = (ok: boolean, secs: number) => {
    const r = recordResult(puzzle!, ok, secs, rated);
    setResult({ ok, ...r });
    const streak = JSON.parse(localStorage.getItem('rg:puzzles') || '{}').streak ?? 0;
    if (ok && streak > 0 && streak % 5 === 0) { setConfetti(Date.now()); SoundManager.play('streak'); }
  };
  if (puzzle === undefined) return <Card className="p-8 text-center text-white/70">Loading puzzle…</Card>;
  if (puzzle === null) return <Card className="p-8"><Empty>{mode === 'review' ? 'No mistakes to review yet – great job! Failed puzzles and "Practice this mistake" positions appear here.' : 'No puzzles match this filter.'}</Empty></Card>;
  return (
    <>
      <PuzzleView key={puzzle.id} puzzle={puzzle} onDone={onDone} rated={rated} result={result} onNext={load} extra={
        <label className="flex items-center justify-between mt-3 text-sm text-white/80">
          <span>Auto-next when solved</span>
          <input type="checkbox" className="w-5 h-5 accent-[#5fae3a]" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
        </label>
      } />
      <Confetti fire={confetti} />
    </>
  );
}

function Rush() {
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(180);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [pr, setPr] = useStored<PuzzleProgress>('puzzles', defaultProgress());
  const seen = useRef(new Set<string>());
  const [confetti, setConfetti] = useState(0);
  const over = running && (timeLeft <= 0 || strikes >= 3);
  useEffect(() => {
    if (!running || over) return;
    const t = setInterval(() => setTimeLeft((x) => { if (x <= 11 && x > 1) SoundManager.play('lowTime'); return x - 1; }), 1000);
    return () => clearInterval(t);
  }, [running, over]);
  useEffect(() => { if (over) { SoundManager.play('gameEnd'); if (score > pr.rushBest) { setPr({ ...pr, rushBest: score }); setConfetti(Date.now()); } } /* eslint-disable-next-line */ }, [over]);
  const next = async (n: number) => {
    const p = await nextPuzzle({ mode: 'rush', rushIndex: n, exclude: seen.current });
    if (p) seen.current.add(p.id);
    setPuzzle(p);
  };
  const start = () => { seen.current.clear(); setScore(0); setStrikes(0); setTimeLeft(180); setRunning(true); next(0); };
  const onDone = (ok: boolean) => {
    if (ok) { setScore((s) => { if ((s + 1) % 5 === 0) { setConfetti(Date.now()); SoundManager.play('streak'); } return s + 1; }); }
    else setStrikes((s) => s + 1);
    setTimeout(() => next(score + (ok ? 1 : 0)), ok ? 450 : 1500);
  };
  if (!running || over) {
    return (
      <Card className="p-8 text-center">
        <div className="text-5xl mb-2" aria-hidden>⚡</div>
        <h2 className="text-2xl font-bold">Puzzle Rush · 3 minutes</h2>
        <p className="text-white/70 mt-1">Puzzles get harder as you go. Three misses and you're out.</p>
        {over && <p className="mt-3 text-xl">Score: <b>{score}</b> {score >= pr.rushBest && score > 0 ? '· New best! 🎉' : `· Best ${pr.rushBest}`}</p>}
        <Button variant="primary" className="mt-4" onClick={start}>{over ? 'Play again' : 'Start'}</Button>
        <Confetti fire={confetti} />
      </Card>
    );
  }
  return (
    <>
      <div className="flex items-center gap-2 sm:gap-4">
        <Pill className="!text-base !px-3 !py-1">⏱ {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}</Pill>
        <Pill className="!text-base !px-3 !py-1">Score {score}</Pill>
        <Pill className="!text-base !px-3 !py-1">{'✗'.repeat(strikes)}{'○'.repeat(3 - strikes)}</Pill>
      </div>
      {puzzle && <PuzzleView key={puzzle.id} puzzle={puzzle} onDone={onDone} rated={false} />}
      <Confetti fire={confetti} />
    </>
  );
}
