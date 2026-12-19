import { cell, distance, type Point, type World } from "./world.ts";

export const BURST_RADIUS = 1.85;
export const CINDER_RANGE = 4.6;
export const CINDER_ARC = 0.42;
export type EnemyKind = "hunter" | "zombie" | "brute" | "crawler" | "leaker" | "cinder" | "crucible";
export class Zombie {
  x: number;
  y: number;
  hp: number;
  alerted = false;
  entrance?: Point & {dx:number;dy:number};
  entering = 0;
  aim = 0;
  readonly kind: EnemyKind;

  get windup(): number {
    if (this.kind === "cinder") return 42;
    if (this.kind === "hunter") return 40;
    return this.kind === "leaker" ? 48 : this.kind === "brute" ? 36 : 24;
  }
  facing = 0;
  phase = 0;
  flash = 0;
  stun = 0;
  attack = 0;
  cooldown = 0;
  recovery = 0;
  deathAge = -1;

  get animation() {
    if (this.deathAge >= 0) return "death";
    return this.attack || this.recovery ? "attack" : "walk";
  }

  get frame() {
    if (this.deathAge >= 0) return Math.min(23, Math.floor(this.deathAge / 3));
    if (this.attack) return Math.floor(12 * (1 - this.attack / this.windup));
    if (this.recovery) return 12 + Math.floor((24 - this.recovery) / 2);
    return Math.floor(this.phase);
  }
  constructor(p: Point, kind: EnemyKind = "zombie") {
    this.kind = kind;
    this.hp = kind === "cinder" ? 280 : kind === "hunter" ? 95 : kind === "leaker" ? 95 : kind === "brute" ? 360 : kind === "crawler" ? 38 : 57;
    this.x = p.x;
    this.y = p.y;
  }

  update(world: World, player: Point) {
    this.flash--;
    this.cooldown--;
    if (this.stun-- > 0) return false;
    if (this.recovery > 0) {
      this.recovery--;
      return false;
    }
    if (this.entering) {
      this.entering--;
      if(this.entrance) world.move(this,this.entrance.dx*.035,this.entrance.dy*.035);
      this.phase=(this.phase+1)%24;
      return false;
    }
    const range = distance(this, player);
    if (this.attack > 0) {
      // Commit to the swing so sidestepping or dashing can evade it.
      if (--this.attack > 0) return false;
      this.recovery = 24;
      if (this.kind === "hunter") return false;
      if (this.kind === "cinder") {
        const heading = Math.atan2(player.y - this.y, player.x - this.x);
        return range < CINDER_RANGE + 0.3 && Math.cos(heading - this.aim) >= Math.cos(CINDER_ARC) && world.walkableLine(this, player);
      }
      if (this.kind === "leaker")
        return range < BURST_RADIUS && world.walkableLine(this, player);
      const dx = player.x - this.x, dy = player.y - this.y;
      const heading = Math.atan2(dx - dy, dx + dy);
      const inArc = Math.cos(heading - this.facing * Math.PI / 4) >= 0.5;
      return inArc && range < (this.kind === "brute" ? 1.42 : this.kind === "crawler" ? 0.88 : 1.12) && world.walkableLine(this, player);
    }
    if ((!this.alerted && range > 10) || (this.alerted && world.field[cell(this.x,this.y)] > 52) || world.field[cell(this.x, this.y)] < 0) return false;
    const direct = world.walkableLine(this, player);
    const target = direct ? player : world.next(this);
    const dx = target.x - this.x, dy = target.y - this.y;
    // Undo the projection's vertical compression before selecting the camera.
    this.facing = (Math.round(Math.atan2(dx - dy, dx + dy) * 4 / Math.PI) + 8) % 8;
    if (this.kind === "cinder") this.aim = Math.atan2(dy, dx);
    if (direct && range < (this.kind === "cinder" ? CINDER_RANGE : this.kind === "hunter" ? 7 : this.kind === "leaker" ? BURST_RADIUS : this.kind === "brute" ? 1.15 : this.kind === "crawler" ? 0.72 : 0.94)) {
      if (this.cooldown <= 0) {
        this.aim = Math.atan2(dy,dx);
        this.attack = this.windup;
        this.cooldown = this.kind === "cinder" ? 125 : this.kind === "hunter" ? 155 : this.kind === "leaker" ? 150 : this.kind === "brute" ? 96 : 90;
      }
      return false;
    }
    const step = Math.min(1, (this.kind === "hunter" ? 1.35 : this.kind === "cinder" ? 1.05 : this.kind === "brute" ? 0.88 : this.kind === "crawler" ? 0.74 : 0.86) / 60 / (Math.hypot(dx, dy) || 1));
    const x = this.x, y = this.y;
    world.move(this, dx * step, dy * step);
    // The planted foot travels 24 pixels over 60% of the cycle.
    this.phase = (this.phase + Math.hypot(this.x - x, this.y - y) * 64 * Math.SQRT2 * 24 / 40) % 24;
    return false;
  }
}

export function firstHit(list: Zombie[], p: Point, dx: number, dy: number, limit: number) {
  let hit: Zombie | undefined;
  for (const z of list) {
    if (z.hp <= 0) continue;
    const x = z.x - p.x, y = z.y - p.y;
    const along = x * dx + y * dy;
    if (along < 0 || along >= limit || Math.abs(x * dy - y * dx) > (z.kind === "crucible" ? 1.05 : z.kind === "brute" ? 0.58 : z.kind === "cinder" ? 0.54 : 0.39)) continue;
    hit = z;
    limit = along;
  }
  return hit;
}

// Each danger zone locks onto a floor position at the start of the wind-up.
export const CRUCIBLE_HP = 3200;
export type BossWeapon = "laser" | "missiles" | "guns" | "blast";
export class Crucible extends Zombie {
  zones: (Point & { radius: number })[] = [];
  duration = 48;
  laser?: Point;
  nextWeapon = 0;
  weapon: BossWeapon = "laser";
  activeWeapons: BossWeapon[] = ["laser"];
  lock: Point = { x: 0, y: 0 };

  private lockBeam(world: World, dx: number, dy: number) {
    const length = world.ray(this, dx, dy, 16);
    this.laser = {x:this.x + dx * length, y:this.y + dy * length};
  }
  constructor(p: Point) {
    super(p, "crucible");
    this.hp = CRUCIBLE_HP;
  }
  get enraged() { return this.hp <= CRUCIBLE_HP / 2; }
  get windup(): number { return this.duration; }

  update(world: World, player: Point) {
    this.flash--;
    this.cooldown--;
    if (this.stun-- > 0) {
      this.zones = [];
      this.laser = undefined;
      this.activeWeapons = [];
      return false;
    }
    if (this.recovery > 0) {
      if (!--this.recovery) {
        this.zones = [];
        this.laser = undefined;
        this.activeWeapons = [];
      }
      return false;
    }
    if (this.attack > 0) {
      if (--this.attack) return false;
      this.recovery = 24;
      let laserHit = false;
      if (this.laser) {
        const length = distance(this, this.laser) || 1;
        const dx = (this.laser.x-this.x)/length, dy = (this.laser.y-this.y)/length;
        this.lockBeam(world,dx,dy);
        const x = player.x-this.x, y = player.y-this.y;
        const along = x*dx+y*dy;
        laserHit = along >= 0 && along <= distance(this,this.laser) && Math.abs(x*dy-y*dx) < 0.42;
      }
      const zoneHit = this.zones.some(q => distance(q,player) < q.radius &&
        world.walkableLine(q,player));
      return laserHit || zoneHit;
    }
    if (world.field[cell(this.x,this.y)] < 0) return false;
    const clear = world.walkableLine(this,player);
    const target = clear ? player : world.next(this);
    const dx = target.x-this.x, dy = target.y-this.y;
    const range = Math.hypot(dx,dy);
    this.facing = (Math.round(Math.atan2(dx-dy,dx+dy)*4/Math.PI)+8)%8;
    if (clear && range <= 14 && this.cooldown <= 0) {
      const slam = range <= 2.7;
      this.attack = this.duration = this.enraged ? 36 : 48;
      this.cooldown = this.duration + (this.enraged ? 32 : 46);
      const combos: BossWeapon[][] = this.enraged
        ? [
            ["laser", "guns", "missiles"],
            ["missiles", "blast", "guns"],
            ["guns", "blast", "laser"],
            ["laser", "blast", "missiles"],
          ]
        : [
            ["laser", "guns"],
            ["missiles", "blast"],
            ["guns", "blast"],
            ["laser", "blast", "missiles"],
          ];
      const set: BossWeapon[] = slam
        ? (this.enraged ? ["blast", "missiles", "guns"] : ["blast", "missiles"])
        : combos[this.nextWeapon++ % combos.length];
      this.activeWeapons = set;
      this.weapon = set[0];
      this.lock = { x: player.x, y: player.y };
      this.laser = undefined;
      this.zones = [];
      if (set.includes("laser") && range > 0) {
        this.lockBeam(world,dx/range,dy/range);
      }
      if (set.includes("blast")) {
        const center = slam ? this : player;
        this.zones = [{ x:center.x, y:center.y, radius:slam ? 3.1 : 1.65 }];
        const flankCount = slam ? 0 : this.enraged ? 2 : 1;
        if (range > 0) {
          for (let k = 0; k < flankCount; k++) {
            const side = k === 0 ? -1 : 1;
            const x=player.x+side*dy/range*2.4, y=player.y-side*dx/range*2.4;
            if (world.free(x,y)) this.zones.push({x,y,radius:1.45});
          }
        }
      }
      return false;
    }
    if (clear && range < 1.5) return false;
    const step = Math.min(range,(this.enraged ? 2.55 : 1.75)/60);
    if (range) {
      const x=this.x, y=this.y;
      world.move(this,dx*step/range,dy*step/range);
      this.phase=(this.phase+Math.hypot(this.x-x,this.y-y)*31)%24;
    }
    return false;
  }
}
