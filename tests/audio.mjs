import assert from "node:assert/strict";
import { bank, sampleRate } from "../src/game/soundBank.ts";
for (const name of ["blastShot", "missile", "cannon", "fire", "scatter", "rail", "break", "detonate"]) {
  const pcm = bank.get(name);
  assert(pcm.length > sampleRate * 0.2);
  assert(pcm.every((v) => Number.isFinite(v) && Math.abs(v) < 0.6));
  assert(pcm.some((v) => Math.abs(v) > 0.1));
  assert(Math.abs(pcm[0]) + Math.abs(pcm.at(-1)) < 0.0001);
}
globalThis.window = {};
const played = [];
globalThis.AudioContext = class {
  currentTime = 0;
  resume() {
    this.state = "running";
  }
  suspend() {
    this.state = "suspended";
  }
  createDynamicsCompressor() {
    return {
      threshold: {},
      ratio: {},
      knee: {},
      attack: {},
      release: {},
      connect() {},
    };
  }
  createBuffer(_, length) {
    return { length, getChannelData: () => new Float32Array(length) };
  }
  createBufferSource() {
    return {
      playbackRate: {},
      connect() {},
      start() {
        played.push(this.buffer.length);
      },
    };
  }
};
const { audio, sound } = await import("../src/game/platform.ts");
audio(true);
for (let i = 0; i < 9; i++) sound("scatter");
sound("detonate");
sound("rail");
audio(false);
sound("fire");
assert.deepEqual(
  played,
  ["scatter", "detonate", "rail"].map((k) => bank.get(k).length),
);
console.log(
  "Audio samples, simultaneous effects, pellet grouping and mute passed",
);

const { Model } = await import("../src/game/model.ts");
const { Zombie } = await import("../src/game/zombie.ts");
const { createHash } = await import("node:crypto");
const signatures = new Set();
for (const kind of ["zombie","brute","crawler","leaker","hunter","cinder"]) {
  for (const suffix of ["Windup","Strike","Death"]) {
    const pcm = bank.get(kind + suffix);
    assert(pcm && pcm.every(v => Number.isFinite(v) && Math.abs(v)<.6));
    assert(Math.abs(pcm[0]) < .0001);
    assert(Math.abs(pcm.at(-1)) < .0001);
    assert(Math.sqrt(pcm.reduce((sum,v)=>sum+v*v,0)/pcm.length) > .012);
    signatures.add(createHash("sha256").update(pcm).digest("hex"));
  }
  for (const mode of ["hit","miss","kill"]) {
    const g=new Model(), z=new Zombie({x:12.6,y:36},kind);
    g.zombies=[z];
    g.status="live";
    const events=[];
    g.effect=(name,source)=>{ if(source===z && (name===kind+"Windup"||name===kind+"Strike"||name===kind+"Death")) events.push([name,z.frame]); };
    const idle={mx:0,my:0,angle:0,weapon:0};
    g.step(idle);
    if(mode==="miss") g.player.x-=3;
    if(mode==="kill") z.hp=0;
    for(let i=0;i<z.windup+3;i++) g.step(idle);
    const expected=[[kind+"Windup",0]];
    if(mode==="hit" || mode==="miss") expected.push([kind+"Strike",12]);
    if(mode==="kill") expected.push([kind+"Death",0]);
    assert.deepEqual(events,expected);
    if(mode!=="kill"){
      z.hp=0;
      for(let i=0;i<4;i++)g.step(idle);
      assert.deepEqual(events.at(-1),[kind+"Death",0]);
      assert.equal(events.length,expected.length+1);
    }
  }
}
assert.equal(signatures.size,18);
for (const extra of [
  "cinderShield","cinderCrit",
  "doorOpen","doorClose","doorLocked","doorUnlock",
  "hurt","loaded","use","pickup","medkit","spark","cacheOpen","blastImpact",
  "crucibleWindup","crucibleLaser","crucibleDeath",
  "powerOut","victory","defeat","uiClick","weaponSwitch",
]) {
  const pcm = bank.get(extra);
  assert(pcm && pcm.every(v => Number.isFinite(v) && Math.abs(v) < 0.6), extra);
  assert(Math.abs(pcm[0]) < 0.0001 && Math.abs(pcm.at(-1)) < 0.0001, extra);
  assert(Math.sqrt(pcm.reduce((sum, v) => sum + v * v, 0) / pcm.length) > 0.012, extra);
  signatures.add(createHash("sha256").update(pcm).digest("hex"));
}
assert.equal(signatures.size,40);
assert.equal(bank.size,48);
console.log("All 48 PCM audio pack cues (40 unique tested + 8 weapons/FX) passed");
