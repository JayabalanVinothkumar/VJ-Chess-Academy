import type React from 'react';
// Move-quality icons: standard chess annotation symbols (!!, !, ?!, ?, ??) and simple
// drawn glyphs for the rest, so they render crisply at any size (no emoji).
import { CLS_META, type Cls } from '../lib/games';

const GLYPH: Partial<Record<Cls, React.ReactElement>> = {
  best: <path d="M12 4.2l2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z" fill="#fff" />,
  excellent: <path d="M7 11h2.6v7.5H7zm4-.4l2.4-4.8c.9-.2 1.7.5 1.6 1.4l-.5 3h3.3c.9 0 1.6.9 1.4 1.8l-1.2 5c-.2.7-.8 1.2-1.5 1.2H11z" fill="#fff" />,
  good: <path d="M6.5 12.5l3.6 3.6 7.4-7.6" stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  book: <path d="M5.5 6.5c2.4-.6 4.6-.2 6.5 1.2 1.9-1.4 4.1-1.8 6.5-1.2v11c-2.4-.6-4.6-.2-6.5 1.2-1.9-1.4-4.1-1.8-6.5-1.2zM12 7.7v11" stroke="#fff" strokeWidth={1.7} fill="none" strokeLinejoin="round" />,
  miss: <path d="M8 8l8 8M16 8l-8 8" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" />,
};
const TEXT: Partial<Record<Cls, string>> = { brilliant: '!!', great: '!', inaccuracy: '?!', mistake: '?', blunder: '??' };

/** Standard symbol appended to a move in notation, e.g. "Nb5?" or "Qxf7!!". */
export const annotation = (cls?: Cls) => (cls ? TEXT[cls] ?? '' : '');

/** Board icons: move classes plus puzzle feedback (✓ correct, ✗ incorrect). */
export type IconKind = Cls | 'correct' | 'incorrect';
const EXTRA = {
  correct: { label: 'Correct', color: '#5fae3a', glyph: <path d="M6.5 12.5l3.6 3.6 7.4-7.6" stroke="#fff" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" /> },
  incorrect: { label: 'Incorrect', color: '#e2412f', glyph: <path d="M8 8l8 8M16 8l-8 8" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" /> },
};

export function ClsIcon({ cls, size = 20, className = '' }: { cls: IconKind; size?: number; className?: string }) {
  if (cls === 'correct' || cls === 'incorrect') {
    const e = EXTRA[cls];
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} role="img" aria-label={e.label}>
        <circle cx="12" cy="12" r="11" fill={e.color} stroke="#fff" strokeWidth={size >= 26 ? 1.6 : 0} />{e.glyph}
      </svg>
    );
  }
  const m = CLS_META[cls];
  const t = TEXT[cls];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} role="img" aria-label={m.label}>
      <circle cx="12" cy="12" r="11" fill={m.color} stroke="#fff" strokeWidth={size >= 26 ? 1.6 : 0} />
      {t ? <text x="12" y="16.6" textAnchor="middle" fontSize={t.length > 1 ? 11.5 : 14} fontWeight={900} fill="#fff" fontFamily="-apple-system, 'Segoe UI', Roboto, Arial, sans-serif" letterSpacing={-0.6}>{t}</text> : GLYPH[cls]}
    </svg>
  );
}
