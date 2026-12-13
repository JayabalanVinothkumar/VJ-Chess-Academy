// EvalBar, MoveList and EvalGraph used by Review, Academy and Sparring.
import { useEffect, useRef } from 'react';
import { CLS_META, fmtEval, winPct, clampCp, type Cls } from '../lib/games';

export function EvalBar({ cp, orientation = 'w', className = '' }: { cp: number; orientation?: 'w' | 'b'; className?: string }) {
  const white = winPct(cp);
  const top = orientation === 'w' ? 100 - white : white;
  return (
    <div className={`relative w-4 sm:w-6 rounded-md overflow-hidden border border-white/20 ${className}`} style={{ background: orientation === 'w' ? '#2b2b2b' : '#f4f4f4' }} role="meter" aria-label={`Evaluation ${fmtEval(cp)}`} aria-valuenow={cp}>
      <div className="absolute left-0 right-0 bottom-0 transition-all duration-500" style={{ height: `${100 - top}%`, background: orientation === 'w' ? '#f4f4f4' : '#2b2b2b' }} />
      <span className={`absolute left-0 right-0 text-center text-[9px] sm:text-[10px] font-bold ${cp >= 0 === (orientation === 'w') ? 'bottom-1 text-black' : 'top-1 text-white'}`}>{fmtEval(Math.abs(cp)).replace('+', '')}</span>
    </div>
  );
}

export interface ListMove { san: string; cls?: Cls }
export function MoveList({ moves, current, onSelect, className = '' }: { moves: ListMove[]; current: number; onSelect: (ply: number) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll only the list itself, never the page.
    const b = box.current, el = b?.querySelector<HTMLElement>('[data-cur="1"]');
    if (b && el) {
      const top = el.offsetTop;
      if (top < b.scrollTop || top + el.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = top - b.clientHeight / 2;
    }
  }, [current]);
  const rows = [];
  for (let i = 0; i < moves.length; i += 2) rows.push(i);
  const cell = (i: number) => {
    const m = moves[i];
    if (!m) return <span />;
    const meta = m.cls ? CLS_META[m.cls] : null;
    const cur = current === i + 1;
    return (
      <button data-cur={cur ? '1' : '0'} onClick={() => onSelect(i + 1)} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-left text-sm font-medium ${cur ? 'bg-white/25' : 'hover:bg-white/10'}`} aria-label={`${m.san}${meta ? ' – ' + meta.label : ''}`}>
        {meta && <span className="inline-grid place-items-center w-4 h-4 rounded-full text-[9px] font-black text-white shrink-0" style={{ background: meta.color }} title={meta.label}>{meta.icon.length > 2 ? '' : meta.icon}</span>}
        <span>{m.san}</span>
      </button>
    );
  };
  return (
    <div ref={box} className={`overflow-auto relative ${className}`}>
      <div className="grid grid-cols-[2.2rem_1fr_1fr] gap-y-0.5 text-white/90">
        {rows.map((i) => (
          <div key={i} className="contents">
            <span className="text-white/50 text-sm py-1 pl-1">{i / 2 + 1}.</span>
            {cell(i)}
            {cell(i + 1)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvalGraph({ evals, current, onSelect, marks = [], height = 90, className = '' }: { evals: number[]; current: number; onSelect?: (ply: number) => void; marks?: { ply: number; color: string }[]; height?: number; className?: string }) {
  const n = Math.max(1, evals.length - 1);
  const pts = evals.map((e, i) => [(i / n) * 100, 50 - (clampCp(e) / 1000) * 46]);
  const area = `M0,50 ${pts.map(([x, y]) => `L${x},${y}`).join(' ')} L100,50 Z`;
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onSelect?.(Math.round(((e.clientX - r.left) / r.width) * n));
  };
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`w-full cursor-pointer rounded-xl ${className}`} style={{ height }} onClick={click} role="img" aria-label="Evaluation graph – click to jump">
      <rect width="100" height="100" fill="#2a2a2e" />
      <clipPath id="above"><rect x="0" y="0" width="100" height="50" /></clipPath>
      <path d={area} fill="#f2f2f2" />
      <line x1="0" x2="100" y1="50" y2="50" stroke="rgba(120,120,120,.6)" strokeWidth="0.4" />
      {marks.map((m) => (
        <circle key={m.ply} cx={(m.ply / n) * 100} cy={pts[m.ply]?.[1] ?? 50} r="1.6" fill={m.color} vectorEffect="non-scaling-stroke" />
      ))}
      <line x1={(current / n) * 100} x2={(current / n) * 100} y1="0" y2="100" stroke="#6aa8ff" strokeWidth="0.8" />
    </svg>
  );
}

export function Sparkline({ evals, me, className = '' }: { evals: number[]; me: 'w' | 'b'; className?: string }) {
  if (!evals.length) return <span className={`text-white/40 text-xs ${className}`}>–</span>;
  const n = Math.max(1, evals.length - 1);
  const d = evals.map((e, i) => `${i ? 'L' : 'M'}${(i / n) * 60},${12 - ((me === 'w' ? 1 : -1) * clampCp(e) / 1000) * 11}`).join(' ');
  return (
    <svg viewBox="0 0 60 24" className={`w-16 h-6 ${className}`} aria-hidden>
      <line x1="0" x2="60" y1="12" y2="12" stroke="rgba(255,255,255,.2)" strokeWidth=".6" />
      <path d={d} fill="none" stroke="#8fc0ff" strokeWidth="1.3" />
    </svg>
  );
}
