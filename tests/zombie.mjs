import assert from "node:assert/strict";
import { Model } from "../src/game/model.ts";
import { Zombie } from "../src/game/zombie.ts";
import { cell } from "../src/game/world.ts";
const g = new Model();
g.status = "live";
const idle = {mx: 0, my: 0, angle: 0, weapon: 0};
assert.equal(g.zombies.length,0);
const first = new Zombie({x:16,y:28});
g.zombies.push(first);
for(let i=0;i<100;i++) g.step(idle);
assert.equal(first.phase,0);
g.player = {x:16,y:34};
for(let i=0;i<45;i++) g.step(idle);
assert(first.phase > 0 && first.y > 28);
g.player = {x:12,y:36};
const z = new Zombie({x:14,y:36});
g.zombies = [z];
g.world.tiles[cell(13,36)] = 1;
g.step({...idle,shoot:true});
assert.equal(z.hp,57);
g.world.clearTile(cell(13,36));
const prevRand = Math.random;
Math.random = () => 0.2;
try {
  for(let i=0;i<20;i++) g.step({...idle,shoot:true});
} finally {
  Math.random = prevRand;
}
assert.equal(g.zombies.length,0);
assert.equal(g.fallen[0],z);
assert.equal(z.animation,"death");
assert.equal(z.stun,0);
for(let i=0;i<180;i++) g.step(idle);
assert.equal(g.fallen.length,0);
assert(g.drops.some(d=>d.kind===3));
g.zombies=[new Zombie({x:12.8,y:36})];
g.step(idle);
assert(g.zombies[0].attack > 0);
assert.equal(g.armor,50);
for(let i=0;i<24;i++) g.step(idle);
assert.equal(g.armor,38);
assert.equal(g.zombies[0].animation,"attack");
assert.equal(g.zombies[0].frame,12);
for(let i=0;i<24;i++) g.step(idle);
assert.equal(g.zombies[0].animation,"walk");
assert.equal(g.armor,38);
for(let i=0;i<8;i++){
 const a=i*Math.PI/4, dx=Math.cos(a)+Math.sin(a), dy=Math.cos(a)-Math.sin(a);
 const actor=new Zombie({x:12-dx,y:36-dy});
 actor.update(g.world,g.player);
 assert.equal(actor.facing,i);
}
console.log("Zombie pursuit, doors, damage, melee and eight directions passed");

const { loadImage, createCanvas } = await import("@napi-rs/canvas");
const encounter = new Model();
encounter.status = "live";
const brute = new Zombie({x:12.8,y:36}, "brute");
assert.equal(brute.hp,360);
encounter.zombies = [brute];
for(let i=0;i<36;i++) encounter.step(idle);
assert.equal(encounter.armor,50);
encounter.step(idle);
assert.equal(encounter.armor,8);
assert.equal(brute.frame,12);
encounter.step({...idle,weapon:2,shoot:true});
assert.equal(brute.hp,256);
for(let i=0;i<100 && encounter.zombies.length;i++) encounter.step({...idle,weapon:2,shoot:true});
assert.equal(encounter.fallen[0],brute);
assert.equal(brute.animation,"death");
assert(encounter.drops.some(d => d.kind === 6));

// CINDER-7: 280 HP, front shield (0.5x), rear slag tank (1.75x), 28-dmg jet, death blast + supply pack
{
  const cm = new Model();
  cm.status = "live";
  const cinder = new Zombie({x:15,y:36}, "cinder");
  const bystander = new Zombie({x:15.5,y:36}, "brute");
  assert.equal(cinder.hp, 280);
  cinder.aim = Math.PI; // facing directly toward player at (12,36)
  cm.zombies = [cinder, bystander];
  const fx = [];
  cm.effect = (k) => fx.push(k);
  // Front shield halves arc-laser (104 -> 52)
  cm.step({...idle, weapon:2, shoot:true});
  assert.equal(cinder.hp, 228);
  // Rotate cinder away -> rear twin slag tanks take 1.75x (104 -> 182)
  cm.cool = 0;
  cinder.aim = 0;
  cinder.cooldown = 999;
  cinder.attack = 0;
  cm.player = {x:12, y:36};
  cm.step({...idle, weapon:2, shoot:true});
  assert.equal(cinder.hp, 46);
  // Kill cinder -> slag tank detonation damages bystander (360 - 65 = 295) & drops kind 6 pack
  cm.cool = 0;
  cm.step({...idle, weapon:2, shoot:true});
  assert.equal(cm.fallen[0], cinder);
  assert(fx.includes("cinderDeath") && fx.includes("detonate"));
  assert.equal(bystander.hp, 295);
  assert(cm.drops.some(d => d.kind === 6));
  // Windup + plasma jet cone hits player for 28 damage & emits cinderJet
  const c2 = new Model();
  c2.status = "live";
  const jetter = new Zombie({x:15,y:36}, "cinder");
  c2.zombies = [jetter];
  const fx2 = [];
  c2.effect = (k) => fx2.push(k);
  for (let i = 0; i < 44; i++) c2.step(idle);
  assert.equal(c2.armor, 22);
  assert(fx2.includes("cinderJet") && fx2.includes("cinderStrike"));

  // Medkit (kind 9): stays on floor at full HP, heals +35 (capped at 100) with "medkit" cue when hurt, drops randomly on kills
  const m = new Model();
  m.status = "live";
  m.drops = [{ x: m.player.x, y: m.player.y, kind: 9 }];
  const mfx = [];
  m.effect = (k) => mfx.push(k);
  m.step(idle);
  assert.equal(m.drops.length, 1, "medkit must not be wasted at full HP");
  m.hp = 50;
  m.step(idle);
  assert.equal(m.hp, 85, "medkit heals +35 HP");
  assert.equal(m.drops.length, 0);
  assert(mfx.includes("medkit"));
  m.hp = 90;
  m.drops = [{ x: m.player.x, y: m.player.y, kind: 9 }];
  m.step(idle);
  assert.equal(m.hp, 100, "medkit caps at 100 HP");
  let medDrops = 0, noDropCount = 0;
  const origRandom = Math.random;
  Math.random = () => 0.05;
  try {
    const dk = new Model();
    dk.status = "live";
    dk.zombies = [new Zombie({ x: 14, y: 36 }, "zombie")];
    dk.zombies[0].hp = 0;
    dk.step(idle);
    medDrops = dk.drops.filter((d) => d.kind === 9).length;
    assert.equal(dk.drops.filter((d) => d.kind === 3).length, 0, "regular enemy drops at most 1 item");
    Math.random = () => 0.8;
    const dk2 = new Model();
    dk2.status = "live";
    const before = dk2.drops.length;
    dk2.zombies = [new Zombie({ x: 14, y: 36 }, "zombie")];
    dk2.zombies[0].hp = 0;
    dk2.step(idle);
    noDropCount = dk2.drops.length - before;
  } finally {
    Math.random = origRandom;
  }
  assert.equal(medDrops, 1, "enemy kill drops medkit when RNG rolls within 8% chance");
  assert.equal(noDropCount, 0, "regular enemy drops nothing on high roll");
}

const crawl = new Model();
crawl.status = "live";
const crawler = new Zombie({x:12.65,y:36}, "crawler");
crawl.zombies = [crawler];
for (let i=0;i<25;i++) crawl.step(idle);
assert.equal(crawler.frame,12);
assert.equal(crawl.armor,41);
for (let i=0;i<7;i++) crawl.step({...idle,shoot:true});
assert.equal(crawler.animation,"death");
assert.equal(crawl.zombies.length,0);

for (const dodge of [false,true]) {
  const lab = new Model();
  const leaker = new Zombie({x:13.5,y:36},"leaker");
  lab.zombies = [leaker];
  lab.status = "live";
  for(let i=0;i<48;i++) lab.step(idle);
  assert.equal(lab.armor,50);
  if(dodge) lab.player.x -= 1;
  lab.step(idle);
  assert.equal(leaker.frame,12);
  assert.equal(lab.armor,dodge ? 50 : 34);
}
for (const kind of ["zombie","brute","crawler","leaker","hunter","cinder","crucible"])
for (const action of ["walk","attack","death"])
for (const sheet of [1, 2]) {
  const image = await loadImage("public/assets/"+kind+"/"+action+"-" + sheet + ".png");
  assert.equal(image.width, 160 * 12);
  assert.equal(image.height, 176 * 8);
  const ctx = createCanvas(160,176).getContext("2d");
  for (let i = 0; i < 96; i++) {
    ctx.clearRect(0,0,160,176);
    ctx.drawImage(image, i%12*160, Math.floor(i/12)*176,160,176,0,0,160,176);
    const pixels = ctx.getImageData(0,0,160,176).data;
    let filled = 0;
    for (let a=3; a<pixels.length; a+=4) {
      assert(pixels[a] === 0 || pixels[a] === 255);
      if (pixels[a]) filled++;
    }
    assert(filled > (kind === "crawler" ? 430 : 700));
  }
}
console.log("All 4032 native pixel frames passed");

const { Crucible, CRUCIBLE_HP } = await import("../src/game/zombie.ts");
assert.equal(CRUCIBLE_HP, 3200);
for (const enraged of [false, true]) {
  const game = new Model();
  game.status = "live";
  // Keep both flanks open for the multi-zone blast + missile combo.
  for (let y = 33; y <= 39; y++) game.world.clearTile(cell(12,y));
  const crucible = new Crucible({x: 15, y: 36});
  crucible.nextWeapon = 3; // laser + blast + missiles
  game.crucible = crucible;
  game.zombies = [crucible];
  if (enraged) crucible.hp = CRUCIBLE_HP / 2;
  game.step(idle);
  assert.equal(crucible.attack, enraged ? 36 : 48);
  assert.deepEqual(crucible.activeWeapons, ["laser", "blast", "missiles"]);
  assert(crucible.laser && crucible.zones.length >= (enraged ? 3 : 2));
  if (!enraged) game.player.y += 4; // step clear of laser + blast
  for (let i = 0; i < crucible.windup; i++) game.step(idle);
  assert.equal(crucible.frame,12);
  if (enraged) assert.equal(game.hp, 98); // 52 dmg absorbed 50 armor + 2 HP
  else assert.equal(game.armor, 50);
  crucible.hp = 1;
  if (!enraged) game.player.y -= 4;
  game.step({...idle,shoot:true});
  assert.equal(game.crucible,undefined);
  assert.equal(crucible.animation,"death");
}
console.log("Crucible multi-weapon phases, blast+laser evasion and death passed");

for (const mode of ["hit","evade","cover"]) {
  const game = new Model();
  game.status = "live";
  const boss = new Crucible({x:15,y:36});
  game.crucible = boss;
  game.zombies = [boss];
  const effects = [];
  game.effect = kind => effects.push(kind);
  game.step(idle);
  assert.equal(boss.hp,3200);
  assert.deepEqual(boss.activeWeapons, ["laser", "guns"]);
  assert(boss.laser);
  if (mode === "evade") game.player.y += 1;
  if (mode === "cover") game.world.tiles[cell(14,36)] = 1;
  for(let i=0;i<boss.windup;i++) game.step(idle);
  assert.equal(game.armor,mode==="hit" ? 12 : 50);
  assert.equal(effects.includes("crucibleLaser"),true);
  if(mode==="cover") assert.equal(boss.laser.x,14.5);
}
console.log("Crucible laser+guns combo, evasion and cover passed");

for (const mode of ["missile-hit","missile-dodge","gun-hit","gun-cover","overheat"]) {
  const game=new Model();
  game.status="live";
  const boss=new Crucible({x:16,y:36});
  game.crucible=boss;
  game.zombies=[boss];
  const guns=mode.startsWith("gun");
  boss.nextWeapon=guns?2:1; // 2: guns+blast, 1: missiles+blast
  if(mode==="overheat") boss.hp=CRUCIBLE_HP/2;
  const fx=[];
  game.effect=kind=>fx.push(kind);
  game.step(idle);
  boss.cooldown = 999; // Isolate this single multi-weapon barrage from the next cycle.
  assert(boss.activeWeapons.includes(guns?"guns":"missiles"));
  assert(boss.activeWeapons.includes("blast"));
  if(mode==="missile-dodge") game.player.x-=4;
  if(mode==="gun-cover") {
    game.world.tiles[cell(14,36)]=1;
    // Clear the simultaneous blast zone so this mode isolates gunfire cover.
    game.crucible.zones = [];
  }
  for(let i=0;i<boss.windup;i++) game.step(idle);
  for(let i=0;i<75;i++) game.step(idle);
  const count=mode==="overheat"?6:4;
  if(guns) assert.equal(fx.filter(k=>k==="cannon").length,8);
  else {
    assert.equal(fx.filter(k=>k==="missile").length,count);
    assert.equal(fx.filter(k=>k==="detonate").length>=count,true);
  }
  assert.equal(game.ordnance.rounds.length,0);
  assert.equal(game.armor<50 || game.hp<100,mode.endsWith("hit")||mode==="overheat");
}
console.log("Multi-weapon missile+blast+gun salvos, evasion, overheat and cover passed");
