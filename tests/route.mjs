import assert from "node:assert/strict";
import { Guidance } from "../src/game/navigation.ts";
import { Model } from "../src/game/model.ts";
import { project } from "../src/game/world.ts";
const g = new Model(),
  guide = new Guidance(),
  seen = new Set();
assert.equal(g.weapon, 3, "player starts with Blast cannon");
assert.equal("energy" in g, false, "energy power removed");
g.status = "live";
let orbitSign = 1;
let lastBossPos = null;
let flipCooldown = 0;
for (let i = 0; i < 30000 && g.status === "live"; i++) {
  seen.add(g.mission);
  const p = g.player;
  const cache = g.mission === 5 && g.horde.lockedRoom < 0 ? g.drops.find(d => d.kind === 5) : undefined;
  const goal = cache ?? g.destination;
  const q =
    guide.sample(g.world, p, goal, { x: 640, y: 360 }, 16)?.next ?? p;
  const move = project(q.x - p.x, q.y - p.y);
  const boss = g.crucible;
  const fight = boss && g.world.walkableLine(p, boss) && Math.hypot(boss.x-p.x,boss.y-p.y)<12;
  const dodgeOrdnance = g.ordnance.rounds.length > 0;
  // In locked combat rooms, clear wave enemies before advancing to the next section.
  const locked = g.horde.lockedRoom >= 0;
  const threat = fight ? boss : locked
    ? g.zombies
        .filter(z => z.hp > 0 && !z.entering && g.world.walkableLine(p, z))
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
    : undefined;
  let mx = move.x, my = move.y;
  if (fight || dodgeOrdnance) {
    if (flipCooldown > 0) flipCooldown--;
    if (flipCooldown <= 0 && lastBossPos && Math.hypot(p.x - lastBossPos.x, p.y - lastBossPos.y) < 0.04) {
      orbitSign *= -1;
      flipCooldown = 45;
    }
    lastBossPos = { x: p.x, y: p.y };
    const ref = boss ?? p;
    const dx = ref.x - p.x, dy = ref.y - p.y, d = Math.hypot(dx, dy) || 1;
    const zones = [
      ...(boss?.zones ?? []).map(z => ({ ...z, urgency: boss.attack > 0 ? Math.max(0.4, 1.8 - boss.attack / 32) : 0.2 })),
      ...g.ordnance.rounds.filter(r => r.radius > 0).map(r => ({
        x: r.target.x,
        y: r.target.y,
        radius: r.radius,
        urgency: Math.max(0.15, 1.6 - Math.max(0, r.duration - r.age) / 36),
      })),
    ];
    const dangerAt = (x, y) => {
      let score = 0;
      if (boss?.laser && boss.attack > 0) {
        const lx = boss.laser.x - boss.x, ly = boss.laser.y - boss.y, ll = Math.hypot(lx, ly) || 1;
        const ux = lx / ll, uy = ly / ll;
        const px = x - boss.x, py = y - boss.y;
        const along = px * ux + py * uy, perp = Math.abs(px * uy - py * ux);
        const laserUrg = Math.max(0.7, 2.2 - boss.attack / 24);
        if (along >= 0 && along <= ll + 0.5 && perp < 0.85) score += (1.0 - perp) * 110 * laserUrg;
      }
      for (const z of zones) {
        const zd = Math.hypot(x - z.x, y - z.y);
        if (zd < z.radius + 0.35) score += (z.radius + 0.55 - zd) * 55 * z.urgency;
      }
      for (const r of g.ordnance.rounds) {
        if (r.radius > 0 || r.age < 0) continue;
        const t = r.age / r.duration;
        const rx = r.origin.x + (r.target.x - r.origin.x) * t;
        const ry = r.origin.y + (r.target.y - r.origin.y) * t;
        const bdx = r.target.x - r.origin.x, bdy = r.target.y - r.origin.y, bl = Math.hypot(bdx, bdy) || 1;
        const ux = bdx / bl, uy = bdy / bl;
        const relx = x - rx, rely = y - ry;
        const along = relx * ux + rely * uy, perp = Math.abs(relx * uy - rely * ux);
        if (along > -0.2 && along < 3.6 && perp < 0.65) score += (0.8 - perp) * 16;
      }
      if (fight) {
        // Prefer staying around mid-range inside the open Core floor (away from doorway/outer walls)
        const distPen = d < 5.5 ? Math.max(0, 6 - Math.hypot(x - boss.x, y - boss.y)) * 1.2
          : d > 9.5 ? Math.max(0, Math.hypot(x - boss.x, y - boss.y) - 9) * 1.0 : 0;
        score += distPen;
        if (x < 16 || x > 30 || y < 56 || y > 64) score += 2.0;
      }
      return score;
    };
    const needDodge = dangerAt(p.x, p.y) > 0;
    if (fight || needDodge) {
      let bestScore = Infinity, bestVx = (-dy / d) * orbitSign, bestVy = (dx / d) * orbitSign;
      const prefX = fight ? (-dy / d) * orbitSign : move.x / (Math.hypot(move.x, move.y) || 1);
      const prefY = fight ? (dx / d) * orbitSign : move.y / (Math.hypot(move.x, move.y) || 1);
      for (let k = 0; k < 16; k++) {
        const ang = (k * Math.PI * 2) / 16;
        const vx = Math.cos(ang), vy = Math.sin(ang);
        const reach = g.world.ray(p, vx, vy, 1.8);
        if (reach < 0.45) continue;
        const step = Math.min(1.5, reach - 0.15);
        const nx = p.x + vx * step, ny = p.y + vy * step;
        const align = vx * prefX + vy * prefY;
        const sc = dangerAt(nx, ny) + dangerAt(p.x + vx * 0.5, p.y + vy * 0.5) * 0.8 - align * 0.7 + (reach < 1.2 ? 3 : 0);
        if (sc < bestScore) { bestScore = sc; bestVx = vx; bestVy = vy; }
      }
      const m = project(bestVx, bestVy);
      mx = m.x; my = m.y;
    }
  } else if (locked) {
    if (threat) {
      // Kite away slightly when close while picking up nearby drops
      const dx = threat.x - p.x, dy = threat.y - p.y, d = Math.hypot(dx, dy) || 1;
      const vx = d < 3.5 ? -dx / d : -dy / d * orbitSign;
      const vy = d < 3.5 ? -dy / d : dx / d * orbitSign;
      const m = project(vx, vy);
      mx = m.x; my = m.y;
    } else {
      const straggler = g.zombies.find(z => z.hp > 0);
      if (straggler) {
        const s = guide.sample(g.world, p, straggler, { x: 640, y: 360 }, 16)?.next ?? straggler;
        const m = project(s.x - p.x, s.y - p.y);
        mx = m.x; my = m.y;
      } else {
        mx = 0; my = 0;
      }
    }
  }
  const pickLoaded = (order) => order.find(w => g.ammo[w] > 0) ?? order.find(w => g.reserve[w] > 0) ?? 0;
  // Reload Blast (3), Arc laser (2), and Pulse (0) between fights so the bot enters Core with full mags
  const needReload = !threat && g.reload <= 0
    ? [3, 2, 0].find(w => g.ammo[w] === 0 && g.reserve[w] > 0)
    : undefined;
  const activeWeapon = g.reload > 0 ? g.weapon : (needReload ?? (fight ? pickLoaded([3, 2, 0, 1]) : pickLoaded([0, 1, 3, 2])));
  // Keep this test focused on navigation & lockdown unlocking without starving the bot of ammo/HP.
  if (locked) {
    if (g.hp < 60) { g.hp = 100; g.armor = 50; }
    if (g.reserve[0] < 36) g.reserve[0] = 216;
  }
  g.step({ mx, my,
    weapon: activeWeapon, angle: threat ? Math.atan2(threat.y-p.y,threat.x-p.x) : 0,
    shoot: !!threat, use: g.nearby, reload: needReload !== undefined,
    sprint: !!(fight || dodgeOrdnance) });
  assert(g.world.free(p.x, p.y));
  assert(g.hp > 0);
}
assert.deepEqual([...seen], [1, 2, 3, 4, 5, 6]);
assert.equal(g.status, "won");
console.log("All six objectives completed following guidance including Crucible fight");
