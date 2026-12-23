import React, { useEffect, useState, lazy, Suspense } from 'react';
import { ToastProvider, Sheet, Segmented, Button } from './components/Glass';
import { SoundManager, type SoundPack } from './lib/sound';
import { useSettings, BOARD_THEMES, PIECE_SETS, type BoardTheme, type PieceSet } from './lib/settings';
import { useGames, disconnect } from './lib/gameStore';
import { getProgress, setProgress } from './lib/puzzles';
import { Home } from './pages/Home';

const Learn = lazy(() => import('./pages/Learn'));
const Puzzles = lazy(() => import('./pages/Puzzles'));
const Review = lazy(() => import('./pages/Review'));
const Stats = lazy(() => import('./pages/Stats'));

export type Route = { page: 'home' | 'learn' | 'puzzles' | 'review' | 'stats' | 'coach'; parts: string[]; query: URLSearchParams };
const parse = (): Route => {
  const [path, q] = location.hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const page = (['home', 'learn', 'puzzles', 'review', 'stats', 'coach'].includes(parts[0]) ? parts[0] : 'home') as Route['page'];
  return { page, parts: parts.slice(1), query: new URLSearchParams(q) };
};
export const go = (to: string) => { location.hash = '#/' + to; };

const NAV: { page: Route['page']; label: string; icon: React.ReactElement }[] = [
  { page: 'home', label: 'Home', icon: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /> },
  { page: 'learn', label: 'Learn', icon: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /> },
  { page: 'puzzles', label: 'Puzzles', icon: <path d="M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3z" /> },
  { page: 'review', label: 'Review', icon: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M8 11h6M11 8v6" /></> },
  { page: 'coach', label: 'Coach', icon: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /> },
];

function Icon({ children }: { children: React.ReactElement }) {
  return <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export default function App() {
  const [route, setRoute] = useState(parse);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    SoundManager.installUnlock();
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // A single game review is full-screen on phones: its own control bar replaces the tab bar.
  const reviewing = route.page === 'review' && !!route.parts[0];
  const page = {
    home: <Home openSettings={() => setSettingsOpen(true)} />,
    learn: <Learn route={route} />,
    puzzles: <Puzzles route={route} />,
    review: <Review route={route} />,
    stats: <Stats />,
    coach: <Stats />,
  }[route.page];

  return (
    <ToastProvider>
      <div className="orb orb-a" />
      <div className="orb orb-b" />
      <div className="relative z-10 min-h-full flex">
        {/* Desktop sidebar */}
        <nav className="hidden md:flex flex-col items-center gap-2 w-[88px] shrink-0 sticky top-0 h-screen py-5 glass !rounded-none !border-y-0 !border-l-0" aria-label="Main">
          <a href="#/home" className="mb-4 grid place-items-center w-12 h-12 rounded-2xl bg-gradient-to-br from-[#6aa8ff] to-[#9b6bff] shadow-lg" aria-label="Rook & Glass home">
            <svg viewBox="0 0 64 64" className="w-8 h-8"><path d="M20 50h24v-5H20zm3-7h18l-2-15h4V18h-5v4h-4v-4h-4v4h-4v-4h-5v10h4z" fill="#fff" /></svg>
          </a>
          {NAV.map((n) => (
            <a key={n.page} href={`#/${n.page}`} aria-current={route.page === n.page || (n.page === 'coach' && route.page === 'stats') ? 'page' : undefined} className={`flex flex-col items-center gap-1 w-16 py-2 rounded-2xl text-[11px] font-semibold transition ${route.page === n.page || (n.page === 'coach' && route.page === 'stats') ? 'bg-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35)]' : 'text-white/60 hover:text-white hover:bg-white/10'}`}>
              <Icon>{n.icon}</Icon>{n.label}
            </a>
          ))}
          <div className="flex-1" />
          <button onClick={() => setSettingsOpen(true)} className="flex flex-col items-center gap-1 w-16 py-2 rounded-2xl text-[11px] font-semibold text-white/60 hover:text-white hover:bg-white/10" aria-label="Settings">
            <Icon><><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" /></></Icon>
            Settings
          </button>
        </nav>
        <main className={`flex-1 min-w-0 px-3 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-6 ${reviewing ? 'pb-[calc(84px+env(safe-area-inset-bottom))]' : 'pb-[calc(76px+env(safe-area-inset-bottom))]'} md:pb-10 max-w-[1400px] mx-auto w-full`}>
          <Suspense fallback={<div className="glass p-8 text-center text-white/70">Loading…</div>}>{page}</Suspense>
        </main>
      </div>
      {/* Mobile bottom tab bar */}
      <nav className={`${reviewing ? 'hidden' : ''} mobile-tabs md:hidden fixed bottom-0 left-0 right-0 z-50 glass glass-strong !rounded-none !border-x-0 !border-b-0 flex justify-around pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))]`} aria-label="Main">
        {NAV.map((n) => (
          <a key={n.page} href={`#/${n.page}`} aria-current={route.page === n.page || (n.page === 'coach' && route.page === 'stats') ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-semibold ${route.page === n.page || (n.page === 'coach' && route.page === 'stats') ? 'text-white bg-white/15' : 'text-white/60'}`}>
            <Icon>{n.icon}</Icon>{n.label}
          </a>
        ))}
      </nav>
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </ToastProvider>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [settings, setSettings] = useSettings();
  const [snd, setSnd] = useState(SoundManager.settings);
  useEffect(() => SoundManager.onChange(() => setSnd({ ...SoundManager.settings })), []);
  const games = useGames();
  const [puzzleStart, setPuzzleStart] = useState(getProgress().rating);
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="space-y-5 text-sm">
        <section>
          <h3 className="font-semibold mb-2">Sound</h3>
          <label className="flex items-center justify-between py-1.5">
            <span>Sound effects</span>
            <input type="checkbox" className="w-5 h-5 accent-[#5b9cff]" checked={snd.enabled} onChange={(e) => SoundManager.update({ enabled: e.target.checked })} />
          </label>
          <label className="flex items-center gap-3 py-1.5">
            <span className="w-16">Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={snd.volume} onChange={(e) => SoundManager.update({ volume: +e.target.value })} onPointerUp={() => SoundManager.play('move')} className="flex-1 accent-[#5b9cff]" aria-label="Volume" />
            <span className="w-10 text-right tabular-nums">{Math.round(snd.volume * 100)}%</span>
          </label>
          <div className="flex items-center justify-between py-1.5">
            <span>Sound pack</span>
            <Segmented<SoundPack> value={snd.pack} onChange={(v) => { SoundManager.update({ pack: v }); setTimeout(() => SoundManager.play('capture'), 30); }} options={[{ value: 'wood', label: 'Wood' }, { value: 'soft', label: 'Soft' }, { value: 'retro', label: 'Retro' }]} />
          </div>
          <label className="flex items-center justify-between py-1.5">
            <span>Haptics on mobile</span>
            <input type="checkbox" className="w-5 h-5 accent-[#5b9cff]" checked={snd.haptics} onChange={(e) => SoundManager.update({ haptics: e.target.checked })} />
          </label>
          <div className="flex flex-wrap gap-2 pt-2">
            {(['move', 'capture', 'castle', 'check', 'promotion', 'correct', 'wrong', 'win', 'streak'] as const).map((s) => (
              <Button key={s} className="!py-1 !px-3 !text-xs" onClick={() => SoundManager.play(s)}>{s}</Button>
            ))}
          </div>
        </section>
        <section>
          <h3 className="font-semibold mb-2">Board</h3>
          <div className="flex items-center justify-between py-1.5">
            <span>Theme</span>
            <Segmented<BoardTheme> value={settings.boardTheme} onChange={(v) => setSettings({ ...settings, boardTheme: v })} options={(Object.keys(BOARD_THEMES) as BoardTheme[]).map((k) => ({ value: k, label: BOARD_THEMES[k].label }))} />
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span>Pieces</span>
            <Segmented<PieceSet> value={settings.pieceSet} onChange={(v) => setSettings({ ...settings, pieceSet: v })} options={(Object.keys(PIECE_SETS) as PieceSet[]).map((k) => ({ value: k, label: PIECE_SETS[k] }))} />
          </div>
          <label className="flex items-center justify-between py-1.5">
            <span>Coordinates</span>
            <input type="checkbox" className="w-5 h-5 accent-[#5b9cff]" checked={settings.showCoords} onChange={(e) => setSettings({ ...settings, showCoords: e.target.checked })} />
          </label>
        </section>
        <section>
          <h3 className="font-semibold mb-2">Goals</h3>
          <label className="flex items-center justify-between py-1.5 gap-3">
            <span>Puzzle rating</span>
            <input type="number" min={400} max={3000} value={puzzleStart} onChange={(e) => setPuzzleStart(+e.target.value)} onBlur={() => { const p = getProgress(); setProgress({ ...p, rating: puzzleStart, history: [...p.history, { t: Date.now(), r: puzzleStart }] }); }} className="w-24 bg-white/10 border border-white/20 rounded-xl px-3 py-1.5 text-right" />
          </label>
          <label className="flex items-center justify-between py-1.5 gap-3">
            <span>Blitz goal</span>
            <input type="number" min={600} max={3000} value={settings.goal} onChange={(e) => setSettings({ ...settings, goal: +e.target.value || 1500 })} className="w-24 bg-white/10 border border-white/20 rounded-xl px-3 py-1.5 text-right" />
          </label>
        </section>
        <section>
          <h3 className="font-semibold mb-2">Chess.com</h3>
          {games.username ? (
            <div className="flex items-center justify-between">
              <span>Connected as <b>{games.username}</b></span>
              <Button variant="danger" className="!py-1" onClick={() => { disconnect(); onClose(); }}>Disconnect</Button>
            </div>
          ) : (
            <p className="text-white/70">Not connected – showing demo games. Connect from the Review tab.</p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
