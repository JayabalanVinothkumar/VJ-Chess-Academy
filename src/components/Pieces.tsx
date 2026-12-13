// Original "neo-style" SVG piece set: rounded, chunky silhouettes with a soft gradient.
// Drawn from scratch for this app (no third-party piece assets).
import { memo } from 'react';

type P = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

const BASE = 'M10 38.5c0-2.2 1.8-3.5 4-3.5h17c2.2 0 4 1.3 4 3.5V40H10z';
const PATHS: Record<P, string[]> = {
  p: [BASE, 'M22.5 11a5.5 5.5 0 0 1 3.3 9.9c2.6 1.5 4.2 3.8 4.2 6.6 0 2.8-1.2 4.6-3 6H18c-1.8-1.4-3-3.2-3-6 0-2.8 1.6-5.1 4.2-6.6A5.5 5.5 0 0 1 22.5 11z'],
  r: [BASE, 'M13 9h4v3h3.5V9h4v3H28V9h4v7l-3 2.5v12.5l2.5 3H13.5l2.5-3V18.5L13 16z'],
  b: [BASE, 'M22.5 6.5a2.6 2.6 0 0 1 1.6 4.6c4.4 2.6 7.4 7 7.4 11.6 0 4.6-2.4 7.6-5 9.3l.6 3H17.9l.6-3c-2.6-1.7-5-4.7-5-9.3 0-4.6 3-9 7.4-11.6a2.6 2.6 0 0 1 1.6-4.6z', 'M25.6 14.4l-5.2 6.2'],
  n: [BASE, 'M24 8.5c7 .6 11.5 6.4 11.5 14.6 0 4.3-1 8.3-3 11.9H16.2c-.2-3.6 1.4-6.2 4.6-8.3l2.4-1.6c-2.6.2-4.8 1-6.6 2.6l-2.4 1.9c-1.5.6-3-.4-3.2-2l-.3-2.6c-.1-1 .3-1.9 1-2.5L19 14.6l.6-3.6 2.4 1.6z', 'M18.2 17.4a1.3 1.3 0 1 0 0 .1'],
  q: [BASE, 'M9 14.5a2.2 2.2 0 1 1 2.6 2.1l3.6 9.4 2.4-11.2a2.2 2.2 0 1 1 2.4-.4l2.5 10.4 2.5-10.4a2.2 2.2 0 1 1 2.4.4l2.4 11.2 3.6-9.4a2.2 2.2 0 1 1 2.6-2.1L32 35H13L9 14.5z'],
  k: [BASE, 'M21.2 5h2.6v3h3v2.6h-3v3.2c5.6.7 9.7 4.4 9.7 9.2 0 4.6-2.6 8.6-4.6 12H16.1c-2-3.4-4.6-7.4-4.6-12 0-4.8 4.1-8.5 9.7-9.2v-3.2h-3V8h3z'],
};

export const Piece = memo(function Piece({ type, color, className }: { type: P; color: 'w' | 'b'; className?: string }) {
  const id = `g-${color}`;
  const stroke = color === 'w' ? '#3d3a36' : '#121110';
  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {color === 'w' ? (
            <>
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#d8d4cd" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#5b5752" />
              <stop offset="1" stopColor="#2a2826" />
            </>
          )}
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round">
        {PATHS[type].map((d, i) => (
          <path key={i} d={d} fill={i > 0 && (type === 'b' || type === 'n') && d.length < 40 ? 'none' : undefined} />
        ))}
      </g>
      {/* soft top highlight for the 3D "neo" feel */}
      <path d={PATHS[type][1]} fill="none" stroke={color === 'w' ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.18)'} strokeWidth={0.8} transform="translate(0 .8) scale(1 .985)" />
    </svg>
  );
});

export type { P as PieceType };
