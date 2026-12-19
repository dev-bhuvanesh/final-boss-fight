import assert from "node:assert/strict";
import { Model } from "../src/game/model.ts";
import { project, inverse, cell } from "../src/game/world.ts";
import { weapons } from "../src/game/combat.ts";
assert.deepEqual(inverse(...Object.values(project(-7, 9))), { x: -7, y: 9 });
for (const [weapon, w] of weapons.entries()) {
  const g = new Model();
  g.status = "live";
  const input = { mx: 0, my: 0, weapon, angle: 0 };
  assert.equal(g.world.ray(g.player, -1, 0, 14), 5.5);
  g.world.tiles[cell(14, 36)] = 7;
  g.step({ ...input, shoot: true });
  assert.equal(g.world.tiles[cell(14, 36)], 0);
  assert.equal(g.ammo[weapon], w.size - 1);
  for (let i = 0; i < 150; i++) g.step({ ...input, reload: true });
  assert.equal(g.ammo[weapon], w.size);
}
