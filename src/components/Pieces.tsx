// Original Staunton-style SVG piece set ("carved" look: ivory and ebony with soft
// shading). Drawn from scratch for this app – no third-party piece assets.
import { memo } from 'react';
import { useSettings } from '../lib/settings';

type P = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

// Shared plinth: wide two-step base.
const BASE = [
  'M10.5 34.2h24c1.1 0 2 .9 2 2v1.6h-28v-1.6c0-1.1.9-2 2-2z',
  'M7.8 37.8h29.4c.9 0 1.6.7 1.6 1.6v1.8H6.2v-1.8c0-.9.7-1.6 1.6-1.6z',
];

/** Filled shapes (drawn bottom-up) and decorative detail strokes per piece. */
const SHAPES: Record<P, { fill: string[]; detail?: string[]; dots?: [number, number, number][] }> = {
  p: {
    fill: [
      'M17.6 21.3c-.4 5.3-3.3 9.4-5.9 12.9h21.6c-2.6-3.5-5.5-7.6-5.9-12.9z',
      'M15.6 19.1h13.8c.9 0 1.6.7 1.6 1.6 0 .9-.7 1.6-1.6 1.6H15.6c-.9 0-1.6-.7-1.6-1.6 0-.9.7-1.6 1.6-1.6z',
      ...BASE,
    ],
    dots: [[22.5, 13.2, 5.4]],
  },
  r: {
    fill: [
      'M15.2 17.6h14.6l-1.1 13.2H16.3z',
      'M12.2 8.2h4.4v3.4h3.3V8.2h5.2v3.4h3.3V8.2h4.4v7.2l-2.6 2.6H14.8l-2.6-2.6z',
      'M13.4 30.4h18.2c.8 0 1.4.6 1.4 1.4v2.4H12v-2.4c0-.8.6-1.4 1.4-1.4z',
      ...BASE,
    ],
    detail: ['M14.8 18h15.4', 'M16.2 30.6h12.6'],
  },
  b: {
    fill: [
      'M18.6 28.7c-.3 2.4-1.6 4.1-3.6 5.5h15c-2-1.4-3.3-3.1-3.6-5.5z',
      'M16.4 25.9h12.2c.9 0 1.6.7 1.6 1.6s-.7 1.6-1.6 1.6H16.4c-.9 0-1.6-.7-1.6-1.6s.7-1.6 1.6-1.6z',
      'M22.5 8.8c-4.8 3.1-7.6 7.3-7.6 11.1 0 3 1.7 5 3.7 6.2h7.8c2-1.2 3.7-3.2 3.7-6.2 0-3.8-2.8-8-7.6-11.1z',
      ...BASE,
    ],
    detail: ['M25.6 13.6l-4.6 5.2'],
    dots: [[22.5, 6.6, 2.3]],
  },
  n: {
    fill: [
      // horse head facing left, mane down the back
      'M14.6 34.2c-.4-4.4 1.1-7.6 4.2-10.3 1.4-1.2 2-2.6 1.8-4.1l-2.4 1.7c-1.3.9-2.8 1.3-4.3 1.3l-3.3-.1c-1.6 0-2.7-1.5-2.3-3l.6-2.2c.3-1.2 1.1-2.2 2.2-2.8l6.3-4.4c.8-.6 1.3-1.4 1.5-2.4l.4-2.4 2.3 2 1.3-3.6 2.4 3.8c6.9 1.8 11.3 7.9 11.3 16.1 0 4.7-1.2 8.5-3.1 12.4z',
      ...BASE,
    ],
    detail: ['M28.6 12.6c2.2 2.6 3.4 6 3.6 9.6', 'M30.8 15.4c1.4 2.2 2.1 4.8 2.2 7.6', 'M11.6 19.7l1.3-.3'],
    dots: [[16.2, 14.6, 1.05]],
  },
  q: {
    fill: [
      'M14.2 31.2h16.6l2.6 3H11.6z',
      'M9.6 14.2l4 14.6h17.8l4-14.6-6.2 7.6.4-10.8-4.8 9.8-2.3-11.6-2.3 11.6-4.8-9.8.4 10.8z',
      'M13.2 28.4h18.6c.7 0 1.3.6 1.3 1.3v1.8H11.9v-1.8c0-.7.6-1.3 1.3-1.3z',
      ...BASE,
    ],
    dots: [[9.2, 12.6, 2.1], [15.3, 9.6, 2.1], [22.5, 7.6, 2.3], [29.7, 9.6, 2.1], [35.8, 12.6, 2.1]],
    detail: ['M13.6 28.6h17.8'],
  },
  k: {
    fill: [
      'M15.2 31.2h14.6l2.6 3H12.6z',
      'M22.5 11.8c-1.9 0-2.9 1.3-2.9 3.1 0 .5.1 1 .3 1.4-1.6-1-3.6-1.5-5.6-1.2-3.4.6-5.2 3.6-4.3 6.9.8 2.9 3.6 5.2 4.6 7h15.8c1-1.8 3.8-4.1 4.6-7 .9-3.3-.9-6.3-4.3-6.9-2-.3-4 .2-5.6 1.2.2-.4.3-.9.3-1.4 0-1.8-1-3.1-2.9-3.1z',
      'M21.3 3.2h2.4v2.7h2.7v2.3h-2.7v3.6h-2.4V8.2h-2.7V5.9h2.7z',
      'M14.1 28.4h16.8c.7 0 1.3.6 1.3 1.3v1.8H12.8v-1.8c0-.7.6-1.3 1.3-1.3z',
      ...BASE,
    ],
    detail: ['M22.5 16.6v11.6', 'M14.6 28.6h15.8'],
  },
};

export const Piece = memo(function Piece({ type, color, className }: { type: P; color: 'w' | 'b'; className?: string }) {
  const [settings] = useSettings();
  if (settings.pieceSet === 'cburnett') {
    // Classic set: "cburnett" by Colin M.L. Burnett, CC BY-SA 3.0 (public/pieces/cburnett/LICENSE.txt)
    return <img src={`${import.meta.env.BASE_URL}pieces/cburnett/${color}${type.toUpperCase()}.svg`} alt="" draggable={false} className={className} />;
  }
  return <CarvedPiece type={type} color={color} className={className} />;
});

function CarvedPiece({ type, color, className }: { type: P; color: 'w' | 'b'; className?: string }) {
  const s = SHAPES[type];
  const fill = `url(#pc-${color})`;
  const stroke = color === 'w' ? '#2d241b' : '#0b0908';
  const detail = color === 'w' ? '#5a4a39' : '#8a8178';
  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden>
      <defs>
        {/* Gradients are defined in every svg so pieces render standalone. */}
        <linearGradient id="pc-w" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor="#fffdf7" />
          <stop offset=".55" stopColor="#f1e7d4" />
          <stop offset="1" stopColor="#cdbb9c" />
        </linearGradient>
        <linearGradient id="pc-b" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor="#6b645c" />
          <stop offset=".45" stopColor="#3a3531" />
          <stop offset="1" stopColor="#1a1715" />
        </linearGradient>
      </defs>
      <g fill={fill} stroke={stroke} strokeWidth={1.25} strokeLinejoin="round" strokeLinecap="round">
        {s.fill.map((d, i) => <path key={i} d={d} />)}
        {s.dots?.map(([cx, cy, r], i) => <circle key={'d' + i} cx={cx} cy={cy} r={r} />)}
      </g>
      {s.detail && (
        <g fill="none" stroke={detail} strokeWidth={1.1} strokeLinecap="round">
          {s.detail.map((d, i) => <path key={i} d={d} />)}
        </g>
      )}
      {/* specular highlight down the left edge */}
      <g fill="none" stroke={color === 'w' ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.22)'} strokeWidth={0.9} strokeLinecap="round">
        {s.fill.slice(0, 1).map((d, i) => <path key={i} d={d} transform="translate(.7 .5) scale(.97)" style={{ transformOrigin: '22.5px 22.5px' }} strokeDasharray="10 200" />)}
      </g>
    </svg>
  );
}

export type { P as PieceType };
