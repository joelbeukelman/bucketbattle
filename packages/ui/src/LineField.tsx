import { useEffect, useRef } from 'react';

const GAP = 9;
const STEP = 8;
const REACH = 150;

/**
 * The kit's faint full-width lines. They part around the pointer, and a press sends a ring
 * through them like a drum hit. Draws only while something moves.
 */
export function LineField({ alpha = 0.16 }: { alpha?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ptr = { x: -1e4, y: -1e4 };
    let hits: { x: number; y: number; at: number }[] = [];
    let lift = new Float32Array(0);
    let [w, h, cols, rows, raf] = [0, 0, 0, 0, 0];

    const draw = (now: number) => {
      raf = 0;
      let moving = false;
      hits = hits.filter((k) => now - k.at < 1400);
      ctx.clearRect(0, 0, w, h);
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        const y = GAP / 2 + r * GAP;
        for (let c = 0; c < cols; c++) {
          const x = c * STEP;
          let want = 0;
          const dx = x - ptr.x;
          const dy = y - ptr.y;
          const near = 1 - (dx * dx + dy * dy) / (REACH * REACH);
          if (near > 0) want += (dy < 0 ? -1 : 1) * near * near * 16;
          for (const k of hits) {
            const age = (now - k.at) / 1400;
            const off = Math.abs(Math.hypot(x - k.x, y - k.y) - age * 900);
            if (off < 60) want -= (1 - off / 60) * 14 * (1 - age);
          }
          const i = r * cols + c;
          const v = lift[i]! + (want - lift[i]!) * 0.2;
          if (Math.abs(v - lift[i]!) > 0.02) moving = true;
          lift[i] = v;
          if (c) ctx.lineTo(x, y + v);
          else ctx.moveTo(x, y + v);
        }
      }
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      if (moving || hits.length) wake();
    };
    const wake = () => void (raf ||= requestAnimationFrame(draw));
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      [w, h] = [canvas.clientWidth, canvas.clientHeight];
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / STEP) + 1;
      rows = Math.ceil(h / GAP);
      lift = new Float32Array(cols * rows);
      wake();
    };
    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const move = (e: PointerEvent) => (Object.assign(ptr, at(e)), wake());
    const down = (e: PointerEvent) => (hits.push({ ...at(e), at: performance.now() }), wake());
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', wake);
    if (!still) {
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerdown', down);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scheme.removeEventListener('change', wake);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
    };
  }, [alpha]);
  return <canvas ref={ref} className="lines" aria-hidden="true" />;
}
