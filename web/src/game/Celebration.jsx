// 세트 완료 폭죽 (D6). burst 값이 바뀔 때마다 화면 위쪽에서 폭죽이 몇 번 터져요.
// 색은 화면 팔레트(라임 · 흰색 · 호박색)만 써요. "움직임 줄이기" 설정이면 그리지 않아요.
import { useEffect, useRef } from 'react';

const COLORS = ['#c6f04d', '#ededed', '#e2a83e', '#d3f76a'];
const DURATION_MS = 1800;
const GRAVITY = 0.00055; // px/ms²

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function makeBurst(x, y, delay) {
  return Array.from({ length: 56 }, (_, i) => {
    const angle = (i / 56) * Math.PI * 2 + Math.random() * 0.2;
    const speed = 0.18 + Math.random() * 0.32; // px/ms
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.08,
      size: 2 + Math.random() * 3,
      color: COLORS[i % COLORS.length],
      delay,
    };
  });
}

export default function Celebration({ burst }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!burst || reducedMotion()) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const dpr = globalThis.devicePixelRatio || 1;
    const w = globalThis.innerWidth;
    const h = globalThis.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const c = canvas.getContext('2d');
    c.scale(dpr, dpr);

    const particles = [
      ...makeBurst(w * 0.3, h * 0.3, 0),
      ...makeBurst(w * 0.7, h * 0.25, 180),
      ...makeBurst(w * 0.5, h * 0.18, 360),
    ];
    const t0 = performance.now();
    let raf = 0;
    const frame = (now) => {
      const elapsed = now - t0;
      c.clearRect(0, 0, w, h);
      for (const p of particles) {
        const t = elapsed - p.delay;
        if (t < 0) continue;
        const life = 1 - t / DURATION_MS;
        if (life <= 0) continue;
        const drag = Math.exp(-t / 900);
        const x = p.x + p.vx * 900 * (1 - drag);
        const y = p.y + p.vy * 900 * (1 - drag) + 0.5 * GRAVITY * t * t;
        c.globalAlpha = Math.min(1, life * 1.4);
        c.fillStyle = p.color;
        c.fillRect(x, y, p.size, p.size);
      }
      if (elapsed < DURATION_MS + 400) raf = requestAnimationFrame(frame);
      else c.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [burst]);

  return <canvas ref={canvasRef} className="celebration" aria-hidden="true" />;
}
