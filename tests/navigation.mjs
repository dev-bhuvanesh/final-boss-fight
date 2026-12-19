import assert from "node:assert/strict";
import { Guidance, edgePosition } from "../src/game/navigation.ts";
import { Model } from "../src/game/model.ts";
import {
  layout,
  point,
  World,
  cell,
  distance,
  project,
} from "../src/game/world.ts";

for (const origin of [
  { x: 640, y: 360 },
  { x: 477, y: 420 },
  { x: 758, y: 312 },
]) {
  for (let i = 0; i < 360; i++) {
    const delta = {
      x: Math.cos((i * Math.PI) / 180),
      y: Math.sin((i * Math.PI) / 180),
    };
    const edge = edgePosition(origin, delta);
    assert(
      Math.min(
        ...[edge.x - 15, edge.x - 1265, edge.y - 15, edge.y - 705].map(
          Math.abs,
        ),
      ) < 0.001,
    );
    assert(
      Math.abs((edge.x - origin.x) * delta.y - (edge.y - origin.y) * delta.x) <
        0.001,
    );
    assert(
      edge.x >= 14.99 &&
        edge.x <= 1265.01 &&
        edge.y >= 14.99 &&
        edge.y <= 705.01,
    );
  }
}
const w = new World();
w.deployed = true;
const behind = { x: 12, y: 34 },
  direct = { x: 15, y: 36 },
  player = { x: 12, y: 36 };
w.tiles[cell(12, 35)] = 1;
assert.equal(w.closestReachable(player, [behind, direct]), direct);
const input = { mx: 0, my: 0, weapon: 0, angle: 0 };
for (const branch of [4, 5]) {
  const g = new Model();
  g.status = "live";
  g.world.deployed = true;
  g.step(input);
  g.player = { ...g.goal };
  assert(g.nearby);
  g.interact();
  g.player = { x: 56, y: 16 };
  g.step(input);
  assert.deepEqual(g.goal, point(layout.centers[5]));
  g.player = { x: 52, y: 17 };
  g.step(input);
  assert.deepEqual(g.goal, point(layout.centers[5]));
  if (branch === 4) {
    g.player = point(layout.centers[3]);
    g.step(input);
  }
  // Isolated pathfinding check ignores active horde combat lockdown.
  for (const d of g.world.doors) d.sealed = false;
  assert.deepEqual(g.goal, point(layout.centers[branch]));
  const guide = new Guidance();
  let arrived = false;
  const end = point(layout.centers[branch]);
  for (let tick = 0; tick < 4000; tick++) {
    const p = g.player;
    g.world.updateDoors(p, () => {});
    if (distance(p, end) < 0.2) {
      arrived = true;
      break;
    }
    const hint = guide.sample(g.world, p, end, { x: 640, y: 360 }, 16);
    assert(hint);
    const v = project(hint.next.x - p.x, hint.next.y - p.y);
    assert(
      Math.abs(Math.atan2(v.y, v.x) - hint.angle) < 0.4 ||
        Math.cos(Math.atan2(v.y, v.x) - hint.angle) > 0.92,
    );
    const d = distance(p, hint.next);
    g.world.move(
      p,
      (0.055 * (hint.next.x - p.x)) / d,
      (0.055 * (hint.next.y - p.y)) / d,
    );
  }
  assert(arrived);
  g.step(input);
  assert.equal(g.mission, 3);
  assert.equal(g.objective, "Reach the service tunnels");
  g.step(input);
  g.step(input);
  assert.equal(g.mission, 3);
  g.player = point(layout.centers[8]);
  g.step(input);
  assert(g.blackout);
  assert.deepEqual(g.destination, { x: 65, y: 63 });
  assert(g.world.free(g.goal.x, g.goal.y));
  g.player = { ...g.goal };
  g.step({ ...input, use: true });
  assert.equal(g.mission, 5);
  g.step(input);
  assert.deepEqual(g.destination, { x: 36, y: 60 });
  g.player = { ...g.goal };
  g.step(input);
  assert.equal(g.mission, 6);
  assert(g.crucible);
  assert.equal(g.goal, g.crucible);
  g.player = { x: 17, y: 55 };
  g.step({ ...input, use: true });
  assert.equal(g.status, "live");
  assert(!g.nearby);
  g.crucible.hp = 0;
  g.step(input);
  assert.deepEqual(g.goal, { x: 17, y: 55 });
  assert(g.nearby);
}
console.log(
  "Both research paths, mission gates and 1,080 screen-edge bearings passed",
);

import {
  renderSize,
  VIEW_ZOOM,
  hudToWorld,
  worldToHud,
} from "../src/game/display.ts";
for (const [w, h, dpr] of [
  [1280, 720, 1],
  [1512, 850, 1],
  [1920, 1080, 1],
  [1280, 720, 2],
  [2560, 1440, 1],
  [390, 844, 3],
]) {
  const { width, height } = renderSize(w, h, dpr);
  assert(width >= 1920 && width <= 2560);
  assert.equal(width / height, 16 / 9);
  const cam = {
    width,
    height,
    scrollX: 500 - width / 2,
    scrollY: 340 - height / 2,
  };
  const zoom = (VIEW_ZOOM * width) / 1280;
  for (const [x, y] of [
    [0, 0],
    [1280, 720],
    [640, 360],
    [762, 163],
    [104, 450],
  ]) {
    const p = hudToWorld(cam, x, y);
    assert(
      Math.abs((p.x - 500) * zoom + width / 2 - (x * width) / 1280) < 0.001,
    );
    assert(
      Math.abs((p.y - 340) * zoom + height / 2 - (y * height) / 720) < 0.001,
    );
    const hud = worldToHud(cam, p.x, p.y);
    assert(Math.abs(hud.x - x) + Math.abs(hud.y - y) < 0.001);
  }
}
console.log("HD camera framing, aim and HUD alignment passed");

{
  const world=new World(), goal={x:19,y:26}, p={x:16,y:34};
  for(let tick=0;tick<40;tick++){
    world.updateDoors(p,()=>{});
    assert.equal(world.stage(p,goal).door,world.doors[0]);
  }
  assert(world.deployed);
  assert.equal(world.stage({x:16,y:32},goal).target,goal);
}
for(const [x,y] of [[19,26],[65,63],[17,55],layout.centers[8]]){
  for(const start of layout.centers){
    const world=new World(), guide=new Guidance();
    world.deployed=true;
    world.unlockCore();
    const p=point(start),goal={x,y};
    for(let tick=0;tick<6000 && distance(p,goal)>.16;tick++){
      world.updateDoors(p,()=>{});
      const hint=guide.sample(world,p,goal,{x:640,y:360},16);
      assert(hint);
      const q=hint.next, d=distance(p,q);
      world.move(p,.055*(q.x-p.x)/d,.055*(q.y-p.y)/d);
    }
    assert(distance(p,goal)<.16,`Stuck from ${start} to ${x},${y}`);
  }
}
console.log("Door handoff and 52 routes from all sections passed");

import { phonePortrait } from "../src/game/orientation.ts";
for (const [width,height] of [[320,568],[360,800],[390,844],[412,915],[540,960]]) {
  assert(phonePortrait(width,height));
  assert(!phonePortrait(height,width));
}
for (const [width,height] of [[600,960],[768,1024],[912,1368],[540,580],[1280,720],[1920,1080]]) {
  assert(!phonePortrait(width,height));
}
console.log("Phone orientation gate, foldable, tablet and desktop layouts passed");
