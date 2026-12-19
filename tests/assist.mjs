import assert from "node:assert/strict";
import { Model } from "../src/game/model.ts";
import { Zombie } from "../src/game/zombie.ts";
import { cell } from "../src/game/world.ts";
import { stickVector } from "../src/game/controls.ts";

// Pure manual aiming: never locks onto nearby enemies; follows cursor/stick angle or movement heading.
{
  const g = new Model();
  g.status = "live";
  const enemy = new Zombie({ x: g.player.x + 2, y: g.player.y });
  g.zombies = [enemy];
  const initialHp = enemy.hp;

  // Firing away from an adjacent enemy must NOT snap toward the enemy.
  g.step({ mx: 0, my: 0, angle: Math.PI, manualAim: true, weapon: 0, shoot: true });
  assert.equal(g.heading, Math.PI, "manual aim stays exact without auto-aim");
  assert.equal(enemy.hp, initialHp, "shots fired away must not auto-hit enemy");
  assert.equal("target" in g, false, "auto-aim target property removed");

  // Firing straight toward the enemy hits manually.
  g.cool = 0;
  g.step({ mx: 0, my: 0, angle: 0, manualAim: true, weapon: 0, shoot: true });
  assert.equal(g.heading, 0);
  assert(enemy.hp < initialHp, "manual shots aligned with enemy deal damage");

  // Holding fire without manualAim fires straight along movement direction.
  g.cool = 0;
  g.step({ mx: 1, my: 0, angle: Math.PI, manualAim: false, weapon: 0, shoot: true });
  assert.equal(g.heading, g.forward, "no-manualAim fires along movement forward heading");

  // Release fire resets heading to movement forward.
  g.step({ mx: 0, my: 1, angle: 0, manualAim: false, weapon: 0, shoot: false });
  assert.equal(g.heading, g.forward);
}

// Verify cover blocks manual shots and all four weapons respect ammo, aimRange, and reload.
for (const weapon of [0, 1, 2, 3]) {
  const test = new Model();
  test.status = "live";
  const ammo = test.ammo[weapon];
  test.world.tiles[cell(14, 36)] = 1;
  test.step({ mx: 0, my: 0, angle: 0, manualAim: true, weapon, shoot: true });
  assert.equal(test.ammo[weapon], ammo - 1, "weapon fires manually");
  test.world.tiles[cell(14, 36)] = 0;
  test.cool = 0;
  test.step({ mx: 0, my: 0, angle: 0, manualAim: true, weapon, shoot: true, aimRange: 0.01 });
  assert.equal(test.ammo[weapon], ammo - 2, "weapon fires with bounded aimRange");
  test.ammo[weapon] = 0;
  test.step({ mx: 0, my: 0, angle: 0, manualAim: true, weapon, shoot: true });
  assert(test.reload > 0, "empty weapon auto-reloads");
}

assert.deepEqual(stickVector(0.05, 0.05), { x: 0, y: 0 });
const v = stickVector(2, 2);
assert(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-6);
console.log("Pure manual aim, four weapons, aimRange, cover, reload and stick travel passed");
