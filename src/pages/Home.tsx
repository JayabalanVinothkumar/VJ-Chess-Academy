import { useMemo } from 'react';
import { Card, Ring, CountUp, BlurWords, Button, Pill } from '../components/Glass';
import { Board } from '../components/Board';
import { useGames } from '../lib/gameStore';
import { useStored, todayKey } from '../lib/storage';
import { defaultProgress, type PuzzleProgress } from '../lib/puzzles';
import { useActivity, streakDays, lastNDays, logActivity } from '../lib/activity';
import { useSettings } from '../lib/settings';
import { ENDGAME_CONCEPTS } from '../data/openings';
import { useMastery } from '../lib/mastery';
import { TopMistakeCard } from '../components/MistakeCoach';

const START = 1050;

function goalEstimate(points: { t: number; r: number }[], goal: number) {
  if (points.length < 5) return null;
  const t0 = points[0].t;
  const xs = points.map((p) => (p.t - t0) / 86_400_000), ys = points.map((p) => p.r);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / Math.max(1e-9, xs.reduce((s, x) => s + (x - mx) ** 2, 0));
  const current = ys.at(-1)!;
  if (current >= goal) return { done: true, slope, date: new Date() };
  if (slope <= 0.05) return { done: false, slope, date: null };
  const days = (goal - current) / slope;
  return { done: false, slope, date: new Date(Date.now() + days * 86_400_000) };
}

export function Home({ openSettings }: { openSettings: () => void }) {
  const games = useGames();
  const [settings] = useSettings();
  const [pz] = useStored<PuzzleProgress>('puzzles', defaultProgress());
  const [act] = useActivity();
  const mastery = useMastery();
  const goal = settings.goal;

  const ratingSeries = useMemo(() => games.parsed.filter((g) => g.rec.time_class === 'blitz').map((g) => ({ t: g.date.getTime(), r: g.myRating })).sort((a, b) => a.t - b.t), [games.parsed]);
  const current = games.stats?.blitz ?? ratingSeries.at(-1)?.r ?? START;
  const progress = (current - START) / (goal - START);
  const est = goalEstimate(ratingSeries, goal);

  const today = todayKey();
  const day = act[today] ?? { drills: 0, reviews: 0, endgame: 0 };
  const plan = [
    { label: '10 puzzles', done: Math.min(10, pz.daily[today] ?? 0), of: 10, to: '#/puzzles' },
    { label: '1 opening drill', done: Math.min(1, day.drills), of: 1, to: '#/learn' },
    { label: '1 game review', done: Math.min(1, day.reviews), of: 1, to: '#/review' },
    { label: '1 endgame concept', done: Math.min(1, day.endgame), of: 1, to: '#endgame' },
  ];
  const planPct = plan.reduce((s, p) => s + p.done / p.of, 0) / plan.length;
  const streak = streakDays(act, pz.daily);
  const week = lastNDays(7);
  const weekPuzzles = week.reduce((s, d) => s + (pz.daily[d] ?? 0), 0);
  const weekDrills = week.reduce((s, d) => s + (act[d]?.drills ?? 0), 0);
  const weekReviews = week.reduce((s, d) => s + (act[d]?.reviews ?? 0), 0);
  const weekAgo = Date.now() - 7 * 86_400_000;
  const puzzleDelta = pz.rating - (pz.history.find((h) => h.t >= weekAgo)?.r ?? pz.rating);
  const concept = ENDGAME_CONCEPTS[Math.floor(Date.now() / 86_400_000) % ENDGAME_CONCEPTS.length];

  const badges = [
    { id: 'rep', label: 'First repertoire', icon: '📚', done: mastery.repertoire != null },
    { id: '100', label: '100 puzzles', icon: '🧩', done: pz.solved >= 100, progress: `${Math.min(100, pz.solved)}/100` },
    { id: 'streak', label: '7-day streak', icon: '🔥', done: streak >= 7, progress: `${Math.min(7, streak)}/7` },
    { id: '50', label: '+50 rating', icon: '📈', done: pz.rating - (pz.history[0]?.r ?? pz.rating) >= 50 || current - (ratingSeries[0]?.r ?? current) >= 50 },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <BlurWords text="Your road to 1500" className="text-3xl sm:text-4xl font-extrabold tracking-tight" />
          <p className="text-white/70 mt-1">Openings, tactics and honest game review – 30 minutes a day.</p>
        </div>
        <div className="flex items-center gap-2">
          {games.demo && <Pill color="#f2c14e">Demo data</Pill>}
          <Button className="md:hidden" onClick={openSettings} aria-label="Settings">⚙︎</Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card tilt className="p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-6">
          <Ring value={progress} size={190} stroke={14} label="Progress to goal">
            <div>
              <div className="text-4xl font-extrabold"><CountUp value={current} /></div>
              <div className="text-xs text-white/70">blitz rating</div>
            </div>
          </Ring>
          <div className="flex-1 space-y-3 text-center sm:text-left">
            <div className="text-sm text-white/70">{games.demo ? 'Demo player' : games.username} · Chess.com blitz</div>
            <div className="text-2xl font-bold">{START} → {goal}</div>
            <div className="text-white/80 text-sm">
              {current >= goal ? 'Goal reached – set a new one in Settings.' : <>{goal - current} points to go · <CountUp value={Math.max(0, progress * 100)} />% of the way</>}
            </div>
            <div className="text-sm">
              {est?.date ? <>At your current pace you reach {goal} around <b>{est.date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</b>.</> : <span className="text-white/70">Play more rated blitz to estimate a goal date.</span>}
            </div>
            {games.demo && <a href="#/review" className="inline-block"><Button variant="primary">Connect Chess.com</Button></a>}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-lg">Today's plan · ~30 min</h2>
            <Ring value={planPct} size={56} stroke={6} shimmer={planPct < 1} label="Daily goal"><span className="text-xs font-bold">{Math.round(planPct * 100)}%</span></Ring>
          </div>
          <ul className="space-y-2">
            {plan.map((p) => (
              <li key={p.label}>
                <a href={p.to} onClick={(e) => { if (p.to === '#endgame') { e.preventDefault(); document.getElementById('endgame')?.scrollIntoView({ behavior: 'smooth' }); } }} className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10">
                  <span className={`grid place-items-center w-6 h-6 rounded-full text-xs font-bold ${p.done >= p.of ? 'bg-best text-black' : 'bg-white/15'}`} aria-hidden>{p.done >= p.of ? '✓' : ''}</span>
                  <span className="flex-1">{p.label}</span>
                  <span className="text-sm text-white/70 tabular-nums">{p.done}/{p.of}</span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <TopMistakeCard />

      <div className="grid gap-4 md:grid-cols-3">
        <Card tilt className="p-5 flex items-center gap-4">
          <svg viewBox="0 0 40 52" className="w-14 h-16 flame" aria-hidden>
            <defs><linearGradient id="fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff7a3d" /><stop offset=".6" stopColor="#ffb547" /><stop offset="1" stopColor="#ffe9a8" stopOpacity=".7" /></linearGradient></defs>
            <path d="M20 2c4 9 14 15 14 29a14 14 0 0 1-28 0c0-8 5-11 7-17 2 5 5 6 5 6s-2-9 2-18z" fill="url(#fl)" opacity=".85" />
            <path d="M20 26c2 4 7 6 7 13a7 7 0 0 1-14 0c0-4 3-6 4-9 1 2 3 3 3 3s-1-4 0-7z" fill="#fff" opacity=".55" />
          </svg>
          <div>
            <div className="text-3xl font-extrabold"><CountUp value={streak} /> <span className="text-base font-semibold text-white/70">day streak</span></div>
            <div className="text-sm text-white/70">Do any training today to keep it alive.</div>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-bold mb-2">This week</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><div className="text-2xl font-bold"><CountUp value={weekPuzzles} /></div><div className="text-white/70">puzzles</div></div>
            <div><div className="text-2xl font-bold"><CountUp value={weekDrills} /></div><div className="text-white/70">opening drills</div></div>
            <div><div className="text-2xl font-bold"><CountUp value={weekReviews} /></div><div className="text-white/70">games reviewed</div></div>
            <div><div className={`text-2xl font-bold ${puzzleDelta >= 0 ? 'text-best' : 'text-blunder'}`}>{puzzleDelta >= 0 ? '+' : ''}<CountUp value={puzzleDelta} /></div><div className="text-white/70">puzzle rating</div></div>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-bold mb-2">Achievements</h3>
          <div className="grid grid-cols-2 gap-2">
            {badges.map((b) => (
              <div key={b.id} className={`flex items-center gap-2 p-2 rounded-2xl border ${b.done ? 'bg-white/15 border-white/30' : 'bg-white/5 border-white/10 opacity-60'}`}>
                <span className="text-xl" aria-hidden>{b.icon}</span>
                <div className="text-xs leading-tight"><div className="font-semibold">{b.label}</div><div className="text-white/70">{b.done ? 'Unlocked' : b.progress ?? 'Locked'}</div></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card id="endgame" className="p-5 grid gap-5 md:grid-cols-[minmax(0,320px)_1fr] items-center">
        <Board fen={concept.fen} movable="none" />
        <div>
          <Pill>Endgame concept of the day</Pill>
          <h2 className="text-2xl font-bold mt-2">{concept.name}</h2>
          <p className="text-white/80 mt-2 leading-relaxed">{concept.text}</p>
          <Button className="mt-4" variant={day.endgame ? 'glass' : 'primary'} disabled={!!day.endgame} onClick={() => logActivity('endgame')}>{day.endgame ? 'Studied today ✓' : 'Mark as studied'}</Button>
        </div>
      </Card>
    </div>
  );
}
