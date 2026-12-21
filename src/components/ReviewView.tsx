// Guided game review: summary pop-up, then move-by-move coaching with a quality
// badge on the board, "Best" (plays the engine line), "Retry" on your mistakes and
// "Key moments" navigation.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { go } from '../App';
import { Board, type Arrow } from './Board';
import { ClsIcon, annotation } from './ClsIcon';
import { Card, Button, Ring, Sheet, Pill, useToast } from './Glass';
import { EvalBar, EvalGraph, MoveList } from './Analysis';
import { useGames, analyse } from '../lib/gameStore';
import { classify, accuracy, countCls, explainMove, moveAccuracy, phaseOf, CLS_META, fmtEval, isMate, type ParsedGame, type GameAnalysis, type MoveReview, type Cls } from '../lib/games';
import { applyMove, playMoveSound, useKeyNav } from '../lib/chessUtil';
import { addCustomPuzzle } from '../lib/puzzles';
import { logActivity } from '../lib/activity';
import { engine } from '../lib/engine';
import { load, save, todayKey } from '../lib/storage';
import { SoundManager } from '../lib/sound';

const fmtTC = (tc: string) => { const [b, inc] = tc.split('+'); const m = +b / 60; return `${m >= 1 ? m + (inc ? '' : ' min') : b + 's'}${inc ? '+' + inc : ''}`; };
const KEY: Cls[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];
const article = (w: string) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

/** Original coach avatar: a glass rook. */
function Coach({ size = 52 }: { size?: number }) {
  return (
    <div className="shrink-0 rounded-2xl grid place-items-center bg-gradient-to-br from-[#6aa8ff] to-[#9b6bff] shadow-lg border border-white/30" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 64 64" style={{ width: size * 0.66, height: size * 0.66 }}><path d="M20 50h24v-5H20zm3-7h18l-2-15h4V18h-5v4h-4v-4h-4v4h-4v-4h-5v10h4z" fill="#fff" /><circle cx="28" cy="34" r="1.8" fill="#3b4fa8" /><circle cx="36" cy="34" r="1.8" fill="#3b4fa8" /><path d="M28.5 38.5q3.5 2.6 7 0" stroke="#3b4fa8" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
    </div>
  );
}

function Bubble({ children, tone }: { children: React.ReactNode; tone?: string }) {
  return (
    <div className="relative flex-1 rounded-2xl px-4 py-3 bg-white text-[#1b1f2a] shadow-[0_8px_24px_-10px_rgba(0,0,0,.6)] animate-sheet" style={tone ? { boxShadow: `inset 4px 0 0 ${tone}, 0 8px 24px -10px rgba(0,0,0,.6)` } : undefined}>
      <span className="absolute -left-1.5 top-5 w-3 h-3 rotate-45 bg-white" aria-hidden />
      {children}
    </div>
  );
}

const Badge = ({ cls, size = 22 }: { cls: Cls; size?: number }) => <ClsIcon cls={cls} size={size} />;

/** What the coach says about one move. */
function coachLine(game: ParsedGame, a: GameAnalysis, m: MoveReview) {
  const label = CLS_META[m.cls].label.toLowerCase();
  const mine = m.color === game.myColor;
  const bad = ['inaccuracy', 'mistake', 'blunder'].includes(m.cls);
  const head = m.cls === 'miss' ? `${m.san} misses a chance.` : bad ? `${m.san} is ${article(label)} ${label}.` : `${m.san} is ${article(label)} ${label} move.`;
  switch (m.cls) {
    case 'book': return { head, body: 'A standard opening move – this position is in the theory books.' };
    case 'brilliant': return { head: `${m.san} is brilliant!`, body: 'A strong sacrifice: it gives up material, but the engine says it works.' };
    case 'great': return { head: `${m.san} is a great move!`, body: 'The only good move in the position – everything else was clearly worse.' };
    case 'best': return { head: `${m.san} is the best move.`, body: mine ? 'Exactly what the engine wanted. Well played.' : 'Your opponent found the engine\'s top choice.' };
    case 'excellent':
    case 'good': return { head, body: m.bestSan && m.bestSan !== m.san ? `Fine. The engine slightly preferred ${m.bestSan}.` : 'A solid move that keeps the position.' };
    default: {
      const why = explainMove(game, a, m);
      return { head, body: `${why}` };
    }
  }
}

export function GameReview({ game, initialPly }: { game: ParsedGame; initialPly?: number }) {
  const games = useGames();
  const toast = useToast();
  const analysis = games.analyses[game.rec.id];
  const progress = games.progress[game.rec.id] ?? 0;
  const [ply, setPly] = useState(initialPly ?? 0);
  const [mode, setMode] = useState<'summary' | 'guided'>(initialPly != null ? 'guided' : 'summary');
  const [sheet, setSheet] = useState(false);
  const [engineState, setEngineState] = useState<'idle' | 'running' | 'unavailable'>('idle');
  const [line, setLine] = useState<{ fens: string[]; sans: string[]; i: number; follow?: boolean } | null>(null);
  const [retry, setRetry] = useState<{ result?: 'ok' | 'bad'; san?: string } | null>(null);
  const [shake, setShake] = useState(0);
  const orientation = game.myColor;
  const opened = useRef(initialPly != null); // opened from the Coach: skip the summary pop-up

  useEffect(() => {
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
  // Pop the summary up as soon as the analysis is ready (once per game view).


  const keyPlies = useMemo(() => (reviews ?? []).filter((m) => m.color === game.myColor && KEY.includes(m.cls)).map((m) => m.ply + 1), [reviews]);

  const jump = (j: number, sound = true) => {
    const t = Math.max(0, Math.min(game.sans.length, j));
    if (sound && t === ply + 1) { const r = applyMove(game.fens[ply], game.ucis[ply]); r && playMoveSound(r.move); }
    setLine(null); setRetry(null); setPly(t);
  };
  const step = (d: number) => jump(ply + d);
  const nextKey = (d: 1 | -1) => {
    const list = d > 0 ? keyPlies.filter((p) => p > ply) : keyPlies.filter((p) => p < ply).reverse();
    if (list[0] != null) jump(list[0], false);
  };
  useEffect(() => {
    const h = useKeyNav(() => (line ? lineStep(-1) : step(-1)), () => (line ? lineStep(1) : step(1)), () => jump(0), () => jump(game.sans.length));
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const cur = reviews?.[ply - 1];
  const startGuided = () => { setMode('guided'); jump(1, false); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  // ---- Best line: play the engine's line from the position before the current move
  const showBest = () => {
    if (!analysis || !cur) return;
    const from = cur.ply;
    const pv = (analysis.lines[from] || analysis.best[from]).split(' ').filter(Boolean);
    const fens = [game.fens[from]], sans: string[] = [];
    let f = game.fens[from];
    for (const u of pv) { const r = applyMove(f, u); if (!r) break; f = r.fen; fens.push(f); sans.push(r.move.san); }
    if (!sans.length) return;
    setRetry(null);
    setLine({ fens, sans, i: 1 });
    const r = applyMove(fens[0], pv[0]); r && playMoveSound(r.move);
  };
  const lineStep = (d: number) => {
    if (!line) return;
    const i = Math.max(0, Math.min(line.fens.length - 1, line.i + d));
    if (i === line.i + 1) { const c = new Chess(line.fens[line.i]); try { playMoveSound(c.move(line.sans[line.i])); } catch { /* ignore */ } }
    setLine({ ...line, i });
  };
  // Auto-play the best line.
  useEffect(() => {
    if (!line || line.i >= line.fens.length - 1) return;
    const t = setTimeout(() => lineStep(1), 900);
    return () => clearTimeout(t);
  }, [line?.i, line?.fens.length]);

  // ---- Retry: try to find a better move in your own mistake
  const canRetry = !!cur && cur.color === game.myColor && ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(cur.cls);
  const onRetryMove = async (from: string, to: string, promotion?: string) => {
    if (!retry || !cur || !analysis) return;
    const r = applyMove(game.fens[cur.ply], { from, to, promotion });
    if (!r) return;
    playMoveSound(r.move);
    const uci = r.move.from + r.move.to + (r.move.promotion ?? '');
    let ok = uci === cur.best;
    if (!ok) {
      try {
        const res = await engine.analyse(r.fen, { depth: 10 });
        const s = cur.color === 'w' ? 1 : -1;
        const turn = r.fen.split(' ')[1] as 'w' | 'b';
        const l = res.lines[0] ?? {};
        const cp = l.mate != null ? (l.mate > 0 ? 10000 : -10000) * (turn === 'w' ? 1 : -1) : (l.cp ?? 0) * (turn === 'w' ? 1 : -1);
        ok = s * cp >= cur.before - 40;
      } catch { ok = false; }
    }
    if (ok) SoundManager.play('correct'); else { SoundManager.play('wrong'); setShake((x) => x + 1); }
    setRetry({ result: ok ? 'ok' : 'bad', san: r.move.san });
  };

  // After a wrong retry, put the position back so the user can try again.
  useEffect(() => {
    if (retry?.result !== 'bad') return;
    const t = setTimeout(() => setRetry({}), 1600);
    return () => clearTimeout(t);
  }, [retry]);

  const practice = () => {
    if (!reviews || !analysis) return;
    const mine = reviews.filter((m) => m.color === game.myColor && (m.cls === 'blunder' || m.cls === 'mistake' || m.cls === 'miss') && m.ply > 0);
    mine.forEach((m) => {
      const pv = (analysis.lines[m.ply] || analysis.best[m.ply]).split(' ').filter(Boolean);
      addCustomPuzzle({ id: `G-${game.rec.id}-${m.ply}`, fen: game.fens[m.ply - 1], moves: [game.ucis[m.ply - 1], ...pv.slice(0, pv.length >= 3 ? 3 : 1)], rating: Math.max(600, game.myRating), themes: ['fromYourGame'], opening: '', custom: true, note: `From your game vs ${game.opponent}, move ${Math.floor(m.ply / 2) + 1}.` });
    });
    toast({ kind: 'success', text: `${mine.length} position${mine.length === 1 ? '' : 's'} added to “Review mistakes”.`, action: { label: 'Open', run: () => go('puzzles?mode=review') } });
  };

  // ---- what the board shows
  let fen = game.fens[ply];
  let lastMove: [string, string] | null = ply ? [game.ucis[ply - 1].slice(0, 2), game.ucis[ply - 1].slice(2, 4)] : null;
  const arrows: Arrow[] = [];
  let badge: { square: string; cls: Cls } | null = cur ? { square: cur.uci.slice(2, 4), cls: cur.cls } : null;
  const badges: { square: string; cls: Cls }[] = [];
  let movable: 'w' | 'b' | 'none' = 'none';
  if (line) {
    fen = line.fens[line.i];
    const c = new Chess(line.fens[Math.max(0, line.i - 1)]);
    try { const m = c.move(line.sans[line.i - 1]); lastMove = [m.from, m.to]; badge = { square: m.to, cls: 'best' }; } catch { /* start of line */ }
  } else if (retry && cur) {
    fen = game.fens[cur.ply];
    lastMove = cur.ply ? [game.ucis[cur.ply - 1].slice(0, 2), game.ucis[cur.ply - 1].slice(2, 4)] : null;
    badge = null;
    movable = retry.result ? 'none' : cur.color;
  } else if (cur && cur.best && !['best', 'book', 'brilliant', 'great'].includes(cur.cls) && mode === 'guided') {
    // Best move: green arrow plus a ★ on its target square (skipped if it is the same square).
    arrows.push({ from: cur.best.slice(0, 2), to: cur.best.slice(2, 4), color: 'green' });
    if (cur.best.slice(2, 4) !== cur.uci.slice(2, 4)) badges.push({ square: cur.best.slice(2, 4), cls: 'best' });
  }
  const bestLine = (m: MoveReview) => (analysis?.lines[m.ply] ? pvSan(game.fens[m.ply], analysis.lines[m.ply], 4).slice(1).join(' ') : '');
  const evalNow = line ? (analysis?.evals[cur ? cur.ply : ply] ?? 0) : analysis?.evals[ply] ?? 0;
  const said = cur && analysis ? coachLine(game, analysis, cur) : null;

  const accW = reviews ? accuracy(reviews, 'w') : 0, accB = reviews ? accuracy(reviews, 'b') : 0;

  const isGood = (c: Cls) => ['best', 'book', 'brilliant', 'great', 'excellent', 'good'].includes(c);
  const showFollowUp = () => {
    if (!analysis || !cur) return;
    const pv = (analysis.lines[ply] || analysis.best[ply] || '').split(' ').filter(Boolean);
    const fens = [game.fens[ply]], sans: string[] = [];
    let f = game.fens[ply];
    for (const u of pv.slice(0, 6)) { const r = applyMove(f, u); if (!r) break; f = r.fen; fens.push(f); sans.push(r.move.san); }
    if (!sans.length) return;
    setRetry(null);
    setLine({ fens, sans, i: 1, follow: true });
    const r = applyMove(fens[0], pv[0]); r && playMoveSound(r.move);
  };

  const players = (
    side: 'top' | 'bottom'
  ) => {
    const c = side === 'top' ? (orientation === 'w' ? 'b' : 'w') : orientation;
    const p = c === 'w' ? game.rec.white : game.rec.black;
    return (
      <div className="flex items-center gap-2 text-sm px-0.5 py-1">
        <Avatar name={p.username} color={c} size={26} />
        <span className="truncate"><b>{p.username}</b> <span className="text-white/60">({p.rating})</span></span>
        <span className="flex-1" />
        <ClockAt game={game} ply={ply} color={c} />
      </div>
    );
  };

  // ---------- controls (shared by the docked phone bar and the desktop panel)
  const controls = (big: boolean) => mode !== 'guided' ? (
    <button onClick={startGuided} className="w-full rounded-full font-extrabold text-white text-lg py-3 bg-gradient-to-b from-[#7fc455] to-[#4d9a2a] border border-white/30 shadow-[0_6px_0_#2f6a14,0_10px_24px_-8px_rgba(80,170,40,.8)] active:translate-y-[3px] active:shadow-[0_3px_0_#2f6a14] transition">Start review</button>
  ) : (
    <div className={`grid grid-cols-[auto_1fr_1fr_1.6fr] gap-2 ${big ? '' : ''}`}>
      <Button onClick={() => (line ? lineStep(-1) : step(-1))} aria-label="Previous move" className="!py-3 !px-4">◀</Button>
      {line
        ? <Button onClick={() => setLine(null)} className="!py-3 col-span-2">✕ Close line</Button>
        : <>
            <Button onClick={showBest} disabled={!cur || mode !== 'guided'} className="!py-3 !px-2">★ Best</Button>
            {canRetry
              ? <Button onClick={() => (retry ? setRetry(null) : setRetry({}))} className="!py-3 !px-2">{retry ? 'Cancel' : '↻ Retry'}</Button>
              : <Button onClick={showFollowUp} disabled={!cur || mode !== 'guided'} className="!py-3 !px-2">Follow-up</Button>}
          </>}
      <button onClick={() => (mode !== 'guided' ? startGuided() : line ? lineStep(1) : step(1))} aria-label="Next move"
        className="rounded-full font-extrabold text-white text-base py-3 bg-gradient-to-b from-[#7fc455] to-[#4d9a2a] border border-white/30 shadow-[0_6px_0_#2f6a14,0_10px_24px_-8px_rgba(80,170,40,.8)] active:translate-y-[3px] active:shadow-[0_3px_0_#2f6a14] transition disabled:opacity-40">
        {mode !== 'guided' ? 'Start review' : 'Next ▶'}
      </button>
    </div>
  );

  // ---------- the coach's speech bubble
  const bubble = !analysis ? null : mode !== 'guided' ? (
    <Bubble>{summaryLine(game, reviews!)}</Bubble>
  ) : (
    <Bubble tone={line ? CLS_META.best.color : retry ? undefined : cur ? CLS_META[cur.cls].color : undefined}>
      {line ? (
        <>
          <div className="font-bold flex items-center gap-2"><Badge cls="best" size={20} /> {line.follow ? 'Engine follow-up' : 'Best line'}</div>
          <div className="text-sm mt-1 font-mono leading-relaxed">{line.sans.map((x, i) => <span key={i} className={i === line.i - 1 ? 'bg-[#3fbf5f]/25 rounded px-0.5 font-bold' : ''}>{x} </span>)}</div>
        </>
      ) : retry ? (
        retry.result === 'ok' ? <><div className="font-bold text-[#2c9b49]">✓ {retry.san} – that's it!</div><div className="text-sm mt-1">That keeps the advantage. Remember this pattern.</div></>
        : retry.result === 'bad' ? <><div className="font-bold text-[#d6384a]">✗ {retry.san} isn't better.</div><div className="text-sm mt-1">Try again, or tap Best to see the engine's move.</div></>
        : <><div className="font-bold">Find a better move</div><div className="text-sm mt-1">You're back before {cur!.san}. Make your move on the board.</div></>
      ) : cur && said ? (
        <>
          <div className="font-bold flex items-center gap-2 text-[15px]"><Badge cls={cur.cls} size={24} />
            <span><span style={{ color: CLS_META[cur.cls].color }}>{cur.san}{annotation(cur.cls)}</span> is {['inaccuracy', 'excellent'].includes(cur.cls) ? 'an' : 'a'} {CLS_META[cur.cls].label.toLowerCase()}{['best', 'great', 'good', 'excellent', 'book', 'brilliant'].includes(cur.cls) ? ' move' : ''}</span>
            <span className="ml-auto text-xs font-bold px-1.5 py-0.5 rounded-md bg-[#1b1f2a] text-white tabular-nums">{fmtEval(analysis.evals[ply])}</span>
          </div>
          <div className="text-sm mt-1 leading-snug">{cur.cls === 'book' ? `${game.openingName}. Known opening theory.` : said.body}</div>
          {cur.bestSan && !isGood(cur.cls) && (
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-[#3fbf5f]/15 border border-[#3fbf5f]/50 px-2.5 py-1.5">
              <Badge cls="best" size={20} />
              <span className="text-sm"><b>{cur.bestSan}</b> was best{bestLine(cur) && <span className="text-[#4a5060]"> · {bestLine(cur)}</span>}</span>
            </div>
          )}
        </>
      ) : (
        <><div className="font-bold">Let's go through it.</div><div className="text-sm mt-1">Tap Next to step through the game.</div></>
      )}
    </Bubble>
  );

  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,600px)_1fr] items-start">
      <div className="lg:sticky lg:top-4">
        {players('top')}
        <div className="flex gap-1.5 sm:gap-2">
          <EvalBar cp={evalNow} orientation={orientation} />
          <div className="flex-1 min-w-0"><Board fen={fen} orientation={orientation} movable={movable} onMove={(f, t, p) => { void onRetryMove(f, t, p); }} lastMove={lastMove} arrows={arrows} badge={badge} badges={badges} shake={shake} /></div>
        </div>
        {players('bottom')}
      </div>

      <div className="space-y-3 sm:space-y-4">
        {!analysis ? (
          <Card className="p-5 flex items-center gap-4" reveal={false}>
            <Ring value={progress} size={64} stroke={6} label="Analysis progress"><span className="text-xs font-bold">{Math.round(progress * 100)}%</span></Ring>
            <div className="text-sm">{engineState === 'unavailable' ? 'Engine unavailable in this browser – the review needs Stockfish.' : <><b>Reviewing your game…</b><div className="text-white/70">Stockfish checks every move. This takes about half a minute.</div></>}</div>
          </Card>
        ) : mode !== 'guided' ? (
          <Card className="p-4 sm:p-5" reveal={false}>
            <SummaryBody game={game} reviews={reviews!} analysis={analysis} onStart={startGuided} onJump={(p) => { setMode('guided'); jump(p, false); }} hideStart />
            <div className="hidden md:block mt-4">{controls(true)}</div>
          </Card>
        ) : (
          <Card className="p-3 sm:p-5" reveal={false}>
            <div className="flex items-start gap-3 min-h-[86px]"><Coach size={44} />{bubble}</div>
            <div className="hidden md:block mt-3">{controls(true)}</div>
            <div className="flex items-center justify-between gap-2 mt-3 text-sm">
              <Button className="!py-1.5 !px-3 !text-xs" onClick={() => nextKey(-1)} disabled={!keyPlies.some((p) => p < ply)}>⟨ Key moment</Button>
              <span className="text-white/60 text-xs">Move {Math.ceil(ply / 2) || 0}/{Math.ceil(game.sans.length / 2)}</span>
              <Button className="!py-1.5 !px-3 !text-xs" onClick={() => nextKey(1)} disabled={!keyPlies.some((p) => p > ply)}>Key moment ⟩</Button>
            </div>
            <EvalGraph className="mt-3" height={64} evals={analysis.evals} current={ply} onSelect={(p) => jump(p, false)} marks={(reviews ?? []).filter((m) => KEY.includes(m.cls)).map((m) => ({ ply: m.ply + 1, color: CLS_META[m.cls].color }))} />
            <MoveList className="mt-3 max-h-56" moves={game.sans.map((san, i) => ({ san, cls: reviews?.[i]?.cls }))} current={ply} onSelect={(p) => jump(p, false)} />
            <div className="flex flex-wrap gap-2 mt-3">
              <Button className="!py-1.5 !text-xs" onClick={() => { setMode('summary'); setLine(null); setRetry(null); }}>Summary</Button>
              <Button className="!py-1.5 !text-xs" onClick={practice}>Practice my mistakes</Button>
              {game.rec.url && <a href={game.rec.url} target="_blank" rel="noreferrer"><Button className="!py-1.5 !text-xs">Chess.com ↗</Button></a>}
            </div>
          </Card>
        )}
        <div className="text-xs text-white/60 px-1">{game.openingName} · {game.date.toLocaleDateString()} · {fmtTC(game.rec.time_control)} · {game.result === 'W' ? 'Won' : game.result === 'L' ? 'Lost' : 'Draw'} ({game.howEnded})</div>
      </div>

      {/* Phone: docked control bar, Chess.com-style (the app's tab bar is hidden on this screen) */}
      {analysis && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 glass glass-strong !rounded-none !border-x-0 !border-b-0 px-3 pt-2 pb-[max(.6rem,env(safe-area-inset-bottom))]">
          {controls(false)}
        </div>
      )}
    </div>
  );
}

/** Initial-letter avatar (original, no external images). */
function Avatar({ name, color, size = 28 }: { name: string; color: 'w' | 'b'; size?: number }) {
  return <span className={`inline-grid place-items-center rounded-lg font-extrabold shrink-0 ${color === 'w' ? 'bg-[#f2efe8] text-[#3b3530]' : 'bg-[#3a3632] text-white'}`} style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>{name[0]?.toUpperCase()}</span>;
}

/** Estimated playing strength for one game, from accuracy relative to the player's rating. */
export function gameRating(acc: number, rating: number) {
  const expected = Math.min(90, 55 + (rating - 800) / 50); // typical accuracy at this rating
  return Math.round(Math.max(250, Math.min(rating + 700, Math.max(rating - 700, rating + (acc - expected) * 25))) / 50) * 50;
}

/** First n moves of a UCI line as SAN. */
function pvSan(fen: string, pv: string, n: number) {
  let f = fen; const out: string[] = [];
  for (const u of pv.split(' ').filter(Boolean).slice(0, n)) { const r = applyMove(f, u); if (!r) break; out.push(r.move.san); f = r.fen; }
  return out;
}

function summaryLine(game: ParsedGame, reviews: MoveReview[]) {
  const mine = reviews.filter((m) => m.color === game.myColor);
  const acc = accuracy(reviews, game.myColor);
  const blunders = mine.filter((m) => m.cls === 'blunder').length;
  const great = mine.filter((m) => m.cls === 'brilliant' || m.cls === 'great').length;
  const res = game.result === 'W' ? 'You won' : game.result === 'L' ? 'You lost' : 'You drew';
  const tail = blunders ? `${blunders} blunder${blunders > 1 ? 's' : ''} decided a lot – let's find them.` : great ? `You found ${great} excellent idea${great > 1 ? 's' : ''}!` : 'A clean game – let\'s see what could be sharper.';
  return <><b>{res} with {acc.toFixed(1)}% accuracy.</b> <span className="text-sm">{tail}</span></>;
}

function SummaryBody({ game, reviews, analysis, onStart, onJump, hideStart }: { game: ParsedGame; reviews: MoveReview[]; analysis: GameAnalysis; onStart: () => void; onJump: (p: number) => void; hideStart?: boolean }) {
  const cW = countCls(reviews, 'w'), cB = countCls(reviews, 'b');
  const accW = accuracy(reviews, 'w'), accB = accuracy(reviews, 'b');
  const rows: Cls[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
  const mine = reviews.filter((m) => m.color === game.myColor);
  const critical = [...mine].sort((a, b) => b.wpLoss - a.wpLoss)[0];
  const phaseGrade = (ph: string) => {
    const ms = mine.filter((m) => phaseOf(game.fens[m.ply], m.ply) === ph && m.cls !== 'book');
    if (!ms.length) return null;
    const a = ms.reduce((s, m) => s + moveAccuracy(m), 0) / ms.length;
    const cls: Cls = a >= 90 ? 'best' : a >= 80 ? 'excellent' : a >= 65 ? 'good' : a >= 50 ? 'inaccuracy' : a >= 35 ? 'mistake' : 'blunder';
    return { a, cls };
  };
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3"><Coach /><Bubble>{summaryLine(game, reviews)}</Bubble></div>
      <EvalGraph height={70} evals={analysis.evals} current={-1} onSelect={(p) => onJump(p)} marks={reviews.filter((m) => KEY.includes(m.cls)).map((m) => ({ ply: m.ply + 1, color: CLS_META[m.cls].color }))} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center text-center gap-2">
        {(['w', 'b'] as const).map((c, i) => {
          const p = c === 'w' ? game.rec.white : game.rec.black;
          const acc = c === 'w' ? accW : accB;
          return (
            <div key={c} className={`flex flex-col items-center gap-1 ${i ? 'order-3' : 'order-1'}`}>
              <Avatar name={p.username} color={c} size={40} />
              <div className="text-xs text-white/70 truncate max-w-full">{p.username}{c === game.myColor ? ' (you)' : ''}</div>
              <div className={`px-3 py-1 rounded-xl text-2xl font-extrabold tabular-nums ${c === 'w' ? 'bg-[#f2efe8] text-[#26211c]' : 'bg-[#2c2926] text-white border border-white/15'}`}>{acc.toFixed(1)}</div>
            </div>
          );
        })}
        <div className="order-2 text-xs text-white/60 leading-tight">Accuracy</div>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center text-center gap-2 -mt-1">
        <div className="text-xl font-extrabold tabular-nums">{gameRating(accW, game.rec.white.rating)}</div>
        <div className="text-xs text-white/60 leading-tight">Game rating<br /><span className="text-[10px]">(estimate)</span></div>
        <div className="text-xl font-extrabold tabular-nums">{gameRating(accB, game.rec.black.rating)}</div>
      </div>
      <div className="rounded-2xl bg-white/5 border border-white/10 divide-y divide-white/5">
        {rows.map((k) => (
          <div key={k} className="grid grid-cols-[1fr_auto_auto_1fr] items-center gap-3 px-3 py-1.5 text-sm">
            <span className="text-right tabular-nums font-semibold" style={{ color: cW[k] ? CLS_META[k].color : 'rgba(255,255,255,.35)' }}>{cW[k]}</span>
            <Badge cls={k} size={20} />
            <span className="w-24">{CLS_META[k].label}</span>
            <span className="tabular-nums font-semibold" style={{ color: cB[k] ? CLS_META[k].color : 'rgba(255,255,255,.35)' }}>{cB[k]}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {(['opening', 'middlegame', 'endgame'] as const).map((ph) => {
          const g = phaseGrade(ph);
          return (
            <div key={ph} className="p-2 rounded-2xl bg-white/5 border border-white/10">
              <div className="capitalize text-white/70 mb-1">{ph}</div>
              {g ? <div className="flex flex-col items-center gap-1"><Badge cls={g.cls} size={26} /><span className="tabular-nums">{g.a.toFixed(0)}%</span></div> : <span className="text-white/40">–</span>}
            </div>
          );
        })}
      </div>
      {critical && critical.wpLoss > 8 && (
        <button className="w-full text-left p-3 rounded-2xl bg-blunder/15 border border-blunder/40 text-sm" onClick={() => onJump(critical.ply + 1)}>
          <div className="font-semibold flex items-center gap-2"><Badge cls={critical.cls} size={18} /> Critical moment · move {Math.floor(critical.ply / 2) + 1}</div>
          <div className="mt-1 text-white/85">{explainMove(game, analysis, critical)}</div>
          <div className="mt-1 text-[#8fc0ff] text-xs">Tap to jump there →</div>
        </button>
      )}
      {!hideStart && <Button variant="primary" className="w-full !py-3 !text-base" onClick={onStart}>Start review</Button>}
    </div>
  );
}

function ClockAt({ game, ply, color }: { game: ParsedGame; ply: number; color: 'w' | 'b' }) {
  let t: number | null = null;
  for (let i = ply - 1; i >= 0; i--) if ((i % 2 === 0) === (color === 'w') && game.clocks[i] != null) { t = game.clocks[i]; break; }
  if (t == null) t = game.base;
  return <span className={`font-mono text-xs sm:text-sm px-2 py-0.5 rounded-lg ${t < 10 ? 'bg-blunder/40' : 'bg-white/10'}`} aria-label="Clock">{Math.floor(t / 60)}:{String(Math.floor(t % 60)).padStart(2, '0')}</span>;
}
