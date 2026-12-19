import type { Scene } from "phaser";
import type { Point } from "./world";

// One graphics object per shot. The first frame spans the shot path,
// followed by travelling pulses, an impact spray and a thinning afterglow.
export function fireLaser(scene: Scene, from: Point, to: Point, hostile = false) {
  const g = scene.add.graphics().setDepth(6100);
  const color = hostile ? 0xff1d19 : 0x18ccff,
    hot = hostile ? 0xffb97c : 0x96ffff;
  const dx = to.x - from.x,
    dy = to.y - from.y,
    len = Math.hypot(dx, dy) || 1;
  const power = hostile ? 1.6 : 1;
  function draw(t: number) {
    g.clear();
    const fade = 1 - t * t,
      w = power * (1 - t * 0.92) * (1 + 0.13 * Math.sin(t * 34));
    for (const [width, tint, alpha] of [
      [36, color, 0.13],
      [20, color, 0.32],
      [10, color, 0.96],
      [6, hot, 1],
      [3, 0xffffff, 1],
    ]) {
      g.lineStyle(width * w, tint, fade * alpha).lineBetween(
        from.x,
        from.y,
        to.x,
        to.y,
      );
    }
    for (let i = 0; i < 6; i++) {
      const f = (i / 6 + t * 1.7) % 1,
        x = from.x + dx * f,
        y = from.y + dy * f;
      const r = w * 8 * Math.sin(f * Math.PI);
      g.lineStyle(2, hot, fade).lineBetween(
        x - (r * dy) / len,
        y + (r * dx) / len,
        x + (r * dy) / len,
        y - (r * dx) / len,
      );
    }
    for (const p of [from, to]) {
      g.fillStyle(color, 0.32 * fade).fillCircle(p.x, p.y, 23 * w);
      g.fillStyle(0xffffff, fade).fillCircle(p.x, p.y, 9 * w);
      g.lineStyle(2, hot, fade).strokeCircle(p.x, p.y, (8 + 30 * t) * power);
    }
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        r = (15 + (i % 6) * 10) * power * t;
      const x = to.x + Math.cos(a) * r,
        y = to.y + Math.sin(a) * r + 34 * t * t;
      g.lineStyle(2, hot, fade).lineBetween(
        x,
        y,
        x + Math.cos(a) * 8 * fade,
        y + Math.sin(a) * 8 * fade,
      );
    }
  }
  draw(0);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 260,
    onUpdate: (t) => draw(t.getValue() ?? 1),
    onComplete: () => g.destroy(),
  });
}
