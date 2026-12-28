import { useEffect, useMemo, useRef } from 'react';
import { createMapProjection } from '@bb/world';
import { winsNeeded } from '@bb/battle';
import { usePlay } from '../play-world';
import { palette } from '../palette';
import { CITY_YAW } from '../scene/views';
import { canPerform, cornerId } from '../busk';
import { drawCoin, drawDoor, drawMap, markOf, spread } from './draw-map';
import { upTo } from '../scene/aim';
import { live, useGame } from '../store';

/** How near a tap has to be to a marker to mean it, in pixels. */
const MARKER = 24;

/**
 * One 2D map renderer for both the minimap and the full map (ARCHITECTURE §4.4). Drawn from
 * WorldLayout, not a second 3D render. Rotated to the city view's yaw so map-up = screen-up there,
 * which turns the grid into the same diamond the player sees in 3D.
 */
export function MapView({ size, full = false }: { size: number; full?: boolean }) {
  const { encounters, places, layout, environment: { surfaces } } = usePlay();
  const canvas = useRef<HTMLCanvasElement>(null);
  const discovered = useGame((s) => s.discovered);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const proj = useMemo(() => createMapProjection(layout.bounds, { w: size, h: size }, CITY_YAW, full ? 24 : 6), [layout, size, full]);

  /** Where each door's marker is: on the big map, clear of its neighbours. */
  const doors = useMemo(() => {
    const at = places.map((p) => proj.toMap(...markOf(p)) as [number, number]);
    return full ? spread(at, encounters.map((e) => proj.toMap(...e.at) as [number, number]), 24) : at;
  }, [places, encounters, proj, full]);

  // Static layer: redrawn only when the discovered set changes.
  const staticLayer = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = size * dpr;
    c.height = size * dpr;
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    drawMap(ctx, proj, layout, surfaces, { discovered, labels: full, named: places.map(markOf) });
    return c;
  }, [proj, layout, places, surfaces, discovered, size, dpr, full]);

  // For the browser checks, like `__bbScreen`: where a spot of the city, or the marker of a place, is on the big map, in page pixels.
  useEffect(() => {
    if (!full) return;
    const dev = window as unknown as { __bbMap?: (at: [number, number] | string) => [number, number] };
    dev.__bbMap = (at) => {
      const [{ left, top }, [x, y]] = [canvas.current!.getBoundingClientRect(), typeof at === 'string' ? doors[places.findIndex((p) => p.id === at)]! : proj.toMap(...at)];
      return [left + x, top + y];
    };
    return () => void delete dev.__bbMap;
  }, [full, proj, doors, places]);

  useEffect(() => {
    let raf = 0;
    let last = -Infinity;
    const ctx = canvas.current!.getContext('2d')!;
    // ~15 fps is plenty for a map marker and saves battery next to the 3D view.
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 66) return;
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(staticLayer, 0, 0, size, size);
      const pulse = (performance.now() / 600) % 1;
      const { won, purse } = useGame.getState();
      places.forEach((p, i) => drawDoor(ctx, p.kind, ...doors[i]!, full ? 9 : 5.5));
      for (const e of encounters) {
        const beaten = won.has(e.id);
        const [x, y] = proj.toMap(e.at[0], e.at[1]);
        // A corner to street perform on (ADR-0022): a coin, faded once its crowd has tipped you until your next battle.
        if (canPerform(encounters, e, won)) {
          ctx.globalAlpha = purse.busked.includes(cornerId(e.id)) ? 0.55 : 1;
          drawCoin(ctx, x, y, full ? 8 : 4.5);
          ctx.globalAlpha = 1;
          continue;
        }
        if (!beaten && !winsNeeded(encounters, e, won)) {
          ctx.beginPath();
          ctx.arc(x, y, 4 + pulse * (full ? 12 : 6), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,210,63,${1 - pulse})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, (full ? 6 : 4) * (e.boss ? 1.4 : 1), 0, Math.PI * 2);
        ctx.fillStyle = beaten ? palette.beaten : e.boss ? palette.boss : palette.musician;
        ctx.fill();
      }
      const { x, z, heading } = live.player;
      const [px, py] = proj.toMap(x, z);
      ctx.save();
      ctx.translate(px, py);
      // Heading is measured in world xz; rotate it into map space.
      ctx.rotate(-heading + proj.rotation + Math.PI);
      ctx.beginPath();
      const s = full ? 9 : 6;
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.7, s * 0.7);
      ctx.lineTo(0, s * 0.3);
      ctx.lineTo(-s * 0.7, s * 0.7);
      ctx.closePath();
      ctx.fillStyle = palette.player;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [staticLayer, proj, encounters, places, doors, size, dpr, full]);

  return (
    <canvas
      ref={canvas}
      width={size * dpr}
      height={size * dpr}
      style={{ width: size, height: size, display: 'block' }}
      onPointerDown={(e) => {
        // The small one is only a picture, on a button.
        if (!full) return;
        e.stopPropagation();
        // Tap on the full map sets a walking target.
        const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
        const [mx, my] = [e.clientX - rect.left, e.clientY - rect.top];
        // On or next to a marker means that: up to a musician, or in at a door.
        const near = [...places.map((m, i) => ({ m, at: doors[i]! })), ...encounters.map((m) => ({ m, at: proj.toMap(...m.at) }))].map(({ m, at }) => ({ m, away: Math.hypot(at[0] - mx, at[1] - my) })).sort((a, b) => a.away - b.away)[0];
        const { m, away } = near ?? { away: Infinity };
        if (m && away < MARKER) {
          if ('keeper' in m) useGame.getState().setTarget(m.at, m.id);
          else useGame.getState().setTarget(upTo([live.player.x, live.player.z], m));
        } else useGame.getState().setTarget(proj.toWorld(mx, my));
        useGame.getState().toggleMap(false);
      }}
    />
  );
}
