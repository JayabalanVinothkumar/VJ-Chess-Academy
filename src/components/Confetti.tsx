import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/settings';

/** Canvas confetti burst; re-fires whenever `fire` changes to a truthy value. */
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!fire || prefersReducedMotion() || !ref.current) return;
    const cv = ref.current, ctx = cv.getContext('2d')!;
    cv.width = innerWidth; cv.height = innerHeight;
    const colors = ['#6aa8ff', '#b07bff', '#3fbf5f', '#f2c14e', '#ff7aa8', '#ffffff'];
    const parts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
      r: Math.random() * 6 + 3, c: colors[(Math.random() * colors.length) | 0], a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
    }));
    let raf = 0, t = 0;
    const tick = () => {
      t++;
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach((p) => {
        p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.a += p.va; p.vx *= 0.99;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 120);
        ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      });
      if (t < 120) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, cv.width, cv.height);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fire]);
  return <canvas ref={ref} className="fixed inset-0 pointer-events-none z-[150]" aria-hidden />;
}
