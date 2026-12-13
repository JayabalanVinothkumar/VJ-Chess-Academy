import { Chess, type Move, type Square } from 'chess.js';
import { SoundManager, soundForMove } from './sound';

/** Apply a UCI or SAN move to a FEN; returns null if illegal. */
export function applyMove(fen: string, mv: string | { from: string; to: string; promotion?: string }): { fen: string; move: Move } | null {
  const c = new Chess(fen);
  try {
    let m: Move;
    if (typeof mv === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) m = c.move({ from: mv.slice(0, 2) as Square, to: mv.slice(2, 4) as Square, promotion: mv[4] || undefined });
    else m = c.move(mv as any);
    return { fen: c.fen(), move: m };
  } catch {
    return null;
  }
}

export function playMoveSound(m: Move) {
  SoundManager.play(soundForMove(m as any));
}

export const uciOf = (m: Move) => m.from + m.to + (m.promotion ?? '');
export const turnOf = (fen: string) => fen.split(' ')[1] as 'w' | 'b';

/** Weighted random pick. */
export function weighted<T>(items: T[], w: (t: T) => number): T {
  const total = items.reduce((s, x) => s + w(x), 0);
  let r = Math.random() * total;
  for (const x of items) { r -= w(x); if (r <= 0) return x; }
  return items[items.length - 1];
}

/** Fallback opponent when the engine can't load: prefer captures and checks. */
export function naiveMove(fen: string): string | null {
  const c = new Chess(fen);
  const ms = c.moves({ verbose: true });
  if (!ms.length) return null;
  const val: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const scored = ms.map((m) => ({ m, s: (m.captured ? val[m.captured] * 10 : 0) + (m.san.includes('+') ? 3 : 0) + Math.random() * 4 }));
  scored.sort((a, b) => b.s - a.s);
  return uciOf(scored[0].m);
}

export function useKeyNav(onPrev: () => void, onNext: () => void, onStart?: () => void, onEnd?: () => void) {
  return (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); onPrev(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); onNext(); }
    else if (e.key === 'ArrowUp' && onStart) { e.preventDefault(); onStart(); }
    else if (e.key === 'ArrowDown' && onEnd) { e.preventDefault(); onEnd(); }
  };
}
