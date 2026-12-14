// Liquid-glass UI primitives: cards, buttons, segmented control, bottom sheet,
// toasts, progress ring, count-up, scroll reveal and hover tilt.
import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '../lib/settings';

export function Card({ children, className = '', tilt = false, reveal = true, as: As = 'div', ...rest }: { children: ReactNode; className?: string; tilt?: boolean; reveal?: boolean; as?: any; [k: string]: any }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(!reveal);
  useEffect(() => {
    if (!reveal || !ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [reveal]);
  const onMove = (e: React.MouseEvent) => {
    if (!tilt || prefersReducedMotion() || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -6, ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
    ref.current.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  };
  const onLeave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <As ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} className={`glass relative ${seen ? 'reveal-in' : 'reveal-out'} ${tilt ? 'transition-transform duration-200' : ''} ${className}`} {...rest}>
      {children}
    </As>
  );
}

export function Button({ children, variant = 'glass', className = '', ...rest }: { children: ReactNode; variant?: 'glass' | 'primary' | 'ghost' | 'danger'; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const v = {
    glass: 'bg-white/10 hover:bg-white/20 border border-white/20',
    primary: 'bg-gradient-to-b from-[#5b9cff] to-[#3b6fe0] hover:brightness-110 border border-white/30 shadow-[0_8px_24px_-8px_rgba(70,130,255,.7)]',
    ghost: 'hover:bg-white/10',
    danger: 'bg-[#ff4d5e]/80 hover:bg-[#ff4d5e] border border-white/20',
  }[variant];
  return <button className={`px-4 py-2 rounded-full text-sm font-semibold text-white transition active:scale-[.97] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/70 ${v} ${className}`} {...rest}>{children}</button>;
}

export function Segmented<T extends string>({ options, value, onChange, className = '' }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLButtonElement>(`[data-v="${CSS.escape(value)}"]`);
    if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, options.length]);
  return (
    <div ref={wrap} role="tablist" className={`relative inline-flex p-1 rounded-full bg-white/10 border border-white/15 ${className}`}>
      <div className="absolute top-1 bottom-1 rounded-full bg-white/25 border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,.5)] transition-all duration-300 ease-[cubic-bezier(.3,1.3,.5,1)]" style={{ left: pill.left, width: pill.width }} />
      {options.map((o) => (
        <button key={o.value} data-v={o.value} role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)} className={`relative z-10 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-full whitespace-nowrap transition-colors ${o.value === value ? 'text-white' : 'text-white/70 hover:text-white'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  // Portal to <body> so sheets always sit above the tab bar and sidebar.
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade" onClick={onClose} />
      <div className="glass glass-strong relative w-full sm:max-w-lg max-h-[88dvh] overflow-auto rounded-b-none sm:rounded-[28px] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] animate-sheet">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/30 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

// ---------- toasts ----------
type Toast = { id: number; text: string; kind: 'info' | 'error' | 'success'; action?: { label: string; run: () => void } };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x, { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 6000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed z-[200] top-4 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[min(92vw,420px)]" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="glass px-4 py-3 flex items-center gap-3 animate-sheet text-sm">
            <span aria-hidden>{t.kind === 'error' ? '⚠️' : t.kind === 'success' ? '✅' : 'ℹ️'}</span>
            <span className="flex-1">{t.text}</span>
            {t.action && <Button className="!py-1 !px-3" onClick={() => { t.action!.run(); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>{t.action.label}</Button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Ring({ value, size = 120, stroke = 10, color = 'url(#ringGrad)', children, shimmer = false, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; shimmer?: boolean; label?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6aa8ff" /><stop offset="1" stopColor="#b07bff" /></linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: prefersReducedMotion() ? 'none' : 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      {shimmer && <div className="absolute inset-0 rounded-full ring-shimmer pointer-events-none" />}
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function CountUp({ value, duration = 900, decimals = 0, className = '' }: { value: number; duration?: number; decimals?: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (prefersReducedMotion() || isNaN(value)) { setShown(value); return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className={`tabular-nums ${className}`}>{isNaN(shown) ? '–' : shown.toFixed(decimals)}</span>;
}

/** Rating change that rolls up/down. */
export function RollingNumber({ value }: { value: number }) {
  const prev = useRef(value);
  const dir = value > prev.current ? 'up' : value < prev.current ? 'down' : '';
  useEffect(() => { prev.current = value; }, [value]);
  return (
    <span className="inline-flex overflow-hidden h-[1.15em] align-bottom">
      <span key={value} className={`tabular-nums ${dir === 'up' ? 'roll-up text-best' : dir === 'down' ? 'roll-down text-blunder' : ''}`}>{value}</span>
    </span>
  );
}

export function BlurWords({ text, className = '' }: { text: string; className?: string }) {
  return (
    <h1 className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden className="inline-block blur-word" style={{ animationDelay: `${i * 90}ms` }}>{w}&nbsp;</span>
      ))}
    </h1>
  );
}

export function Pill({ children, color, className = '' }: { children: ReactNode; color?: string; className?: string }) {
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-white/20 ${className}`} style={{ background: color ? color + '33' : 'rgba(255,255,255,.1)', color: color ?? undefined }}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-white/60 text-sm py-6 text-center">{children}</div>;
}
