import assert from "node:assert/strict";
import {
  World,
  W,
  coords,
  cell,
  distance,
  layout,
  point,
  project,
  inverse,
  sector,
  SHUTTER_TICKS,
} from "../src/game/world.ts";

// Walk both branches, opening each shutter from the approach lane. Never
// change collision state directly or pass through an impassable tile.
const world = new World();
const player = point(layout.spawn);
const seen = new Set([sector(player)]),
  opened = new Set();
function travel(goal) {
  for (let t = 0; t < 5000; t++) {
    world.updateDoors(player, (d) => {
      opened.add(d.label);
    });
    if (distance(goal, player) < 0.26) return;
    const next = world.waypoint(player, goal);
    const delta = project(next.x - player.x, next.y - player.y);
    const v = inverse(delta.x, delta.y);
    const step = 3.25 / 60 / Math.hypot(v.x, v.y);
    world.move(player, v.x * step, v.y * step);
    assert(world.free(player.x, player.y));
    seen.add(sector(player));
  }
  assert.fail(
    "Cannot reach " + JSON.stringify(goal) + " from " + JSON.stringify(player),
  );
}
for (const area of [1, 2, 1, 3, 5, 7, 8, 12, 8, 6, 4, 3, 5, 6, 8, 9, 10]) {
  travel(point(layout.centers[area]));
}
assert.equal(world.route(player, point(layout.centers[11])).length, 0);
assert.equal(world.waypoint(player, point(layout.centers[11])), player);
const gate = world.unlockCore();
assert(gate.tiles.every((i) => world.tiles[i] === 0));
opened.add(gate.label);
travel(point(layout.centers[11]));
assert.equal(seen.size, layout.areas.length);
for (const d of world.doors) if (!opened.has(d.label)) travel(d);
assert.equal(opened.size, layout.doors.length);
assert(world.doors[0].elapsed === 0 && world.deployed);
assert.equal(world.tiles[cell(16, 32)], 5);
console.log(
  "Traversed",
  seen.size,
  "areas via both branches and opened",
  opened.size,
  "shutters.",
);

// No bypass between sections, even after breakable cover is destroyed.
const fresh = new World();
const traversable = (i) => [0, 2, 12, 14].includes(fresh.tiles[i]);
for (const i of fresh.tiles.keys()) {
  if (!traversable(i)) continue;
  for (const j of [i + 1, i + W]) {
    if (traversable(j))
      assert.equal(
        sector(coords(i)),
        sector(coords(j)),
        "Missing shutter near " + i,
      );
  }
}
