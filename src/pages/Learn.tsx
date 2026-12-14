import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Route } from '../App';
import { go } from '../App';
import { Board, type Arrow } from '../components/Board';
import { Card, Button, Segmented, Pill, Ring, Sheet, BlurWords, Empty } from '../components/Glass';
import { MoveList } from '../components/Analysis';
import { OPENINGS, GAMBIT_LINKS, findVariation, buildTree, type Opening, type Variation, type TreeNode, type Trap, type ModelGame, type Group } from '../data/openings';
import { applyMove, playMoveSound, turnOf, weighted, naiveMove, useKeyNav } from '../lib/chessUtil';
import { useMastery, masteryPct, progressOf, markViewed, recordPractice, recordRecall, recordTest, setRepertoire, dueCards } from '../lib/mastery';
import { logActivity } from '../lib/activity';
import { SoundManager } from '../lib/sound';
import { engine } from '../lib/engine';

const DIFF_COLOR = { Beginner: '#3fbf5f', Intermediate: '#f2c14e', Advanced: '#ff9440' } as const;

export default function Learn({ route }: { route: Route }) {
  const [o, v] = route.parts;
  if (o && v) {
    const f = findVariation(o, v);
    if (f) return <VariationPage key={o + v} opening={f.opening} variation={f.variation} />;
  }
  if (o) {
    const op = OPENINGS.find((x) => x.id === o);
    if (op) { go(`learn/${op.id}/${op.variations[0].id}`); return null; }
  }
  return <LearnIndex />;
}

// ---------------------------------------------------------------- index
function LearnIndex() {
  const [tab, setTab] = useState<Group | 'repertoire'>('white');
  const mastery = useMastery();
  const [wizard, setWizard] = useState(false);
  const due = dueCards(mastery);
  const list: { opening: Opening; variations: Variation[] }[] =
    tab === 'gambit'
      ? [
          ...OPENINGS.filter((x) => x.group === 'gambit').map((x) => ({ opening: x, variations: x.variations })),
          ...GAMBIT_LINKS.map((l) => { const f = findVariation(l.opening, l.variation)!; return { opening: f.opening, variations: [f.variation] }; }),
        ]
      : OPENINGS.filter((x) => x.group === tab).map((x) => ({ opening: x, variations: x.variations }));

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <BlurWords text="Openings Academy" className="text-3xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70">Opening → Variation → Lesson → Drill → Test</p>
        </div>
        <Button variant="primary" onClick={() => setWizard(true)}>Build your repertoire</Button>
      </header>
      {due.length > 0 && (
        <Card className="p-4 flex flex-wrap items-center gap-3">
          <span className="text-2xl" aria-hidden>⏰</span>
          <div className="flex-1"><b>{due.length} line{due.length > 1 ? 's' : ''} due for recall</b><div className="text-sm text-white/70">Spaced repetition brings back the lines you missed.</div></div>
          {due.slice(0, 3).map(([o, v]) => { const f = findVariation(o, v); return f && <a key={o + v} href={`#/learn/${o}/${v}?mode=recall`}><Button>{f.variation.name}</Button></a>; })}
        </Card>
      )}
      <div className="overflow-x-auto scroll-thin -mx-1 px-1">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'white', label: 'As White' }, { value: 'vsE4', label: 'vs 1.e4' }, { value: 'vsD4', label: 'vs 1.d4' }, { value: 'gambit', label: 'Gambits' }, { value: 'repertoire', label: 'My repertoire' }]} />
      </div>
      {tab === 'repertoire' ? (
        <RepertoireTree onWizard={() => setWizard(true)} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map(({ opening, variations }) => (
            <Card key={opening.id + variations[0].id} tilt className="p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">{opening.name}</h2>
                  <div className="text-xs text-white/60">{opening.eco} · {opening.side === 'w' ? 'White' : 'Black'}</div>
                </div>
                <Pill>{variations.length} line{variations.length > 1 ? 's' : ''}</Pill>
              </div>
              <p className="text-sm text-white/75 mt-2 flex-1">{opening.summary}</p>
              <ul className="mt-3 space-y-1.5">
                {variations.map((v) => {
                  const pct = masteryPct(progressOf(mastery, opening.id, v.id));
                  return (
                    <li key={v.id}>
                      <a href={`#/learn/${opening.id}/${v.id}`} className="flex items-center gap-3 p-2 rounded-2xl hover:bg-white/10">
                        <Ring value={pct / 100} size={34} stroke={4} label={`${v.name} mastery`}><span className="text-[9px] font-bold">{pct}</span></Ring>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold truncate">{v.name}</div>
                          <div className="text-[11px] text-white/60">{v.eco} · <span style={{ color: DIFF_COLOR[v.difficulty] }}>{v.difficulty}</span>{v.gambit ? ' · Gambit' : ''}</div>
                        </div>
                        <span className="text-white/40" aria-hidden>›</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
      <RepertoireWizard open={wizard} onClose={() => setWizard(false)} />
    </div>
  );
}

function RepertoireTree({ onWizard }: { onWizard: () => void }) {
  const m = useMastery();
  if (!m.repertoire) return <Card className="p-8 text-center"><p className="mb-4 text-white/80">No repertoire yet. Pick one White system, one reply to 1.e4 and one to 1.d4.</p><Button variant="primary" onClick={onWizard}>Start the wizard</Button></Card>;
  const rows: [string, [string, string]][] = [['As White', m.repertoire.white], ['vs 1.e4', m.repertoire.vsE4], ['vs 1.d4', m.repertoire.vsD4]];
  const all = rows.flatMap(([, [o]]) => OPENINGS.find((x) => x.id === o)!.variations.map((v) => masteryPct(progressOf(m, o, v.id))));
  const overall = all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col items-center">
        <Ring value={overall / 100} size={110} stroke={10} label="Repertoire mastery"><div><div className="text-2xl font-extrabold">{Math.round(overall)}%</div><div className="text-[10px] text-white/70">{m.repertoire.style}</div></div></Ring>
        <div className="w-px h-6 bg-white/30" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {rows.map(([label, [oid]]) => {
          const op = OPENINGS.find((x) => x.id === oid)!;
          return (
            <div key={label} className="flex flex-col items-center">
              <div className="text-xs uppercase tracking-wider text-white/60">{label}</div>
              <div className="font-bold mb-2">{op.name}</div>
              <div className="flex flex-wrap justify-center gap-3">
                {op.variations.map((v) => {
                  const pct = masteryPct(progressOf(m, oid, v.id));
                  return (
                    <a key={v.id} href={`#/learn/${oid}/${v.id}`} className="flex flex-col items-center gap-1 w-24 text-center">
                      <Ring value={pct / 100} size={64} stroke={7} label={v.name}><span className="text-xs font-bold">{pct}%</span></Ring>
                      <span className="text-[11px] leading-tight text-white/80">{v.name}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-center mt-5"><Button onClick={onWizard}>Change repertoire</Button></div>
    </Card>
  );
}

const STYLES = {
  solid: { label: 'Solid & positional', white: ['london', 'london-main'], vsE4: ['caro-kann', 'caro-classical'], vsD4: ['slav', 'slav-main'] },
  classical: { label: 'Classical & principled', white: ['italian', 'giuoco-piano'], vsE4: ['french', 'french-advance'], vsD4: ['nimzo-indian', 'nimzo-rubinstein'] },
  aggressive: { label: 'Sharp & aggressive', white: ['vienna', 'vienna-gambit'], vsE4: ['sicilian', 'dragon'], vsD4: ['kings-indian', 'kid-classical'] },
  gambits: { label: 'Gambits & traps', white: ['italian', 'evans-gambit'], vsE4: ['scandinavian', 'scandi-qa5'], vsD4: ['budapest', 'budapest-main'] },
} as const;

function RepertoireWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [style, setStyle] = useState<keyof typeof STYLES>('classical');
  const [level, setLevel] = useState<'new' | 'mid' | 'exp'>('new');
  const pick = (() => {
    const s = STYLES[style];
    // Newer players get the simpler choice where a style's pick is "Advanced".
    if (level === 'new' && style === 'aggressive') return { ...s, vsE4: ['sicilian', 'alapin'] as const, vsD4: ['dutch', 'stonewall'] as const };
    return s;
  })();
  const lines: [string, readonly [string, string]][] = [['As White', pick.white], ['vs 1.e4', pick.vsE4], ['vs 1.d4', pick.vsD4]];
  return (
    <Sheet open={open} onClose={onClose} title="Build your repertoire">
      <div className="space-y-4">
        <div>
          <div className="text-sm text-white/70 mb-2">How do you like to play?</div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(STYLES) as (keyof typeof STYLES)[]).map((k) => (
              <button key={k} onClick={() => setStyle(k)} className={`p-3 rounded-2xl text-sm font-semibold text-left border ${style === k ? 'bg-white/25 border-white/40' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>{STYLES[k].label}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-sm text-white/70 mb-2">Your level</div>
          <Segmented value={level} onChange={setLevel} options={[{ value: 'new', label: '< 1200' }, { value: 'mid', label: '1200–1500' }, { value: 'exp', label: '1500+' }]} />
        </div>
        <div className="space-y-2">
          {lines.map(([label, [o, v]]) => {
            const f = findVariation(o, v)!;
            return (
              <div key={label} className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <div className="text-xs text-white/60">{label}</div>
                <div className="font-semibold">{f.opening.name} – {f.variation.name}</div>
                <div className="text-xs text-white/70">{f.variation.idea}</div>
              </div>
            );
          })}
        </div>
        <Button variant="primary" className="w-full" onClick={() => { setRepertoire({ white: [...pick.white], vsE4: [...pick.vsE4], vsD4: [...pick.vsD4], style: STYLES[style].label }); onClose(); go('learn'); }}>Save repertoire</Button>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- variation page
type Mode = 'explore' | 'learn' | 'practice' | 'recall' | 'sparring' | 'test';

function VariationPage({ opening, variation }: { opening: Opening; variation: Variation }) {
  const tree = useMemo(() => buildTree(variation), [variation]);
  const initialMode = (new URLSearchParams(location.hash.split('?')[1]).get('mode') as Mode) || 'explore';
  const [mode, setMode] = useState<Mode>(initialMode);
  const mastery = useMastery();
  const prog = progressOf(mastery, opening.id, variation.id);
  const pct = masteryPct(prog);
  const steps = [
    { label: 'Learn', done: !!prog?.viewed, unlocked: true },
    { label: 'Practice', done: (prog?.practiceBest ?? 0) >= 0.8, unlocked: !!prog?.viewed },
    { label: `Recall ${Math.min(3, prog?.card.streak ?? 0)}/3`, done: !!prog?.card.learned, unlocked: (prog?.practiceBest ?? 0) >= 0.6 },
    { label: `Test ${prog?.testBest ?? 0}/10`, done: (prog?.testBest ?? 0) >= 8, unlocked: (prog?.practiceBest ?? 0) >= 0.6 },
  ];
  const lockedMode = (m: Mode) => (m === 'practice' && !steps[1].unlocked) || ((m === 'recall' || m === 'test') && !steps[2].unlocked);

  return (
    <div className="space-y-4">
      <a href="#/learn" className="inline-block text-sm text-white/70 hover:text-white py-1">‹ Academy</a>
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex-1 min-w-[240px]">
            <div className="text-sm text-white/60">{opening.name}</div>
            <h1 className="text-xl sm:text-3xl font-extrabold leading-tight">{variation.name}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              <Pill>{variation.eco}</Pill>
              <Pill>{variation.side === 'w' ? '♔ White' : '♚ Black'}</Pill>
              <Pill color={DIFF_COLOR[variation.difficulty]}>{variation.difficulty}</Pill>
              <Pill color="#6aa8ff" className="hidden sm:inline-flex">🎯 {variation.eloFit}</Pill>
              {variation.gambit && <Pill color="#ff9440">Gambit</Pill>}
            </div>
            <p className="hidden sm:block mt-3 text-white/90"><b>Idea:</b> {variation.idea}</p>
          </div>
          <Ring value={pct / 100} size={60} stroke={7} label="Mastery"><div><div className="text-xl font-extrabold">{pct}%</div><div className="text-[10px] text-white/60">mastery</div></div></Ring>
        </div>
        <ol className="hidden sm:flex flex-wrap gap-2 mt-4" aria-label="Unlock path">
          {steps.map((s, i) => (
            <li key={i} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border ${s.done ? 'bg-best/25 border-best/50' : s.unlocked ? 'bg-white/10 border-white/20' : 'bg-white/5 border-white/10 text-white/40'}`}>
              <span aria-hidden>{s.done ? '✓' : s.unlocked ? '○' : '🔒'}</span>{s.label}{i === 2 && prog?.card.learned ? ' · Learned' : ''}
            </li>
          ))}
        </ol>
      </Card>

      <div className="overflow-x-auto scroll-thin -mx-1 px-1">
        <Segmented<Mode> value={mode} onChange={(m) => !lockedMode(m) && setMode(m)} options={(['explore', 'learn', 'practice', 'recall', 'sparring', 'test'] as Mode[]).map((m) => ({ value: m, label: <>{lockedMode(m) && '🔒 '}{m[0].toUpperCase() + m.slice(1)}</> }))} />
      </div>

      {mode === 'explore' && <Explorer tree={tree} variation={variation} />}
      {mode === 'learn' && <LearnMode tree={tree} opening={opening} variation={variation} />}
      {(mode === 'practice' || mode === 'recall') && <PracticeMode key={mode} tree={tree} opening={opening} variation={variation} recall={mode === 'recall'} />}
      {mode === 'sparring' && <Sparring tree={tree} variation={variation} />}
      {mode === 'test' && <TestMode tree={tree} opening={opening} variation={variation} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-bold text-lg mb-2">Plans</h2>
          <p className="text-sm"><b>Structure:</b> {variation.structure}</p>
          <p className="text-sm mt-2"><b>White:</b> {variation.plans.white}</p>
          <p className="text-sm mt-2"><b>Black:</b> {variation.plans.black}</p>
          <div className="flex flex-wrap gap-1.5 mt-3">{variation.keySquares.map((s) => <Pill key={s}>Key: {s}</Pill>)}</div>
        </Card>
        <Card className="p-5">
          <h2 className="font-bold text-lg mb-2">Traps & tactics</h2>
          {variation.traps.length ? variation.traps.map((t) => <TrapPuzzle key={t.name} trap={t} />) : <Empty>No classic trap in this line – train its tactics instead.</Empty>}
          {opening.puzzleTag && <a href={`#/puzzles?mode=opening&opening=${opening.puzzleTag}`}><Button className="mt-2">Tactics from the {opening.name} →</Button></a>}
        </Card>
      </div>
      <ModelGames games={opening.modelGames} />
    </div>
  );
}

// ---- shared helpers
function mainPath(tree: TreeNode) {
  const path: TreeNode[] = [tree];
  let n = tree;
  while (n.children[0]) { n = n.children[0]; path.push(n); }
  return path;
}
const arrowsOf = (n?: TreeNode): Arrow[] => n?.arrows.map((a) => ({ from: a.from, to: a.to, color: a.color })) ?? [];

function Layout({ board, side }: { board: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,560px)_1fr] items-start">
      <div className="lg:sticky lg:top-4">{board}</div>
      <Card className="p-4 sm:p-5 min-h-[240px]" reveal={false}>{side}</Card>
    </div>
  );
}

// ---- Explore: interactive move tree
function Explorer({ tree, variation }: { tree: TreeNode; variation: Variation }) {
  const [path, setPath] = useState<TreeNode[]>([tree]);
  const node = path[path.length - 1];
  const prev = path[path.length - 2];
  const goTo = (p: TreeNode[]) => { const n = p[p.length - 1]; if (p.length > path.length && n.san) { const r = applyMove(p[p.length - 2].fen, n.uci); r && playMoveSound(r.move); } setPath(p); };
  const next = () => node.children[0] && goTo([...path, node.children[0]]);
  const back = () => path.length > 1 && setPath(path.slice(0, -1));
  useEffect(() => {
    const h = useKeyNav(back, next, () => setPath([tree]), () => { let p = [...path]; while (p[p.length - 1].children[0]) p = [...p, p[p.length - 1].children[0]]; setPath(p); });
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  const onMove = (from: string, to: string, promotion?: string) => {
    const r = applyMove(node.fen, { from, to, promotion });
    const child = r && node.children.find((c) => c.uci === r.move.from + r.move.to + (r.move.promotion ?? ''));
    if (child) goTo([...path, child]); else SoundManager.play('illegal');
  };
  const nextArrow: Arrow[] = node.children[0] ? [{ from: node.children[0].uci.slice(0, 2), to: node.children[0].uci.slice(2, 4), color: 'blue' }] : [];
  return (
    <Layout
      board={<>
        <Board fen={node.fen} orientation={variation.side} onMove={onMove} lastMove={node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] : null} arrows={[...arrowsOf(node), ...nextArrow]} />
        <div className="flex justify-center gap-2 mt-3">
          <Button onClick={() => setPath([tree])} aria-label="Start">⏮</Button>
          <Button onClick={back} aria-label="Back">◀</Button>
          <Button onClick={next} aria-label="Forward">▶</Button>
        </div>
      </>}
      side={<>
        <div className="text-sm text-white/60 mb-1">Click a move or use ← → keys. Blue arrow = next book move.</div>
        <div className="min-h-[3rem] p-3 rounded-2xl bg-white/5 border border-white/10 mb-3">
          {node.san ? <><b>{Math.ceil(node.ply / 2)}{node.ply % 2 ? '.' : '...'} {node.san}</b> {node.comment ?? <span className="text-white/60">Book move.</span>}</> : <span className="text-white/70">Starting position. {variation.idea}</span>}
          {prev && node.branchName && <div className="text-xs text-[#8fc0ff] mt-1">Branch: {node.branchName}</div>}
        </div>
        <TreeView node={tree} path={path} onPick={(p) => setPath(p)} trail={[tree]} />
      </>}
    />
  );
}

function TreeView({ node, path, onPick, trail }: { node: TreeNode; path: TreeNode[]; onPick: (p: TreeNode[]) => void; trail: TreeNode[] }) {
  // Render the main line inline; branches as indented sub-lines.
  const items: React.ReactElement[] = [];
  let n = node, t = trail;
  while (n.children.length) {
    const [main, ...alts] = n.children;
    const tMain = [...t, main];
    const active = path.includes(main);
    items.push(
      <button key={main.ply + main.san + items.length} onClick={() => onPick(tMain)} className={`px-1.5 py-0.5 rounded-md text-sm ${path[path.length - 1] === main ? 'bg-white/30 font-bold' : active ? 'bg-white/10' : 'hover:bg-white/10'}`}>
        {main.ply % 2 ? `${Math.ceil(main.ply / 2)}. ` : ''}{main.san}
      </button>
    );
    for (const alt of alts) {
      items.push(
        <div key={'alt' + alt.ply + alt.san} className="w-full pl-4 border-l-2 border-[#6aa8ff]/50 my-1">
          <div className="text-[11px] text-[#8fc0ff]">{alt.branchName}</div>
          <div className="flex flex-wrap gap-0.5">
            <button onClick={() => onPick([...t, alt])} className={`px-1.5 py-0.5 rounded-md text-sm ${path[path.length - 1] === alt ? 'bg-white/30 font-bold' : 'hover:bg-white/10'}`}>{Math.ceil(alt.ply / 2)}{alt.ply % 2 ? '.' : '...'} {alt.san}</button>
            <TreeView node={alt} path={path} onPick={onPick} trail={[...t, alt]} />
          </div>
        </div>
      );
    }
    n = main; t = tMain;
  }
  return <div className="flex flex-wrap gap-0.5 items-center">{items}</div>;
}

// ---- Learn: app plays both sides and explains
function LearnMode({ tree, opening, variation }: { tree: TreeNode; opening: Opening; variation: Variation }) {
  const path = useMemo(() => mainPath(tree), [tree]);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const node = path[i];
  useEffect(() => { if (i === path.length - 1) { markViewed(opening.id, variation.id); } }, [i]);
  useEffect(() => {
    if (!auto) return;
    if (i >= path.length - 1) { setAuto(false); return; }
    const t = setTimeout(() => step(1), 1800);
    return () => clearTimeout(t);
  }, [auto, i]);
  const step = (d: number) => {
    const j = Math.max(0, Math.min(path.length - 1, i + d));
    if (j > i) { const r = applyMove(path[i].fen, path[j].uci); r && playMoveSound(r.move); }
    setI(j);
  };
  useEffect(() => { const h = useKeyNav(() => step(-1), () => step(1)); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); });
  return (
    <Layout
      board={<>
        <Board fen={node.fen} orientation={variation.side} movable="none" lastMove={node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] : null} arrows={arrowsOf(node)} />
        <div className="flex justify-center gap-2 mt-3">
          <Button onClick={() => step(-1)}>◀ Back</Button>
          <Button variant="primary" onClick={() => setAuto(!auto)}>{auto ? '⏸ Pause' : '▶ Autoplay'}</Button>
          <Button onClick={() => step(1)}>Next ▶</Button>
        </div>
      </>}
      side={<>
        <div className="text-xs text-white/60">Move {Math.ceil(Math.max(1, i) / 2)} of {Math.ceil((path.length - 1) / 2)}</div>
        <div className="h-1.5 rounded-full bg-white/10 my-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-[#6aa8ff] to-[#b07bff] transition-all" style={{ width: `${(i / (path.length - 1)) * 100}%` }} /></div>
        <div className="text-xl font-bold mt-3">{i === 0 ? 'Starting position' : `${Math.ceil(node.ply / 2)}${node.ply % 2 ? '.' : '...'} ${node.san}`}</div>
        <p className="mt-2 text-white/85 leading-relaxed min-h-[4rem]">{i === 0 ? variation.idea : node.comment ?? 'A standard book move – keep developing and follow the plan.'}</p>
        {i === path.length - 1 && <div className="mt-4 p-3 rounded-2xl bg-best/20 border border-best/40">Line complete! Next: <button className="underline" onClick={() => go(`learn/${opening.id}/${variation.id}?mode=practice`)}>Practice it</button>.</div>}
        <MoveList className="mt-4 max-h-56" moves={path.slice(1).map((n) => ({ san: n.san }))} current={i} onSelect={setI} />
      </>}
    />
  );
}

// ---- Practice & Recall: you play your side, the app replies with weighted book moves
function PracticeMode({ tree, opening, variation, recall }: { tree: TreeNode; opening: Opening; variation: Variation; recall: boolean }) {
  const [node, setNode] = useState(tree);
  const [hist, setHist] = useState<TreeNode[]>([tree]);
  const [mistakes, setMistakes] = useState(0);
  const [userMoves, setUserMoves] = useState(0);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad' | 'info'; text: string } | null>(null);
  const [hint, setHint] = useState<Arrow[]>([]);
  const [shake, setShake] = useState(0);
  const [done, setDone] = useState(false);
  const missedHere = useRef(false);
  const mkRef = useRef(0), umRef = useRef(0), started = useRef(false);
  const mySide = variation.side;

  const advance = (n: TreeNode, h: TreeNode[]) => {
    setNode(n); setHist(h);
    if (!n.children.length) { finish(); return; }
    if (turnOf(n.fen) !== mySide) {
      setTimeout(() => {
        const reply = weighted(n.children, (c) => c.weight);
        const r = applyMove(n.fen, reply.uci);
        r && playMoveSound(r.move);
        setMsg({ kind: 'info', text: `Opponent plays ${reply.san}${reply.branchName ? ` (${reply.branchName})` : ''}.` });
        advance(reply, [...h, reply]);
      }, 450);
    }
  };
  useEffect(() => { if (started.current) return; started.current = true; advance(tree, [tree]); /* eslint-disable-next-line */ }, []);

  const finish = () => {
    setDone(true);
    logActivity('drills');
    const mk = mkRef.current, um = umRef.current;
    const score = um ? Math.max(0, 1 - mk / um) : 1;
    if (recall) {
      const q = mk === 0 ? 5 : mk === 1 ? 3 : mk === 2 ? 2 : 1;
      recordRecall(opening.id, variation.id, q);
      SoundManager.play(q >= 4 ? 'win' : 'gameEnd');
    } else {
      recordPractice(opening.id, variation.id, score);
      SoundManager.play(score >= 0.8 ? 'win' : 'gameEnd');
    }
  };

  const onMove = (from: string, to: string, promotion?: string) => {
    if (done || turnOf(node.fen) !== mySide) return;
    const r = applyMove(node.fen, { from, to, promotion });
    if (!r) return;
    const uci = r.move.from + r.move.to + (r.move.promotion ?? '');
    const child = node.children.find((c) => c.uci === uci);
    if (child) {
      playMoveSound(r.move);
      if (!missedHere.current) umRef.current++;
      setUserMoves(umRef.current);
      missedHere.current = false;
      setHint([]);
      setMsg({ kind: 'ok', text: recall ? `✓ ${child.san}` : `✓ ${child.san} – ${child.comment ?? 'correct book move.'}` });
      advance(child, [...hist, child]);
    } else {
      SoundManager.play('wrong');
      setShake((s) => s + 1);
      if (!missedHere.current) { mkRef.current++; umRef.current++; }
      setMistakes(mkRef.current); setUserMoves(umRef.current);
      missedHere.current = true;
      const correct = node.children[0];
      if (recall) {
        setMsg({ kind: 'bad', text: `✗ ${r.move.san} isn't in your repertoire. The book move was ${correct.san}.` });
        setHint([{ from: correct.uci.slice(0, 2), to: correct.uci.slice(2, 4), color: 'green' }]);
      } else {
        setMsg({ kind: 'bad', text: `✗ ${r.move.san} isn't the book move. Hint: move your ${pieceName(node.fen, correct.uci)} – the correct move is ${correct.san}.` });
        setHint([{ from: correct.uci.slice(0, 2), to: correct.uci.slice(2, 4), color: 'green' }]);
      }
    }
  };
  const restart = () => { mkRef.current = 0; umRef.current = 0; setDone(false); setMistakes(0); setUserMoves(0); setMsg(null); setHint([]); missedHere.current = false; advance(tree, [tree]); };
  const last = node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] as [string, string] : null;
  const prog = progressOf(useMastery(), opening.id, variation.id);
  return (
    <Layout
      board={<Board fen={node.fen} orientation={mySide} movable={done ? 'none' : mySide} onMove={onMove} lastMove={last} arrows={hint} shake={shake} />}
      side={<>
        <h3 className="font-bold text-lg">{recall ? 'Recall – no hints' : 'Practice'}</h3>
        <p className="text-sm text-white/70">{recall ? 'Play the line from memory. Lines you miss come back sooner (SM-2). Three perfect recalls in a row marks the line as learned.' : `You play ${mySide === 'w' ? 'White' : 'Black'}; the app answers with the opponent's most common replies.`}</p>
        {msg && <div className={`mt-3 p-3 rounded-2xl text-sm border ${msg.kind === 'ok' ? 'bg-best/15 border-best/40' : msg.kind === 'bad' ? 'bg-blunder/15 border-blunder/40' : 'bg-white/5 border-white/15'}`} role="status">{msg.text}</div>}
        <div className="mt-3 text-sm">Mistakes: <b>{mistakes}</b> · Your moves: <b>{userMoves}</b></div>
        {recall && prog && <div className="mt-1 text-sm">Recall streak: <b>{Math.min(3, prog.card.streak)}/3</b>{prog.card.learned ? ' · Learned ✓' : ''} · next review {new Date(prog.card.due).toLocaleDateString()}</div>}
        {done && (
          <div className="mt-4 p-4 rounded-2xl bg-white/10 border border-white/20">
            <div className="font-bold">Line finished!</div>
            <div className="text-sm">Score: {userMoves ? Math.round(Math.max(0, 1 - mistakes / userMoves) * 100) : 100}%</div>
            <div className="flex gap-2 mt-3"><Button variant="primary" onClick={restart}>Again</Button></div>
          </div>
        )}
        <MoveList className="mt-4 max-h-48" moves={hist.slice(1).map((n) => ({ san: n.san }))} current={hist.length - 1} onSelect={() => {}} />
      </>}
    />
  );
}

function pieceName(fen: string, uci: string) {
  const p = new Chess(fen).get(uci.slice(0, 2) as any);
  return p ? ({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } as const)[p.type] : 'piece';
}

// ---- Sparring: play on from the final position against the engine
function Sparring({ tree, variation }: { tree: TreeNode; variation: Variation }) {
  const start = mainPath(tree).at(-1)!;
  const [fen, setFen] = useState(start.fen);
  const [moves, setMoves] = useState<string[]>([]);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [level, setLevel] = useState<'2' | '6' | '12' | '20'>('6');
  const [thinking, setThinking] = useState(false);
  const [engineOk, setEngineOk] = useState<boolean | null>(null);
  const mySide = variation.side;
  const c = new Chess(fen);
  const over = c.isGameOver();
  useEffect(() => { engine.init().then(setEngineOk); }, []);
  const engineMove = async (f: string) => {
    setThinking(true);
    let uci: string | null = null;
    try { uci = await engine.play(f, +level, 250 + +level * 40); } catch { uci = naiveMove(f); }
    const r = uci ? applyMove(f, uci) : null;
    setThinking(false);
    if (r) { playMoveSound(r.move); setFen(r.fen); setMoves((m) => [...m, r.move.san]); setLast([r.move.from, r.move.to]); if (new Chess(r.fen).isCheckmate()) SoundManager.play('gameEnd'); }
  };
  const asked = useRef('');
  useEffect(() => { if (turnOf(fen) !== mySide && !over && asked.current !== fen) { asked.current = fen; engineMove(fen); } /* eslint-disable-next-line */ }, [fen]);
  const onMove = (from: string, to: string, promotion?: string) => {
    if (thinking || turnOf(fen) !== mySide) return;
    const r = applyMove(fen, { from, to, promotion });
    if (!r) return SoundManager.play('illegal');
    playMoveSound(r.move); setFen(r.fen); setMoves((m) => [...m, r.move.san]); setLast([r.move.from, r.move.to]);
    if (new Chess(r.fen).isCheckmate()) SoundManager.play('win');
  };
  return (
    <Layout
      board={<Board fen={fen} orientation={mySide} movable={over ? 'none' : mySide} onMove={onMove} lastMove={last} />}
      side={<>
        <h3 className="font-bold text-lg">Sparring</h3>
        <p className="text-sm text-white/70">Play on from the end of the main line. {engineOk === false && 'Engine unavailable – using a simple built-in opponent.'}</p>
        <div className="mt-3"><Segmented value={level} onChange={setLevel} options={[{ value: '2', label: 'Easy' }, { value: '6', label: 'Club' }, { value: '12', label: 'Strong' }, { value: '20', label: 'Max' }]} /></div>
        <div className="mt-3 text-sm">{over ? (c.isCheckmate() ? (turnOf(fen) === mySide ? 'Checkmate – the engine wins.' : 'Checkmate – you win! 🎉') : 'Draw.') : thinking ? 'Engine is thinking…' : turnOf(fen) === mySide ? 'Your move.' : ''}</div>
        <div className="flex gap-2 mt-3"><Button onClick={() => { setFen(start.fen); setMoves([]); setLast(null); }}>Restart</Button></div>
        <MoveList className="mt-4 max-h-56" moves={[...(turnOf(start.fen) === 'b' ? [{ san: '…' }] : []), ...moves.map((san) => ({ san }))]} current={moves.length + (turnOf(start.fen) === 'b' ? 1 : 0)} onSelect={() => {}} />
      </>}
    />
  );
}

// ---- Test: 10 positions, play the book move
function TestMode({ tree, opening, variation }: { tree: TreeNode; opening: Opening; variation: Variation }) {
  const questions = useMemo(() => {
    const nodes: TreeNode[] = [];
    const walk = (n: TreeNode) => { if (n.children.length && turnOf(n.fen) === variation.side) nodes.push(n); n.children.forEach(walk); };
    walk(tree);
    const out: TreeNode[] = [];
    const pool = [...nodes].sort(() => Math.random() - 0.5);
    for (let i = 0; i < 10; i++) out.push(pool[i % pool.length]);
    return out;
  }, [tree, variation.side]);
  const [q, setQ] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const finished = q >= questions.length;
  useEffect(() => { if (finished) { recordTest(opening.id, variation.id, score); logActivity('drills'); SoundManager.play(score >= 8 ? 'win' : 'gameEnd'); } /* eslint-disable-next-line */ }, [finished]);
  const node = questions[Math.min(q, questions.length - 1)];
  const onMove = (from: string, to: string, promotion?: string) => {
    if (feedback || finished) return;
    const r = applyMove(node.fen, { from, to, promotion });
    if (!r) return;
    const ok = node.children.some((c) => c.uci === r.move.from + r.move.to + (r.move.promotion ?? ''));
    if (ok) { setScore((s) => s + 1); SoundManager.play('correct'); setFeedback(`✓ ${r.move.san}`); }
    else { SoundManager.play('wrong'); setShake((s) => s + 1); setFeedback(`✗ Book move: ${node.children.map((c) => c.san).join(' or ')}`); }
    setTimeout(() => { setFeedback(null); setQ((x) => x + 1); }, 1100);
  };
  if (finished) {
    return (
      <Card className="p-8 text-center">
        <div className="text-5xl font-extrabold">{score}/10</div>
        <p className="text-white/70 mt-2">{score >= 8 ? 'Excellent – this line is solid.' : 'Review the tree and try again.'}</p>
        <Button className="mt-4" variant="primary" onClick={() => { setQ(0); setScore(0); }}>Retake test</Button>
      </Card>
    );
  }
  return (
    <Layout
      board={<Board fen={node.fen} orientation={variation.side} movable={variation.side} onMove={onMove} lastMove={node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] : null} shake={shake} />}
      side={<>
        <h3 className="font-bold text-lg">Test · question {q + 1}/10</h3>
        <p className="text-sm text-white/70">Play the book move for {variation.side === 'w' ? 'White' : 'Black'}. Score so far: {score}</p>
        <div className="mt-3 text-sm text-white/80">Position after {node.ply ? `${Math.ceil(node.ply / 2)}${node.ply % 2 ? '.' : '...'} ${node.san}` : 'the start'}.</div>
        {feedback && <div className={`mt-3 p-3 rounded-2xl border ${feedback.startsWith('✓') ? 'bg-best/15 border-best/40' : 'bg-blunder/15 border-blunder/40'}`} role="status">{feedback}</div>}
      </>}
    />
  );
}

// ---- Trap mini-puzzles
function TrapPuzzle({ trap }: { trap: Trap }) {
  const start = useMemo(() => { const c = new Chess(); trap.setup.split(' ').forEach((m) => c.move(m)); return c; }, [trap]);
  const solution = trap.solution.split(' ');
  const [open, setOpen] = useState(false);
  const [fen, setFen] = useState(start.fen());
  const [idx, setIdx] = useState(0);
  const [state, setState] = useState<'play' | 'solved' | 'failed'>('play');
  const [shake, setShake] = useState(0);
  const [last, setLast] = useState<[string, string] | null>(null);
  const side = start.turn();
  const reset = () => { setFen(start.fen()); setIdx(0); setState('play'); setLast(null); };
  const onMove = (from: string, to: string, promotion?: string) => {
    if (state !== 'play') return;
    const r = applyMove(fen, { from, to, promotion });
    if (!r) return;
    const want = applyMove(fen, solution[idx]);
    if (want && (want.move.san === r.move.san || new Chess(r.fen).isCheckmate())) {
      playMoveSound(r.move);
      setFen(r.fen); setLast([r.move.from, r.move.to]);
      if (idx + 1 >= solution.length || new Chess(r.fen).isCheckmate()) { setState('solved'); SoundManager.play('correct'); return; }
      const reply = applyMove(r.fen, solution[idx + 1])!;
      setTimeout(() => { playMoveSound(reply.move); setFen(reply.fen); setLast([reply.move.from, reply.move.to]); setIdx(idx + 2); if (idx + 2 >= solution.length) { setState('solved'); SoundManager.play('correct'); } }, 400);
    } else { SoundManager.play('wrong'); setShake((s) => s + 1); setState('failed'); }
  };
  return (
    <div className="border-b border-white/10 last:border-0 py-2">
      <button className="w-full flex items-center justify-between text-left font-semibold" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>🪤 {trap.name}</span><span className="text-white/50">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="grid sm:grid-cols-[220px_1fr] gap-3 mt-2">
          <Board fen={fen} orientation={side} movable={state === 'play' ? side : 'none'} onMove={onMove} lastMove={last} shake={shake} />
          <div className="text-sm">
            <p className="text-white/80">{side === 'w' ? 'White' : 'Black'} to move. Find the tactic.</p>
            {state === 'solved' && <p className="mt-2 p-2 rounded-xl bg-best/20 border border-best/40">✓ {trap.explain}</p>}
            {state === 'failed' && <p className="mt-2 p-2 rounded-xl bg-blunder/20 border border-blunder/40">Not this time. Solution: {trap.solution}. {trap.explain}</p>}
            <Button className="mt-2 !py-1" onClick={reset}>Reset</Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Model games with "predict the next move"
function ModelGames({ games }: { games: ModelGame[] }) {
  const [sel, setSel] = useState(0);
  const g = games[sel];
  const plies = useMemo(() => {
    if (!g) return [] as { fen: string; san: string; uci: string }[];
    const c = new Chess();
    const out = [{ fen: c.fen(), san: '', uci: '' }];
    for (const m of g.moves.split(' ')) { const mv = c.move(m); out.push({ fen: c.fen(), san: mv.san, uci: mv.from + mv.to }); }
    return out;
  }, [g]);
  const [i, setI] = useState(0);
  const [predict, setPredict] = useState(false);
  const [side, setSide] = useState<'w' | 'b'>('w');
  const [stats, setStats] = useState({ ok: 0, total: 0 });
  const [fb, setFb] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  useEffect(() => { setI(0); setStats({ ok: 0, total: 0 }); setFb(null); if (g) setSide(g.result === '0-1' ? 'b' : 'w'); }, [sel]);
  // In predict mode, auto-play the other side's moves.
  useEffect(() => {
    if (!predict || i >= plies.length - 1) return;
    if (turnOf(plies[i].fen) !== side) { const t = setTimeout(() => step(1), 600); return () => clearTimeout(t); }
  }, [predict, i, side]);
  const step = (d: number) => {
    const j = Math.max(0, Math.min(plies.length - 1, i + d));
    if (j === i + 1) { const r = applyMove(plies[i].fen, plies[j].uci); r && playMoveSound(r.move); }
    setI(j);
  };
  useEffect(() => { const h = useKeyNav(() => step(-1), () => step(1)); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); });
  if (!games.length) return null;
  const onMove = (from: string, to: string, promotion?: string) => {
    if (!predict || turnOf(plies[i].fen) !== side) return;
    const r = applyMove(plies[i].fen, { from, to, promotion });
    if (!r) return;
    const right = plies[i + 1]?.san === r.move.san;
    setStats((s) => ({ ok: s.ok + (right ? 1 : 0), total: s.total + 1 }));
    if (right) { SoundManager.play('correct'); setFb(`✓ ${r.move.san} – that's what was played.`); }
    else { SoundManager.play('wrong'); setShake((s) => s + 1); setFb(`You chose ${r.move.san}; the game continued ${plies[i + 1]?.san}.`); }
    step(1);
  };
  const note = g.notes[i];
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="font-bold text-lg">Model games</h2>
        <Segmented value={String(sel)} onChange={(v) => setSel(+v)} options={games.map((x, k) => ({ value: String(k), label: x.illustrative ? `Illustrative ${k + 1}` : `${x.white.split(' ').at(-1)}–${x.black.split(' ').at(-1)}` }))} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div>
          <Board fen={plies[i].fen} orientation={predict ? side : 'w'} movable={predict ? side : 'none'} onMove={onMove} lastMove={plies[i].uci ? [plies[i].uci.slice(0, 2), plies[i].uci.slice(2, 4)] : null} shake={shake} />
          <div className="flex justify-center gap-2 mt-3">
            <Button onClick={() => setI(0)}>⏮</Button><Button onClick={() => step(-1)}>◀</Button><Button onClick={() => step(1)}>▶</Button><Button onClick={() => setI(plies.length - 1)}>⏭</Button>
          </div>
        </div>
        <div className="text-sm">
          <div className="font-semibold">{g.white} vs {g.black}</div>
          <div className="text-white/60">{g.event}, {g.year} · {g.result}</div>
          {g.illustrative && <Pill color="#f2c14e" className="mt-1">Engine-played illustrative game, not a historical game</Pill>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2"><input type="checkbox" className="w-4 h-4 accent-[#5b9cff]" checked={predict} onChange={(e) => { setPredict(e.target.checked); setStats({ ok: 0, total: 0 }); }} /> Predict the next move as</label>
            <Segmented value={side} onChange={setSide} options={[{ value: 'w', label: 'White' }, { value: 'b', label: 'Black' }]} />
          </div>
          {predict && <div className="mt-2">Predicted {stats.ok}/{stats.total}{stats.total ? ` (${Math.round((stats.ok / stats.total) * 100)}%)` : ''}</div>}
          {fb && <div className="mt-2 p-2 rounded-xl bg-white/10" role="status">{fb}</div>}
          {note && <div className="mt-3 p-3 rounded-2xl bg-[#6aa8ff]/15 border border-[#6aa8ff]/40">💬 {note}</div>}
          <MoveList className="mt-3 max-h-60" moves={plies.slice(1).map((p) => ({ san: p.san }))} current={i} onSelect={(p) => !predict && setI(p)} />
        </div>
      </div>
    </Card>
  );
}
