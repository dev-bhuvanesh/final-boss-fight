import type { GameObjects } from "phaser";
import type { Model } from "./model";
import { project, type Point } from "./world.ts";

// Cast in simulation space, then project the visible fan onto the floor.
export function headlamp(
  g: Model,
  gfx: GameObjects.Graphics,
  p: Point,
  a: number,
) {
  gfx.clear();
  for (let layer = 0; layer < 4; layer++) {
    let lastX = 0,
      lastY = 0;
    gfx.fillStyle(0xc5f6ff, 0.037);
    for (let i = -15; i <= 15; i++) {
      const t = a + i * (HALF_BEAM / 15 - layer * 0.003),
        dx = Math.cos(t),
        dy = Math.sin(t);
      const length = g.world.ray(
        g.player,
        dx,
        dy,
        FLASHLIGHT_RANGE - layer * 1.15,
        "light",
      );
      const pos = project(dx * length, dy * length);
      const x = p.x + pos.x,
        y = p.y + pos.y;
      if (i !== -15) gfx.fillTriangle(p.x, p.y - 12, lastX, lastY, x, y);
      lastX = x;
      lastY = y;
    }
  }
}

export const FLASHLIGHT_RANGE = 8.5;
const HALF_BEAM = 0.5;
const SPILL = 5.5;

export function illuminated(g: Model, a: number, target: Point) {
  const x = target.x - g.player.x,
    y = target.y - g.player.y;
  const d = Math.hypot(x, y);
  if (!d) return true;
  if (
    d > FLASHLIGHT_RANGE ||
    (d > SPILL && x * Math.cos(a) + y * Math.sin(a) < d * Math.cos(HALF_BEAM))
  )
    return false;
  return g.world.ray(g.player, x / d, y / d, d, "light") >= d;
}

// Match the world mask to its backing texture at any render density.
// Draw in tile coordinates so the falloff follows the isometric floor.
const WALL_HEIGHT = 104;

export function nightVision(g: Model, a: number, c: CanvasRenderingContext2D) {
  c.save();
  const { width, height } = c.canvas;
  const unit = width / 40;
  const cx = width / 2;
  const cy = height / 2;
  const wallH = (WALL_HEIGHT / 64) * unit;
  c.fillStyle = "#010604";
  c.fillRect(0, 0, width, height);

  const hits: { x: number; y: number; sx: number; sy: number; hit: boolean }[] =
    [];
  const sample = (angle: number, range: number) => {
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const r = g.world.ray(g.player, dx, dy, range, "light");
    const x = dx * r,
      y = dy * r;
    const sx = cx + (x - y) * unit;
    const sy = cy + ((x + y) * unit) / 2;
    hits.push({ x, y, sx, sy, hit: r < range - 1e-4 });
    c.lineTo(sx, sy);
  };

  c.beginPath();
  for (let i = 0; i <= 160; i++)
    sample(a - HALF_BEAM + (2 * HALF_BEAM * i) / 160, FLASHLIGHT_RANGE);
  for (let i = 0; i <= 256; i++)
    sample(a + HALF_BEAM + ((2 * Math.PI - 2 * HALF_BEAM) * i) / 256, SPILL);
  c.closePath();

  // Clear the lit floor polygon and keep only a clean soft edge fade with no murky shadows.
  c.save();
  c.clip();
  c.clearRect(0, 0, width, height);
  c.setTransform(unit, unit / 2, -unit, unit / 2, cx, cy);
  const r = FLASHLIGHT_RANGE;
  const tint = c.createRadialGradient(0, 0, 0, 0, 0, r);
  tint.addColorStop(0, "#00000000");
  tint.addColorStop(0.9, "#00000000");
  tint.addColorStop(0.96, "#01060438");
  tint.addColorStop(1, "#010604ff");
  c.fillStyle = tint;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  // Keep peripheral vision clear with a gentle outer falloff.
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, SPILL + 0.05, a + HALF_BEAM, a + 2 * Math.PI - HALF_BEAM);
  c.closePath();
  const falloff = c.createRadialGradient(0, 0, 0, 0, 0, SPILL);
  falloff.addColorStop(0, "#00000000");
  falloff.addColorStop(0.78, "#01060422");
  falloff.addColorStop(1, "#010604ff");
  c.fillStyle = falloff;
  c.fill();
  c.restore();

  // Extrude every struck wall/shutter segment upward so lit walls & doors appear
  // completely clear from floor base to coping rim without leaking behind them.
  const n = hits.length;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = hits[i];
    if (!p0.hit) continue;
    const p1 = hits[(i + 1) % n];
    if (p1.hit && Math.hypot(p1.x - p0.x, p1.y - p0.y) < 0.75) {
      c.moveTo(p0.sx, p0.sy + 1);
      c.lineTo(p1.sx, p1.sy + 1);
      c.lineTo(p1.sx, p1.sy - wallH);
      c.lineTo(p0.sx, p0.sy - wallH);
      c.closePath();
    } else {
      c.rect(p0.sx - 1, p0.sy - wallH, 2, wallH + 1);
    }
  }
  c.save();
  c.clip();
  c.clearRect(0, 0, width, height);
  c.restore();

  c.restore();
}
