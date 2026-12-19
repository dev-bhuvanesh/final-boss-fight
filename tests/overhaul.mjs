import { Zombie } from "../src/game/zombie.ts";
import assert from "node:assert/strict";
import { Model } from "../src/game/model.ts";
import {
  cell,
  layout,
  sector,
  coords,
  W,
  H,
  SHUTTER_TICKS,
} from "../src/game/world.ts";
import { weapons } from "../src/game/combat.ts";
import { loadImage } from "@napi-rs/canvas";
const input = { mx: 0, my: 0, angle: 0, weapon: 0 };
function fresh() {
  const g = new Model();
  g.status = "live";
  return g;
}
const g = fresh(),
  w = g.world;
assert.deepEqual([W, H], [108, 78]);
w.navigate(g.player);
assert.equal(w.field[cell(21, 60)], -1);
assert(g.drops.every((d) => w.free(d.x, d.y)));
assert.equal(g.drops.length, layout.supplies.length);
assert(w.doors.length >= 10);
assert.equal(w.field[cell(16, 31)], -1);
for (const [i, cost] of w.field.entries())
  if (cost >= 0) assert.equal(sector(coords(i)), 0);
for (let tick = 0; tick < 100; tick++) g.step({ ...input, shoot: true });
assert.equal(w.doors[0].elapsed, 0);
assert.equal(w.ray({ x: 16, y: 35 }, 0, -1, 6), 2.5);
const sensor = { x: 16, y: 34 };
const events = [];
for (let tick = 1; tick < SHUTTER_TICKS; tick++) {
  w.updateDoors(sensor, (d) => events.push(d.label));
  assert(!w.free(16, 32));
  assert.equal(w.ray(sensor, 0, -1, 5), 1.5);
}
w.updateDoors(sensor, (d) => events.push(d.label));
assert.deepEqual(events, ["BAY 01"]);
assert.equal(w.ray(sensor, 0, -1, 5), 5);
assert(w.deployed);
for (let t = 0; t < 90; t++)
  w.updateDoors({ x: 16, y: 38 }, () => assert.fail("Closed on robot"), [
    { x: 16, y: 32 },
  ]);
assert(w.free(16, 32));
const far = { x: 16, y: 38 };
for (let t = 0; t < 60; t++) w.updateDoors(far, (d) => events.push(d.label));
assert.equal(w.doors[0].elapsed, 0);
assert.equal(events.length, 2);
assert(w.deployed);
assert.equal(w.ray(sensor, 0, -1, 5), 1.5);
w.navigate(g.player);
assert.equal(w.field[cell(16, 31)], -1);
for (let t = 0; t < SHUTTER_TICKS; t++) w.updateDoors(sensor, () => {});
w.navigate(g.player);
assert(w.field[cell(16, 31)] > 0);
assert(fresh().world.tiles[cell(16, 32)] === 5);
const core = w.doors.find((d) => d.locked);
for (let t = 0; t < 60; t++)
  w.updateDoors({ x: 36, y: 60 }, (door) => assert.notEqual(door, core));
assert.equal(core.elapsed, 0);
function openAccessible(world) {
  for (const door of world.doors) {
    if (door.locked) continue;
    const approach = {
      x: door.x + Number(door.axis === "y"),
      y: door.y + Number(door.axis === "x"),
    };
    assert(world.free(approach.x, approach.y), door.label);
    for (let t = 0; t < SHUTTER_TICKS; t++)
      world.updateDoors(approach, () => {});
    assert(
      door.tiles.every((i) => !world.tiles[i]),
      door.label,
    );
  }
  // Connectivity fixture with all accessible shutters held open.
  for (const door of world.doors)
    if (!door.locked) {
      door.elapsed = SHUTTER_TICKS;
      door.closing = false;
      for (const i of door.tiles) world.clearTile(i);
    }
}
openAccessible(w);
w.navigate(g.player);
assert.equal(w.field[cell(21, 60)], -1);
w.unlockCore();
openAccessible(w);
w.navigate(g.player);
for (const [i, tile] of w.tiles.entries())
  if (!tile) assert(w.field[i] >= 0, "Disconnected floor tile " + i);
for (let index = 0; index < weapons.length; index++) {
  const g = fresh(),
    weapon = weapons[index],
    control = { ...input, weapon: index, reload: true };
  g.ammo[index] = weapon.size - 5;
  g.reserve[index] = 3;
  g.step(control);
  assert(g.reload > 0);
  g.step({ ...input, weapon: (index + 1) % weapons.length });
  assert.equal(g.reload, 0);
  assert.equal(g.ammo[index], weapon.size - 5);
  for (let i = 0; i <= weapon.reload; i++) g.step(control);
  assert.equal(g.ammo[index], weapon.size - 2);
  assert.equal(g.reserve[index], 0);
  g.ammo[index] = 0;
  g.step({ ...control, reload: false });
  assert.equal(g.weapon, index === 0 ? 1 : 0);
}
const cache = fresh();
cache.world.tiles[cell(14, 36)] = 14;
cache.reserve[0] = 0;
cache.step({ ...input, shoot: true });
assert.equal(cache.world.tiles[cell(14, 36)], 0);
assert.equal(cache.caches, 0);
cache.player.x = 13;
cache.step(input);
assert.equal(cache.caches, 1);
assert.equal(cache.reserve[0], 126);
assert.equal(cache.parts, 4);
import { createCanvas } from "@napi-rs/canvas";
import {
  illuminated,
  nightVision,
  FLASHLIGHT_RANGE,
} from "../src/game/light.ts";
const outage = fresh();
outage.world.deployed = true;
outage.step(input);
assert(!outage.blackout);
outage.player = { ...outage.goal };
outage.interact();
assert(!outage.blackout);
assert(!outage.nearby);
outage.player = { ...outage.goal };
outage.step(input);
assert.equal(outage.mission, 3);
assert(!outage.blackout);
outage.step(input);
outage.player = { ...outage.goal };
outage.step(input);
assert(outage.blackout);
const generator = { ...outage.goal };
outage.player = { x: 16, y: 34 };
assert(!illuminated(outage, -Math.PI / 2, { x: 16, y: 31 }));
const canvas = createCanvas(640, 400).getContext("2d");
const opacity = (x, y) => canvas.getImageData(x, y, 1, 1).data[3];
nightVision(outage, -Math.PI / 2, canvas);
// Lit shutter front face stays clear while the room behind it stays occluded.
assert.equal(opacity(368, 176), 0);
assert.equal(opacity(400, 160), 255);
const originalTiles = outage.world.tiles.slice();
outage.world.tiles.fill(0);
nightVision(outage, 0, canvas);
assert(opacity(416, 248) < 150);
assert(opacity(432, 256) < 150);
assert.equal(opacity(464, 272), 255);
assert(opacity(298, 189) > opacity(310, 195));
assert(opacity(298, 189) < 255);
outage.world.tiles[cell(19, 34)] = 7;
const clearBeam = opacity(384, 232);
nightVision(outage, 0, canvas);
assert.equal(opacity(384, 232), clearBeam);
assert(illuminated(outage, 0, { x: 20, y: 34 }));
assert.equal(outage.world.ray(outage.player, 1, 0, 6), 2.5);
outage.world.tiles[cell(19, 34)] = 1;
nightVision(outage, 0, canvas);
assert.equal(opacity(384, 232), 255);
outage.world.tiles[cell(19, 34)] = 0;
nightVision(outage, 0, canvas);
assert(opacity(240, 160) < 255);
assert.equal(opacity(224, 152), 255);
assert(illuminated(outage, 0, { x: 16 + FLASHLIGHT_RANGE - 0.001, y: 34 }));
assert(!illuminated(outage, 0, { x: 16 + FLASHLIGHT_RANGE + 0.001, y: 34 }));
assert(illuminated(outage, 0, { x: 11, y: 34 }));
assert(!illuminated(outage, 0, { x: 10, y: 34 }));
outage.world.tiles.set(originalTiles);
const gate = outage.world.doors.find((d) => d.locked);
assert(gate.tiles.every((i) => outage.world.tiles[i] === 5));
outage.player = generator;
outage.interact();
assert(!outage.blackout);
assert.equal(outage.mission, 5);
assert(!gate.locked);
for (let i = 0; i < 120; i++) outage.world.updateDoors(generator, () => {});
assert(gate.tiles.every((i) => outage.world.tiles[i] === 0));
for (const d of outage.world.doors)
  if (d !== gate)
    assert(d.tiles.every((i) => outage.world.tiles[i] === originalTiles[i]));
console.log(
  "Blackout, shutter occlusion, beam range and power restoration passed",
);

const blast = await loadImage("public/assets/foundry/blast.png");
assert.equal(blast.width, 192 * 8);
assert.equal(blast.height, 192 * 5);
const frameCanvas = createCanvas(192, 192);
const frameContext = frameCanvas.getContext("2d");
const frames = new Set();
for (let i = 0; i < 40; i++) {
  frameContext.clearRect(0, 0, 192, 192);
  frameContext.drawImage(blast, -(i % 8) * 192, -Math.floor(i / 8) * 192);
  const pixels = frameContext.getImageData(0, 0, 192, 192).data;
  assert(pixels.some((value, index) => index % 4 === 3 && value > 0));
  frames.add(Buffer.from(pixels).toString("base64"));
}
assert.equal(frames.size, 40);
console.log("40 distinct nonempty explosion frames passed");

import hero from "../src/game/mercenary.json" with { type: "json" };
for (const [layer, clips] of [
  ["vest", hero.upper],
  ["boots", hero.lower],
]) {
  const img = await loadImage("public/assets/engineer/" + layer + ".webp");
  assert.equal(img.width % hero.width, 0);
  assert.equal(img.height % hero.height, 0);
  assert(Math.max(img.width, img.height) <= 4096);
  for (const [clip, [start, count]] of Object.entries(clips)) {
    const dirs = clip === "aim" || clip === "shoot" ? 16 : 8;
    assert(
      start + count * dirs <=
        (img.width * img.height) / (hero.width * hero.height),
    );
  }
}
const hdMask = createCanvas(1280, 800).getContext("2d");
outage.world.tiles.fill(0);
nightVision(outage, 0, hdMask);
assert(hdMask.getImageData(832, 496, 1, 1).data[3] < 150);
assert.equal(hdMask.getImageData(928, 544, 1, 1).data[3], 255);
console.log("HD player sheets and night vision mask passed");

{
  const game=new Model();
  game.status="live";
  const targets=[{x:14,y:36},{x:14,y:35},{x:16,y:36}].map(p=>new Zombie(p,"brute"));
  for(const t of targets)t.hp=500;
  game.zombies=targets;
  game.world.tiles[cell(15,36)]=1;
  const effects=[];
  game.effect=k=>effects.push(k);
  game.step({mx:0,my:0,angle:0,weapon:3,shoot:true,aimRange:6});
  assert.equal(game.ammo[3],5);
  assert.equal(targets[0].hp,355);
  assert(targets[1].hp<500 && targets[1].hp>355);
  assert.equal(targets[2].hp,500);
  assert.equal(effects.filter(k=>k==="blastImpact").length,1);
  assert(effects.includes("blastShot"));
}
