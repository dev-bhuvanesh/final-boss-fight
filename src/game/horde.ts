import { CORE, W, cell, coords, layout, distance, sector, type Door, type Point, type World } from "./world.ts";
import { Zombie, type EnemyKind } from "./zombie.ts";

const roster: EnemyKind[] = [
  "hunter","zombie","crawler","cinder","brute","zombie",
  "zombie","crawler","zombie","leaker","zombie","crawler",
];

export const CINDER_MISSION = 3;
export const BRUTE_MISSION = 4;

// Each section locks its shutters red until all 3 finite waves and enemies inside are cleared.
export class Horde {
  private waves = new Map<number, {group:number; wait:number; remaining:number; sent:number}>();
  private buckets = new Map<number,Zombie[]>();
  private clearedRooms = new Set<number>();
  lockedRoom = -1;
  remainingHostiles = 0;
  clearBanner = 0;
  notice = 0;
  group = 0;
  nearby = 0;

  isCleared(room: number) {
    return room <= 0 || room === CORE || this.clearedRooms.has(room);
  }

  // A group queues outside the map. Only a clear service tunnel can admit
  // the next actor. A blocked tunnel never falls back to an interior spawn.
  update(
    world: World,
    player: Point,
    enemies: Zombie[],
    tick: number,
    mission = 1,
    onLock?: (door: Door) => void,
    onUnlock?: (door: Door) => void,
  ) {
    if (this.notice > 0) this.notice--;
    if (this.clearBanner > 0) this.clearBanner--;
    if (!world.deployed) return;
    if (!(tick % 2)) this.separate(world, player, enemies);
    const room = sector(player);
    if (room <= 0 || room === CORE) {
      this.notice = 0;
      this.remainingHostiles = 0;
      return;
    }
    if (this.clearedRooms.has(room)) {
      this.remainingHostiles = 0;
      return;
    }
    let wave = this.waves.get(room);
    if (!wave) {
      wave = { group: 0, wait: 0, remaining: 0, sent: 0 };
      this.waves.set(room, wave);
    }
    // Count alive enemies in this room (excluding Crucible).
    const aliveInRoom = enemies.reduce(
      (n, z) => n + (z.hp > 0 && z.kind !== "crucible" && sector(z) === room ? 1 : 0),
      0,
    );
    // Lock all connected doors once the player steps clear of doorway thresholds.
    if (this.lockedRoom !== room) {
      const inDoorway = world.doors.some((d) =>
        d.tiles.some((i) => distance(player, coords(i)) < 1.35),
      );
      if (!inDoorway) {
        this.lockedRoom = room;
        const sealed = world.sealRoom(room, true, player);
        if (sealed.length && onLock) onLock(sealed[0]);
      }
    }
    // Check section clear: all 3 waves spawned and zero hostiles alive inside.
    if (wave.group >= 3 && wave.remaining === 0 && aliveInRoom === 0) {
      this.clearedRooms.add(room);
      this.lockedRoom = -1;
      this.remainingHostiles = 0;
      this.notice = 0;
      this.clearBanner = 150;
      const opened = world.sealRoom(room, false, player);
      if (opened.length && onUnlock) onUnlock(opened[0]);
      return;
    }
    this.group = Math.max(1, wave.group);
    this.remainingHostiles = aliveInRoom + wave.remaining;
    // Expedite next wave when room is empty so player never waits idle in lockdown.
    if (aliveInRoom === 0 && wave.remaining === 0 && wave.group < 3 && wave.wait > 24) {
      wave.wait = 24;
    }
    if (wave.wait-- > 0) return;
    if (!wave.remaining) {
      if (wave.group >= 3) return;
      wave.remaining = (room === 1 ? 9 : 13) + wave.group * 2;
      this.group = ++wave.group;
      this.remainingHostiles = aliveInRoom + wave.remaining;
      this.notice = 100;
    }
    wave.wait = 10;
    if (this.nearby >= 44) return;
    const gates = layout.inlets.filter(g=>g.area===room);
    for(let i=0;i<gates.length;i++){
      const gate=gates[(wave.sent+i)%gates.length];
      if(world.field[cell(gate.x,gate.y)]<0 || distance(player,gate)<3.5 ||
         enemies.some(z=>distance(z,gate)<.68)) continue;
      const base = roster[wave.sent % roster.length];
      const kind = (base === "brute" && mission < BRUTE_MISSION) ||
        (base === "cinder" && mission < CINDER_MISSION) ? "zombie" : base;
      const z = new Zombie(gate, kind);
      z.alerted=true;
      z.entrance=gate;
      z.entering=24;
      z.facing=gate.dx ? 1 : 7;
      z.cooldown=60;
      enemies.push(z);
      wave.sent++;
      if(!--wave.remaining) wave.wait=110;
      return;
    }
  }

  private separate(world:World,player:Point,enemies:Zombie[]) {
    const buckets=this.buckets;
    buckets.clear();
    this.nearby=0;
    for(const z of enemies){
      if(z.kind==="crucible" || z.entering) continue;
      if(distance(player,z)>16 || world.field[cell(z.x,z.y)]<0) continue;
      this.nearby++;
      const key=cell(z.x,z.y);
      for(const row of [-W,0,W]) for(let i=-1;i<=1;i++){
        const group=buckets.get(key+row+i);
        if(!group) continue;
        for(const other of group){
          const dx=z.x-other.x,dy=z.y-other.y;
          const len=Math.hypot(dx,dy);
          if(len>=.72) continue;
          const push=Math.min(.045,(.72-len)*.42);
          const sx=len?dx*push/len:push,sy=len?dy*push/len:0;
          if(!z.attack && !z.recovery) world.move(z,sx,sy);
          if(!other.attack && !other.recovery) world.move(other,-sx,-sy);
        }
      }
      const list=buckets.get(key);
      if(list) list.push(z);
      else buckets.set(key,[z]);
    }
  }
}
