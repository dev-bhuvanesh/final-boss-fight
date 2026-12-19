import { Horde } from "./horde.ts";
import { Ordnance } from "./ordnance.ts";
import { Zombie, Crucible, firstHit } from "./zombie.ts";
import {
  World,
  CORE,
  POWER,
  layout,
  point,
  cell,
  sector,
  inverse,
  distance,
  type Point,
  W,
} from "./world.ts";
import { BLAST_RADIUS, weapons, type Effect } from "./combat.ts";
export interface Input {
  mx: number;
  my: number;
  angle: number;
  aimRange?: number;
  manualAim?: boolean;
  shoot: boolean;
  sprint: boolean;
  use: boolean;
  reload: boolean;
  weapon: number;
}
export const missions = [
  "Deployment",
  "System Access",
  "Research Facility",
  "Blackout",
  "Control Gallery",
  "Final Core",
];
const terminal = { x: 19, y: 26 },
  generator = { x: 65, y: 63 },
  shutdown = { x: 17, y: 55 };
const coreEntry = { x: 36, y: 60 },
  storage = point(layout.centers[4]),
  replication = point(layout.centers[5]);
const tunnels = point(layout.centers[8]);
export const targets = layout.targets.map(point);
const capacity = [216, 48, 24, 24];
export class Model {
  world: World;
  player = point(layout.spawn);
  crucible?: Crucible;
  ordnance = new Ordnance();
  horde = new Horde();
  fallen: Zombie[] = [];
  zombies: Zombie[] = [];
  hp = 100;
  armor = 50;
  ammo = [36, 8, 6, 6];
  reserve = [...capacity];
  caches = 0;
  incoming = 0;
  running = false;
  weapon = 3;
  heading = -Math.PI / 4;
  forward = this.heading;
  releaseFire() {
    this.heading = this.forward;
  }
  reload = 0;
  cool = 0;
  tick = 0;
  hurt = 0;
  parts = 0;
  mission = 1;
  private outageRemaining = 6 + Math.random() * 12;
  private previousPosition?: Point;
  private branch = storage;
  get missionName() {
    return missions[this.mission - 1];
  }
  status = "ready";
  cellsDestroyed = 0;
  private inspected = false;
  drops: (Point & { kind: number; research?: boolean })[] = [];
  effect: Effect = () => {};
  constructor() {
    this.world = new World();
    for (const supply of layout.supplies)
      this.drops.push({ ...point(supply), kind: 6 });
  }
  get blackout() {
    return this.mission === 4;
  }
  get objective() {
    return [
      "Leave the deployment bay",
      "Access the terminal",
      this.inspected
        ? "Reach the service tunnels"
        : "Enter storage or replication",
      "Restore generator power",
      "Reach the core entrance",
      this.crucible ? "Defeat Crucible" : "Disable the foundry",
    ][this.mission - 1];
  }
  get goal(): Point {
    return [
      this.world.doors[0],
      terminal,
      this.inspected ? tunnels : this.branch,
      generator,
      coreEntry,
      this.crucible ?? shutdown,
    ][this.mission - 1];
  }
  get destination() {
    return this.goal;
  }
  get objectiveMarker() {
    return this.mission===2 ? targets[0] : this.mission===4 ? targets[1]
      : this.mission===6 && !this.crucible ? targets[2] : this.destination;
  }
  get routeName() {
    const branch = this.branch === storage ? "STORAGE" : "REPLICATION";
    return ["BAY", "TERMINAL", this.inspected ? "TUNNELS" : branch,
      "GENERATOR", "CORE", this.crucible ? "CRUCIBLE" : "SHUTDOWN"][this.mission-1];
  }
  get markerColor() {
    return this.mission === 1 || this.mission === 5
      ? "#f4fbff"
      : this.mission === 3
        ? "#ffcb50"
        : "#61f5a3";
  }
  get nearby() {
    if (this.crucible) return false;
    const device =
      this.mission === 2
        ? targets[0]
        : this.mission === 4
          ? targets[1]
          : this.mission === 6
            ? targets[2]
            : undefined;
    return !!device && distance(this.player, device) < 1.45;
  }
  private advanceCampaign() {
    const room = sector(this.player);
    if (this.mission === 1 && this.world.deployed) this.mission = 2;
    if (this.mission === 3) {
      // Follow a deliberate move toward either freight exit without
      // flipping the destination as the player strafes near the junction.
      if (!this.inspected && room === 3) {
        if (this.player.x >= 54 && this.player.y < 24)
          this.branch = replication;
        else if (this.player.x < 49 || this.player.y >= 27)
          this.branch = storage;
      }
      if (!this.inspected && [4, 5, 6, 7, 8, 9].includes(room)) {
        this.inspected = true;
      }
      if (this.inspected) {
        if (this.previousPosition)
          this.outageRemaining -= distance(this.player, this.previousPosition);
        this.previousPosition = { ...this.player };
        if (this.outageRemaining <= 0 || room === 8 || room === POWER) {
          this.mission = 4;
          this.effect("powerOut", this.player);
        }
      }
    }
    if (
      this.mission === 5 &&
      (distance(this.player, coreEntry) < 1.45 || room === CORE)
    ) {
      this.mission = 6;
      this.crucible = new Crucible(point(layout.centers[CORE]));
      this.zombies.push(this.crucible);
    }
  }
  revive() {
    this.hp = 100;
    this.armor = 50;
    this.hurt = 120;
    this.reload = 0;
    this.cool = 0;
    this.status = "live";
    // Clear active enemy ordnance so the player never takes spawn-frame hits.
    this.ordnance.rounds = [];
    // Nudge non-boss enemies back slightly so the player has breathing room on revive.
    const p = this.player;
    for (const z of this.zombies) {
      if (z instanceof Crucible) {
        z.zones = [];
        z.laser = undefined;
        z.attack = 0;
        z.cooldown = Math.max(z.cooldown, 45);
        continue;
      }
      const d = distance(p, z);
      if (d < 2.2) {
        const dx = d > 0.01 ? (z.x - p.x) / d : 1;
        const dy = d > 0.01 ? (z.y - p.y) / d : 0;
        this.world.move(z, dx * (2.2 - d), dy * (2.2 - d));
        z.attack = 0;
        z.cooldown = Math.max(z.cooldown, 45);
      }
    }
    // Ensure at least one loaded magazine if the player died completely dry.
    const totalAmmo = this.ammo.reduce((a, b) => a + b, 0) + this.reserve.reduce((a, b) => a + b, 0);
    if (totalAmmo === 0) {
      this.ammo[3] = weapons[3].size;
      this.reserve[3] = 12;
      this.weapon = 3;
    } else if (this.ammo[this.weapon] === 0) {
      const w = weapons[this.weapon];
      if (this.reserve[this.weapon] > 0) {
        const n = Math.min(w.size, this.reserve[this.weapon]);
        this.ammo[this.weapon] = n;
        this.reserve[this.weapon] -= n;
      } else {
        const loaded = this.ammo.findIndex((n) => n > 0);
        if (loaded >= 0) this.weapon = loaded;
      }
    }
  }
  interact() {
    if (!this.nearby) return;
    this.effect("use", this.player);
    if (this.mission === 6) {
      this.status = "won";
      this.effect("victory", this.player);
      return;
    }
    this.hp = 100;
    this.armor = 50;
    if (this.mission === 2) {
      this.mission = 3;
    } else {
      this.mission = 5;
      this.effect("doorUnlock", this.world.unlockCore());
      this.drops.push({ x: 38, y: 60, kind: 5 });
    }
  }
  damage(n: number, source: Point = this.player) {
    if (this.hurt > 0) return;

    this.hurt = 21;
    const dx = source.x - this.player.x,
      dy = source.y - this.player.y;
    this.incoming = Math.atan2(dx + dy, 2 * (dx - dy));
    this.effect("hurt", this.player);
    this.hp = Math.max(0, this.hp - Math.max(0, n - this.armor));
    this.armor = Math.max(0, this.armor - n);
    if (!this.hp) {
      this.status = "lost";
      this.effect("defeat", this.player);
    }
  }
  step(input: Input) {
    if (this.status !== "live") return;
    this.tick++;
    this.world.updateDoors(
      this.player,
      (d, action) => this.effect(action, d),
      this.zombies,
      (d) => this.effect("doorLocked", d),
    );
    this.advanceCampaign();
    const p = this.player;
    this.cool--;
    this.hurt--;
    if (
      input.weapon !== this.weapon &&
      (this.ammo[input.weapon] > 0 || this.reserve[input.weapon] > 0)
    ) {
      this.weapon = input.weapon;
      this.reload = 0;
      this.effect("weaponSwitch", this.player);
    }
    if (!this.ammo[this.weapon] && !this.reserve[this.weapon]) {
      const loaded = this.ammo.findIndex(rounds => rounds > 0);
      const spare = this.reserve.findIndex(rounds => rounds > 0);
      this.weapon = loaded >= 0 ? loaded : Math.max(0, spare);
      this.reload = 0;
    }
    const slot = this.weapon,
      w = weapons[slot];
    if (this.reload > 0 && !--this.reload) {
      const loaded = Math.min(w.size - this.ammo[slot], this.reserve[slot]);
      this.ammo[slot] += loaded;
      this.reserve[slot] -= loaded;
      this.effect("loaded", p);
    }
    if (
      (input.reload || !this.ammo[this.weapon]) &&
      !this.reload &&
      this.reserve[slot] > 0 &&
      this.ammo[slot] < w.size
    )
      this.reload = w.reload;
    if (input.use) {
      this.interact();
      if (this.status !== "live") return;
    }
    const run = (this.running = !!(
      input.sprint &&
      (input.mx || input.my)
    ));
    const v = inverse(input.mx, input.my);
    if (v.x || v.y) this.forward = Math.atan2(v.y, v.x);
    const speed =
      (run ? 4.9 : 3.25) /
      60 /
      (Math.hypot(v.x, v.y) || 1);
    this.world.move(p, v.x * speed, v.y * speed);
    const isFiringHeld = input.shoot;
    if (!isFiringHeld) {
      this.releaseFire();
      if (input.manualAim) this.heading = input.angle;
    } else {
      this.heading = input.manualAim === false ? this.forward : input.angle;
    }
    if (
      isFiringHeld &&
      !this.reload &&
      this.cool <= 0 &&
      this.ammo[this.weapon]
    ) {
      this.cool = w.delay;
      this.ammo[this.weapon]--;
      for (let i = 0; i < w.pellets; i++) {
        const a =
          this.heading + w.spread * ((i + Math.random()) / w.pellets - 0.5);
        const dx = Math.cos(a),
          dy = Math.sin(a);
        const maxRange = slot === 3 ? Math.min(w.range, input.aimRange ?? Infinity) : w.range;
        const range = this.world.ray(p, dx, dy, maxRange);
        const hit = firstHit(this.zombies, p, dx, dy, range);
        if (slot===3) {
          // Keep the explosion on the near side of cover, even at a tile boundary.
          const travel=Math.max(0,range-.01);
          const blast=hit ? {x:hit.x,y:hit.y} : {x:p.x+dx*travel,y:p.y+dy*travel};
          this.effect("blastShot",p,blast);
          this.effect("blastImpact",blast);
          for(const z of this.zombies) {
            const r=distance(blast,z);
            if(r>BLAST_RADIUS || z.hp<=0) continue;
            if(r && this.world.ray(blast,(z.x-blast.x)/r,(z.y-blast.y)/r,r)<r) continue;
            z.hp-=Math.round(w.damage*(1-.65*r/BLAST_RADIUS));
            z.flash=5;
          }
          if(hit || range===maxRange) continue;
        } else if (hit) {
          let dmg = w.damage;
          if (hit.kind === "cinder" && hit.stun <= 0) {
            // Directional front riot shield (0.5x) vs glowing rear twin slag tanks (1.75x)
            const align = Math.cos(Math.atan2(p.y - hit.y, p.x - hit.x) - hit.aim);
            if (align > 0.42) {
              dmg = Math.ceil(dmg * 0.5);
              this.effect("cinderShield", hit);
            } else if (align < -0.45) {
              dmg = Math.round(dmg * 1.75);
              this.effect("cinderCrit", hit);
            }
          }
          hit.hp -= dmg;
          hit.flash = 5;
          this.effect(["fire", "scatter", "rail"][slot], p, hit);
          continue;
        }
        const end = { x: p.x + dx * range, y: p.y + dy * range };
        if(slot!==3) this.effect(["fire", "scatter", "rail"][slot], p, end);
        const index = cell(
          end.x + Math.cos(a) * 0.001,
          end.y + Math.sin(a) * 0.001,
        );
        const research = [7, 8, 10].includes(this.world.tiles[index]);
        if (research || [2, 14].includes(this.world.tiles[index])) {
          const cache = this.world.tiles[index] === 14;
          this.world.clearTile(index);
          this.cellsDestroyed++;
          const center = { x: index % W, y: Math.floor(index / W) };
          this.effect(cache ? "cacheOpen" : "break", center);
          this.drops.push({ ...center, kind: cache ? 7 : 6, research });
        } else if (this.world.tiles[index] === 12) {
          this.cellsDestroyed++;
          this.world.clearTile(index);
          const center = { x: index % W, y: Math.floor(index / W) };
          if (slot!==3) this.effect("detonate", center);
          for (const z of this.zombies)
            if (distance(z, center) < 2.4) z.hp -= 80;
          if (distance(p, center) < 2.4) this.damage(18, center);
        }
      }
    }
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      if (++this.fallen[i].deathAge >= 180) this.fallen.splice(i, 1);
    }
    this.world.navigate(p);
    this.horde.update(
      this.world,
      p,
      this.zombies,
      this.tick,
      this.mission,
      (d) => this.effect("doorClose", d),
      (d) => this.effect("doorUnlock", d),
    );
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.hp <= 0) {
        this.zombies.splice(i, 1);
        z.deathAge = 0;
        if (z === this.crucible) {
          this.crucible = undefined;
          this.ordnance.rounds = this.ordnance.rounds.filter(r => r.radius && r.age > 0);
          this.effect("crucibleDeath", z);
          this.effect("detonate", z);
        } else {
          this.effect(z.kind + "Death", z);
          if (z.kind === "cinder") {
            // Pressurized rear slag tanks detonate on death (blocked by solid walls)!
            this.effect("detonate", z);
            for (const other of this.zombies)
              if (other !== z && other.hp > 0 && distance(other, z) < 2.2 && this.world.walkableLine(z, other))
                other.hp -= 65;
            if (distance(p, z) < 2.2 && this.world.walkableLine(z, p)) this.damage(16, z);
          }
        }
        z.flash = z.stun = z.attack = z.recovery = 0;
        this.fallen.push(z);
        const heavy = z.kind === "brute" || z.kind === "cinder";
        const roll = Math.random();
        if (heavy) {
          this.drops.push({ x: z.x, y: z.y, kind: 6 });
          if (roll < 0.2) this.drops.push({ x: z.x + 0.28, y: z.y - 0.22, kind: 9 });
        } else if (z.kind !== "crucible") {
          // Regular enemies drop at most 1 item: 8% Medkit, 35% ammo, 57% nothing.
          if (roll < 0.08) this.drops.push({ x: z.x, y: z.y, kind: 9 });
          else if (roll < 0.43) this.drops.push({ x: z.x, y: z.y, kind: 3 });
        }
      } else if (z instanceof Crucible) {
        const hit = z.update(this.world, p);
        if (z.attack === z.duration) this.effect("crucibleWindup", z);
        this.ordnance.fire(z,this.world,p,this.effect);
        if (z.recovery === 24) {
          if (z.laser) this.effect("crucibleLaser", z, z.laser);
          for (const q of z.zones) this.effect("detonate", q);
          if (hit) this.damage(z.enraged ? 52 : 38, z);
          if (!this.hp) return;
        }
      } else {
        const hit = z.update(this.world, p);
        // Cue from simulation transitions so misses still sound.
        if (z.attack === z.windup) this.effect(z.kind + "Windup", z);
        if (z.kind === "hunter" && z.recovery > 0 && z.recovery % 8 === 0) {
          const angle = z.aim + (z.recovery / 8 - 2) * 0.045;
          this.ordnance.rounds.push({
            origin: {x:z.x,y:z.y},
            target: {x:z.x+12*Math.cos(angle),y:z.y+12*Math.sin(angle)},
            age:0, duration:60, radius:0, damage:7, hunter:true,
          });
          this.effect("hunterStrike", z);
        } else if (z.recovery === 24) {
          this.effect(z.kind + "Strike", z);
          if (z.kind === "cinder") {
            const reach = Math.min(4.2, this.world.ray(z, Math.cos(z.aim), Math.sin(z.aim), 4.2));
            this.effect("cinderJet", z, { x: z.x + Math.cos(z.aim) * reach, y: z.y + Math.sin(z.aim) * reach });
          }
        }
        if (!hit) continue;
        this.damage(z.kind === "cinder" ? 28 : z.kind === "leaker" ? 16 : z.kind === "brute" ? 42 : z.kind === "crawler" ? 9 : 12, z);
        if (this.hp <= 0) return;
      }
    }
    this.ordnance.step(this.world,p,this.effect,(n,source)=>this.damage(n,source));
    if (!this.hp) return;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (distance(p, d) < 1.55) {
        // Leave Medkits on the ground while already at full HP so they aren't wasted.
        if (d.kind === 9) {
          if (this.hp >= 100) continue;
          this.hp = Math.min(100, this.hp + 35);
          this.drops.splice(i, 1);
          this.effect("medkit", d);
          continue;
        }
        this.parts++;
        if (d.kind === 7) {
          this.caches++;
          this.parts += 3;
        }
        const amounts = d.research
          ? [18, 4, 2]
          : d.kind === 7
            ? [126, 28, 14]
            : d.kind === 6 || d.kind === 5
              ? [84, 18, 9]
              : d.kind === 3
                ? [30, 0, 0]
                : d.kind === 4
                  ? [0, 6, 0]
                  : d.kind === 8
                    ? [0, 0, 4]
                    : [4, 1, 0];
        const shells = d.research ? 1 : d.kind===7 ? 6 : d.kind===6 || d.kind===5 ? 3 : 0;
        this.reserve[3]=Math.min(capacity[3],this.reserve[3]+shells);
        amounts.forEach(
          (n, k) =>
            (this.reserve[k] = Math.min(capacity[k], this.reserve[k] + n)),
        );
        if (d.kind === 5) {
          this.hp = 100;
          this.armor = 50;
        }
        if (d.kind === 0) this.hp = Math.min(100, this.hp + 20);
        if (d.kind === 1) this.armor = Math.min(50, this.armor + 15);
        this.drops.splice(i, 1);
        this.effect("pickup", d);
      }
    }
  }
}
