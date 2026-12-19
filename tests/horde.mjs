import assert from "node:assert/strict";
import { Model } from "../src/game/model.ts";
import { Zombie } from "../src/game/zombie.ts";
import { point, layout, cell, distance, CORE } from "../src/game/world.ts";

const idle={mx:0,my:0,weapon:0,angle:0};
for (const mode of ["hit","cover","dodge"]) {
  const g=new Model();
  g.status="live";
  const hunter=new Zombie({x:15.8,y:36},"hunter");
  g.zombies=[hunter];
  const frames=[];
  g.effect=name=>{if(name==="hunterStrike")frames.push(hunter.frame)};
  g.step(idle);
  if(mode==="cover")g.world.tiles[cell(14,36)]=1;
  if(mode==="dodge")g.player.y+=1;
  for(let i=0;i<100;i++)g.step(idle);
  assert.deepEqual(frames,[12,16,20]);
  assert.equal(g.armor,mode==="hit"?43:50);
}
for(let i=0;i<layout.centers.length;i++){
  const g=new Model();
  g.world.deployed=true;
  g.player=point(layout.centers[i]);
  g.world.navigate(g.player);
  const gates=layout.inlets.filter(gate=>gate.area===i);
  assert.equal(gates.length,i===0||i===CORE?0:4);
  const wave=[];
  for(let t=0;t<1100;t++){
    g.horde.update(g.world,g.player,g.zombies,t,1);
    wave.push(...g.zombies.splice(0));
  }
  if(!gates.length){assert.equal(wave.length,0);continue;}
  assert.equal(g.horde.group,3);
  assert.equal(wave.length,i===1?33:45);
  assert(wave.some(z=>z.kind==="hunter"));
  assert(wave.every(z=>z.kind!=="brute" && z.kind!=="cinder"),"no brutes or cinders in early missions");
  assert(wave.every(z=>gates.includes(z.entrance) && distance(z,z.entrance)===0 &&
    distance(z,g.player)>=3.5 && g.world.free(z.x,z.y) && g.world.field[cell(z.x,z.y)]>=0));
  const mid=new Model();
  mid.world.deployed=true;
  mid.player=point(layout.centers[i]);
  mid.world.navigate(mid.player);
  const midWave=[];
  for(let t=0;t<1100;t++){
    mid.horde.update(mid.world,mid.player,mid.zombies,t,3);
    midWave.push(...mid.zombies.splice(0));
  }
  assert(midWave.some(z=>z.kind==="cinder" && z.hp===280),"cinders spawn in mission 3+");
  assert(midWave.every(z=>z.kind!=="brute"),"no brutes before mission 4");
  const late=new Model();
  late.world.deployed=true;
  late.player=point(layout.centers[i]);
  late.world.navigate(late.player);
  const lateWave=[];
  for(let t=0;t<1100;t++){
    late.horde.update(late.world,late.player,late.zombies,t,4);
    lateWave.push(...late.zombies.splice(0));
  }
  assert(lateWave.some(z=>z.kind==="brute" && z.hp===360),"brutes spawn in late missions");
  assert(lateWave.some(z=>z.kind==="cinder" && z.hp===280),"cinders spawn in late missions");
  const blocked=new Model();
  blocked.world.deployed=true;
  blocked.world.navigate(g.player);
  const guards=gates.map(gate=>new Zombie(gate));
  for(let t=0;t<80;t++)blocked.horde.update(blocked.world,g.player,guards,t);
  assert.equal(guards.length,4);
}
const g=new Model();
g.status="live";
g.player={x:16,y:34};
g.zombies=[15,16,17].map(x=>new Zombie({x,y:28}));
for(let t=0;t<440;t++)g.step(idle);
assert(g.world.deployed);
assert(g.zombies.every(z=>z.y>32 && g.world.free(z.x,z.y)));

// Section lockdown: entering an uncleared room seals all connected doors red until all 3 waves & enemies are cleared.
{
  const lockGame = new Model();
  lockGame.world.deployed = true;
  lockGame.player = point(layout.centers[1]);
  lockGame.world.navigate(lockGame.player);
  const roomDoors = lockGame.world.doors.filter(d => d.sides.includes(1));
  assert(roomDoors.length >= 2);
  let lockedEvents = 0, unlockedEvents = 0;
  lockGame.horde.update(lockGame.world, lockGame.player, lockGame.zombies, 1, 1, () => lockedEvents++, () => unlockedEvents++);
  assert.equal(lockedEvents, 1);
  assert.equal(unlockedEvents, 0);
  assert.equal(lockGame.horde.lockedRoom, 1);
  assert(roomDoors.every(d => d.sealed), "all section doors sealed on entry");
  assert(!lockGame.horde.isCleared(1));
  // Sealed door refuses to open when approached while enemies remain
  let openedWhileLocked = false;
  const targetDoor = roomDoors[0];
  lockGame.world.updateDoors({ x: targetDoor.x, y: targetDoor.y }, () => { openedWhileLocked = true; });
  assert(!openedWhileLocked, "sealed door must not open while room is uncleared");
  // Spawn and eliminate all 3 waves -> doors unlock cleanly
  for (let t = 2; t < 1100 && !lockGame.horde.isCleared(1); t++) {
    lockGame.horde.update(lockGame.world, lockGame.player, lockGame.zombies, t, 1, () => lockedEvents++, () => unlockedEvents++);
    lockGame.zombies.length = 0;
  }
  assert(lockGame.horde.isCleared(1), "room marked cleared after all 3 waves defeated");
  assert.equal(unlockedEvents, 1, "unlock event fired exactly once");
  assert.equal(lockGame.horde.lockedRoom, -1);
  assert(roomDoors.every(d => !d.sealed), "all section doors unsealed after clear");
}
console.log("Hunter bursts, cover, dodging, waves, shutter pursuit and section lockdown passed");
