import { useEffect, useMemo, useRef, useState } from 'react';
import { anchorPoint, createMapProjection, resolvePoint, type WorldLayout } from '@bb/world';
import { drawMap, palette, type PlayWorld } from '@bb/play';
import type { WorldPoint } from '@bb/schema';

/** What is selected on a map. Points are the start (`spawn`) or an encounter id. */
export type Selection = { kind: 'block'; block: [number, number] } | { kind: 'point'; id: string } | null;

interface Props {
  play: PlayWorld;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onMove: (id: string, to: WorldPoint) => void;
}

/** Top-down plan: the game's own 2D map, with blocks to select and people to drag. */
export function PlanView({ play, selection, onSelect, onMove }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<string | null>(null);
  const { layout, environment, world } = play;
  const proj = useMemo(() => createMapProjection(layout.bounds, { w: size.w || 1, h: size.h || 1 }, 0, 28), [layout, size]);

  const points = useMemo(
    () => [
      { id: 'spawn', label: 'Start', at: resolvePoint(layout, world.spawn.position), facing: world.spawn.facing, color: palette.player as string, radius: 0 },
      ...play.encounters.map((e) => ({ id: e.id, label: e.label, at: e.at, facing: e.facing, color: palette.musician as string, radius: e.radius })),
    ],
    [layout, world, play.encounters],
  );

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.floor(e!.contentRect.width), h: Math.floor(e!.contentRect.height) }));
    ro.observe(wrap.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!size.w || !size.h) return;
    const c = canvas.current!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMap(ctx, proj, layout, environment.surfaces, { labels: true });

    if (selection?.kind === 'block') {
      const o = layout.blocks.find((b) => b.row === selection.block[0] && b.col === selection.block[1])?.outer;
      if (o) {
        const [x0, y0] = proj.toMap(o.x, o.z);
        const [x1, y1] = proj.toMap(o.x + o.w, o.z + o.d);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 3;
        ctx.strokeRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
      }
    }
    for (const p of points) {
      const [x, y] = proj.toMap(...p.at);
      const on = selection?.kind === 'point' && selection.id === p.id;
      if (p.radius) {
        ctx.beginPath();
        ctx.arc(x, y, p.radius * proj.scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,210,63,.3)';
        ctx.fill();
      }
      // Pin with a nose that shows which way they face (0° looks down the plan).
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((-p.facing * Math.PI) / 180);
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.lineTo(6, 7);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = on ? 4 : 2;
      ctx.strokeStyle = on ? palette.accent : '#fff';
      ctx.stroke();
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.strokeText(p.label, x, y + 30);
      ctx.fillStyle = '#fff';
      ctx.fillText(p.label, x, y + 30);
    }
  }, [proj, layout, environment.surfaces, points, selection, size]);

  const local = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const pointAt = (mx: number, my: number) =>
    points.find((p) => {
      const [x, y] = proj.toMap(...p.at);
      return Math.hypot(x - mx, y - my) < 20;
    });

  return (
    <div className="plan" ref={wrap}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Plan of ${world.name}. Use the Edit panel to select blocks and people without a pointer.`}
        style={{ width: size.w, height: size.h, cursor: drag ? 'grabbing' : 'pointer' }}
        onPointerDown={(e) => {
          const [mx, my] = local(e);
          const hit = pointAt(mx, my);
          if (hit) {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(hit.id);
            return onSelect({ kind: 'point', id: hit.id });
          }
          onSelect(blockSelection(layout, ...proj.toWorld(mx, my)));
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          const { bounds: b } = layout;
          const [x, z] = proj.toWorld(...local(e));
          onMove(drag, anchorPoint(layout, clamp(x, b.x + 1, b.x + b.w - 1), clamp(z, b.z + 1, b.z + b.d - 1)));
        }}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      />
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function blockSelection(layout: WorldLayout, x: number, z: number): Selection {
  const b = layout.blocks.find(({ outer: o }) => x >= o.x && x <= o.x + o.w && z >= o.z && z <= o.z + o.d);
  return b ? { kind: 'block', block: [b.row, b.col] } : null;
}
