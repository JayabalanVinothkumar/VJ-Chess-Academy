// Chess board: click-to-move and drag-and-drop, legal-move dots, capture rings,
// last-move highlight, right-click arrows/circles, promotion picker and animated moves.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { Chess, type Square } from 'chess.js';
import { Piece, type PieceType } from './Pieces';
import { ClsIcon, type IconKind } from './ClsIcon';
import type { Cls } from '../lib/games';
import { BOARD_THEMES, useSettings, prefersReducedMotion } from '../lib/settings';

export interface Arrow { from: string; to: string; color?: string }
export interface BoardProps {
  fen: string;
  orientation?: 'w' | 'b';
  /** Which side the user may move: a colour, 'both', or 'none'. */
  movable?: 'w' | 'b' | 'both' | 'none';
  onMove?: (from: string, to: string, promotion?: string) => boolean | void;
  lastMove?: [string, string] | null;
  arrows?: Arrow[];
  highlights?: Record<string, string>;
  shake?: number;
  className?: string;
  /** Move-quality badge drawn on the corner of a square (Game Review). */
  badge?: { square: string; cls: IconKind } | null;
  /** Extra badges, e.g. a ★ on the best move's target square. */
  badges?: { square: string; cls: IconKind }[];
}

const FILES = 'abcdefgh';
const ARROW_COLORS: Record<string, string> = { green: 'rgba(21,120,27,.8)', red: 'rgba(200,40,40,.8)', blue: 'rgba(40,110,220,.8)', yellow: 'rgba(230,170,0,.85)', orange: 'rgba(255,130,40,.85)' };

interface PieceInst { id: string; sq: string; type: PieceType; color: 'w' | 'b' }

/** Match pieces between positions so moved pieces keep their key and can animate. */
function diffPieces(prev: PieceInst[], fen: string): PieceInst[] {
  const board = new Chess(fen).board();
  const next: { sq: string; type: PieceType; color: 'w' | 'b' }[] = [];
  board.forEach((row) => row.forEach((p) => p && next.push({ sq: p.square, type: p.type as PieceType, color: p.color })));
  const used = new Set<string>();
  const out: PieceInst[] = [];
  const pending: typeof next = [];
  for (const n of next) {
    const same = prev.find((p) => !used.has(p.id) && p.sq === n.sq && p.type === n.type && p.color === n.color);
    if (same) { used.add(same.id); out.push(same); } else pending.push(n);
  }
  let k = 0;
  for (const n of pending) {
    const dist = (a: string, b: string) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(+a[1] - +b[1]);
    const cand = prev
      .filter((p) => !used.has(p.id) && p.color === n.color && (p.type === n.type || (p.type === 'p' && (n.sq[1] === '8' || n.sq[1] === '1'))))
      .sort((a, b) => dist(a.sq, n.sq) - dist(b.sq, n.sq))[0];
    if (cand) { used.add(cand.id); out.push({ ...cand, sq: n.sq, type: n.type }); }
    else out.push({ id: `${n.color}${n.type}${n.sq}-${Date.now()}-${k++}`, ...n });
  }
  return out;
}

export function Board({ fen, orientation = 'w', movable = 'both', onMove, lastMove, arrows = [], highlights = {}, shake = 0, className = '', badge = null, badges = [] }: BoardProps) {
  const [settings] = useSettings();
  const theme = BOARD_THEMES[settings.boardTheme];
  const ref = useRef<HTMLDivElement>(null);
  const [pieces, setPieces] = useState<PieceInst[]>(() => diffPieces([], fen));
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; from: string; x: number; y: number } | null>(null);
  const [userArrows, setUserArrows] = useState<Arrow[]>([]);
  const [circles, setCircles] = useState<string[]>([]);
  const [rightStart, setRightStart] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [shaking, setShaking] = useState(false);

  const chess = useMemo(() => { try { return new Chess(fen); } catch { return new Chess(); } }, [fen]);
  useEffect(() => { setPieces((p) => diffPieces(p, fen)); setSelected(null); setUserArrows([]); setCircles([]); }, [fen]);
  useEffect(() => { if (shake) { setShaking(true); const t = setTimeout(() => setShaking(false), 450); return () => clearTimeout(t); } }, [shake]);

  const canMove = (color: 'w' | 'b') => movable === 'both' ? color === chess.turn() : movable === color && chess.turn() === color;
  const legal = useMemo(() => (selected ? chess.moves({ square: selected as Square, verbose: true }) : []), [selected, chess]);
  const legalTo = new Set(legal.map((m) => m.to));

  const sqToXY = (sq: string) => {
    const f = FILES.indexOf(sq[0]), r = +sq[1] - 1;
    return orientation === 'w' ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
  };
  const pointToSq = (clientX: number, clientY: number) => {
    const rect = ref.current!.getBoundingClientRect();
    const x = Math.floor(((clientX - rect.left) / rect.width) * 8), y = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    return orientation === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1);
  };

  const tryMove = (from: string, to: string) => {
    if (from === to) return;
    const mv = chess.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!mv.length) return false;
    if (mv.some((m) => m.promotion)) { setPromo({ from, to }); return true; }
    onMove?.(from, to);
    setSelected(null);
    return true;
  };

  const onPointerDown = (e: RPE) => {
    if (e.button === 2) { setRightStart(pointToSq(e.clientX, e.clientY)); return; }
    if (e.button !== 0) return;
    setUserArrows([]); setCircles([]);
    const sq = pointToSq(e.clientX, e.clientY);
    if (!sq) return;
    const p = chess.get(sq as Square);
    if (selected && legalTo.has(sq as Square)) { tryMove(selected, sq); return; }
    if (p && canMove(p.color) && movable !== 'none') {
      setSelected(sq);
      const inst = pieces.find((x) => x.sq === sq);
      if (inst) { setDrag({ id: inst.id, from: sq, x: e.clientX, y: e.clientY }); ref.current?.setPointerCapture?.(e.pointerId); }
    } else setSelected(null);
  };
  const onPointerMove = (e: RPE) => { if (drag) setDrag({ ...drag, x: e.clientX, y: e.clientY }); };
  const onPointerUp = (e: RPE) => {
    if (e.button === 2 && rightStart) {
      const end = pointToSq(e.clientX, e.clientY);
      if (end && end !== rightStart) {
        const key = rightStart + end;
        setUserArrows((a) => (a.some((x) => x.from + x.to === key) ? a.filter((x) => x.from + x.to !== key) : [...a, { from: rightStart, to: end, color: e.shiftKey ? 'red' : e.altKey ? 'blue' : 'orange' }]));
      } else if (end) setCircles((c) => (c.includes(end) ? c.filter((x) => x !== end) : [...c, end]));
      setRightStart(null);
      return;
    }
    if (!drag) return;
    const to = pointToSq(e.clientX, e.clientY);
    const from = drag.from;
    setDrag(null);
    if (to && to !== from) { if (tryMove(from, to) === false) setSelected(null); }
  };

  const checkSq = useMemo(() => {
    if (!chess.inCheck()) return null;
    for (const row of chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === chess.turn()) return p.square;
    return null;
  }, [chess]);

  // Wood squares sample the grain texture at a different offset each, so no two look alike.
  const base = import.meta.env.BASE_URL;
  const squareBg = (light: boolean, i: number) =>
    theme.texture
      ? `${light ? theme.light : theme.dark} url(${base}${light ? 'wood-light' : 'wood-dark'}.jpg) ${(i * 53) % 400}px ${(i * 97) % 400}px / 420px 420px`
      : light ? theme.light : theme.dark;
  const coordColor = (light: boolean) => (light ? theme.coordLight ?? theme.dark : theme.coordDark ?? theme.light);
  const rect = ref.current?.getBoundingClientRect();
  const allArrows = [...arrows, ...userArrows];
  const anim = prefersReducedMotion() ? 'none' : 'transform 200ms cubic-bezier(.2,.8,.2,1)';

  return (
    <div className={`board-fit relative select-none touch-none ${shaking ? 'animate-shake' : ''} ${className}`} style={{ aspectRatio: '1', width: '100%', ...(theme.texture ? { padding: '1.6%', borderRadius: 14, background: `#3a2a1e url(${import.meta.env.BASE_URL}wood-frame.jpg) center/600px`, boxShadow: '0 18px 50px -12px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.12)' } : {}) }}>
      <div
        ref={ref}
        className={`absolute rounded-[6px] overflow-hidden ${theme.texture ? 'inset-[1.6%] shadow-[inset_0_0_0_1px_rgba(0,0,0,.35)]' : 'inset-0 rounded-[10px] shadow-[0_18px_50px_-12px_rgba(0,0,0,.6)]'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        role="grid"
        aria-label="Chess board"
      >
        {/* squares */}
        {Array.from({ length: 64 }, (_, i) => {
          const x = i % 8, y = Math.floor(i / 8);
          const sq = orientation === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1);
          const light = (x + y) % 2 === 0;
          const isLast = lastMove && (lastMove[0] === sq || lastMove[1] === sq);
          const hl = highlights[sq];
          return (
            <div key={sq} className="absolute" style={{ left: `${x * 12.5}%`, top: `${y * 12.5}%`, width: 'calc(12.5% + 0.6px)', height: 'calc(12.5% + 0.6px)', background: squareBg(light, i) }}>
              {isLast && <div className="absolute inset-0" style={{ background: 'rgba(255,255,51,.45)' }} />}
              {selected === sq && <div className="absolute inset-0" style={{ background: 'rgba(255,255,51,.5)' }} />}
              {hl && <div className="absolute inset-0" style={{ background: hl }} />}
              {checkSq === sq && <div className="absolute inset-0" style={{ background: 'radial-gradient(circle, rgba(255,40,40,.95) 0%, rgba(255,40,40,.5) 45%, transparent 75%)' }} />}
              {circles.includes(sq) && <div className="absolute inset-[6%] rounded-full border-[3px]" style={{ borderColor: 'rgba(255,130,40,.9)' }} />}
              {settings.showCoords && x === 0 && <span className="absolute left-[4%] top-[2%] text-[10px] sm:text-xs font-semibold" style={{ color: coordColor(light) }}>{sq[1]}</span>}
              {settings.showCoords && y === 7 && <span className="absolute right-[5%] bottom-[1%] text-[10px] sm:text-xs font-semibold" style={{ color: coordColor(light) }}>{sq[0]}</span>}
              {selected && legalTo.has(sq as Square) && (chess.get(sq as Square) ? (
                <div className="absolute inset-0 rounded-full" style={{ boxShadow: 'inset 0 0 0 5px rgba(0,0,0,.18)' }} />
              ) : (
                <div className="absolute rounded-full" style={{ left: '35%', top: '35%', width: '30%', height: '30%', background: 'rgba(0,0,0,.16)' }} />
              ))}
            </div>
          );
        })}
        {/* pieces */}
        {pieces.map((p) => {
          const { x, y } = sqToXY(p.sq);
          const dragging = drag?.id === p.id && rect;
          const style: React.CSSProperties = dragging
            ? { transform: `translate(${drag!.x - rect!.left - rect!.width / 16}px, ${drag!.y - rect!.top - rect!.height / 16}px) scale(1.08)`, zIndex: 30, transition: 'none', cursor: 'grabbing' }
            : { transform: `translate(${x * 100}%, ${y * 100}%)`, transition: anim, zIndex: 10 };
          return (
            <div key={p.id} className="absolute left-0 top-0 pointer-events-none" style={{ width: '12.5%', height: '12.5%', ...style }}>
              <Piece type={p.type} color={p.color} className="w-full h-full drop-shadow-[0_2px_1px_rgba(0,0,0,.3)]" />
            </div>
          );
        })}
        {[...(badge ? [badge] : []), ...badges].map((bd) => {
          const { x, y } = sqToXY(bd.square);
          return (
            <div key={bd.square + bd.cls} className="absolute z-[25] pointer-events-none badge-pop" style={{ left: `min(calc(${(x + 1) * 12.5}% - 5.6%), 92.4%)`, top: `max(calc(${y * 12.5}% - 1.8%), 0.2%)`, width: '7.4%', height: '7.4%' }}>
              <ClsIcon cls={bd.cls} size={64} className="w-full h-full drop-shadow-[0_2px_3px_rgba(0,0,0,.5)]" />
            </div>
          );
        })}
        {/* arrows */}
        <svg className="absolute inset-0 pointer-events-none z-20" viewBox="0 0 8 8">
          <defs>
            {Object.entries(ARROW_COLORS).map(([k, c]) => (
              <marker key={k} id={`ah-${k}`} markerWidth="3.2" markerHeight="3.2" refX="1.6" refY="1.6" orient="auto"><path d="M0,0 L3.2,1.6 L0,3.2 z" fill={c} /></marker>
            ))}
          </defs>
          {allArrows.map((a, i) => {
            const f = sqToXY(a.from), t = sqToXY(a.to);
            const x1 = f.x + 0.5, y1 = f.y + 0.5, x2 = t.x + 0.5, y2 = t.y + 0.5;
            const len = Math.hypot(x2 - x1, y2 - y1);
            const k = (len - 0.45) / len;
            const col = a.color && ARROW_COLORS[a.color] ? a.color : 'green';
            return <line key={i} x1={x1} y1={y1} x2={x1 + (x2 - x1) * k} y2={y1 + (y2 - y1) * k} stroke={ARROW_COLORS[col]} strokeWidth={0.17} strokeLinecap="round" markerEnd={`url(#ah-${col})`} />;
          })}
        </svg>
      </div>
      {promo && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/40 rounded-[10px]" onClick={() => setPromo(null)}>
          <div className="glass flex gap-2 p-3" onClick={(e) => e.stopPropagation()}>
            {(['q', 'r', 'b', 'n'] as const).map((t) => (
              <button key={t} aria-label={`Promote to ${t}`} className="w-14 h-14 rounded-2xl hover:bg-white/20" onClick={() => { onMove?.(promo.from, promo.to, t); setPromo(null); setSelected(null); }}>
                <Piece type={t} color={chess.turn()} className="w-full h-full" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
