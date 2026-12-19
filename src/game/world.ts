import map from "./factory.json" with { type: "json" };
export type Point = { x: number; y: number };
export const project = (x: number, y: number) => ({
  x: (x - y) * 64,
  y: (x + y) * 32,
});
export const inverse = (x: number, y: number) => ({
  x: x / 128 + y / 64,
  y: y / 64 - x / 128,
});
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const W = map.width,
  H = map.height;
export const cell = (x: number, y: number) => Math.round(x) + Math.round(y) * W;
export const coords = (i: number) => ({ x: i % W, y: Math.floor(i / W) });
export type Door = Point & {
  axis: "x" | "y";
  area: number;
  label: string;
  locked: boolean;
  tiles: number[];
};
export const SHUTTER_TICKS = 24;
export const layout = JSON.parse(
  map.properties.find((p) => p.name === "layout")!.value,
) as {
  inlets: (Point & {dx:number;dy:number;depth:number;area:number})[];
  centers: number[][];
  areas: [string, number, number, number][];
  zones: number[];
  doors: Door[];
  markings: (Point & { label: string; axis: "x" | "y" })[];
  targets: number[][];
  spawn: number[];
  supplies: number[][];
};
export const rooms = layout.areas.map((a) => a[0]);
export const point = ([x, y]: number[]) => ({ x, y });
export const sector = (p: Point) => layout.zones[cell(p.x, p.y)];
export const theme = (p: Point) => layout.areas[sector(p)][1];
export const CORE = 11;
export const INTAKE = 1;
export const POWER = 9;
export class World {
  tiles = new Uint8Array(W * H).fill(1);
  field = new Int16Array(W * H);
  queue = new Int16Array(W * H);
  target = -1;
  doors = layout.doors.map((d,index) => {
    const sides = new Set<number>([d.area]);
    for (const ti of d.tiles) {
      const q = coords(ti);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const s = layout.zones[cell(q.x + dx, q.y + dy)];
        if (s >= 0) sides.add(s);
      }
    }
    return {
      id: String(index + 1).padStart(2, "0"),
      ...d,
      sides: [...sides],
      sealed: false,
      elapsed: 0,
      away: 0,
      closing: false,
    };
  });
  revision = 0;
  private routeField = new Int16Array(W * H);
  private routeGoal = -1;
  private routeVersion = -1;
  constructor() {
    for (const layer of map.layers)
      layer.data.forEach((id, i) => {
        if (id) this.tiles[i] = id - 1;
      });
  }
  deployed = false;
  unlockCore() {
    const gate = this.doors.find((d) => d.area === CORE)!;
    gate.locked = false;
    gate.elapsed = SHUTTER_TICKS;
    for (const tile of gate.tiles) this.clearTile(tile);
    return gate;
  }
  sealRoom(room: number, sealed: boolean, player?: Point) {
    const changed: typeof this.doors = [];
    for (const d of this.doors) {
      if (!d.sides.includes(room)) continue;
      if (d.sealed === sealed) continue;
      d.sealed = sealed;
      d.away = 0;
      if (sealed && !d.locked && d.elapsed > 0) {
        const onThreshold =
          player && d.tiles.some((i) => distance(player, coords(i)) < 0.9);
        if (!onThreshold) {
          d.closing = true;
          for (const i of d.tiles) this.tiles[i] = 5;
          this.target = -1;
          this.revision++;
        }
      }
      changed.push(d);
    }
    return changed;
  }
  clearTile(index: number) {
    this.tiles[index] = 0;
    this.target = -1;
    this.revision++;
  }
  updateDoors(
    p: Point,
    onStart: (door: Door, action: "doorOpen" | "doorClose") => void,
    occupants: readonly Point[] = [],
    onLocked?: (door: Door) => void,
  ) {
    for (const d of this.doors) {
      if (d.locked || d.sealed) {
        // Finish slamming a newly sealed shutter shut down to red-light lock state.
        if (d.sealed && d.elapsed > 0) {
          const onThreshold = d.tiles.some((i) => distance(p, coords(i)) < 0.9);
          if (!onThreshold) {
            if (!d.closing) {
              d.closing = true;
              for (const i of d.tiles) this.tiles[i] = 5;
              this.target = -1;
              this.revision++;
            }
            if (--d.elapsed === 0) d.closing = false;
          }
          continue;
        }
        if (onLocked) {
          const nearLocked = d.tiles.some((i) => {
            const q = coords(i),
              len = distance(p, q);
            if (len > 2.65) return false;
            const dx = (q.x - p.x) / (len || 1),
              dy = (q.y - p.y) / (len || 1);
            const hit = this.ray(p, dx, dy, len) + 0.001;
            return d.tiles.includes(cell(p.x + dx * hit, p.y + dy * hit));
          });
          if (nearLocked) {
            if (d.away <= 0) {
              onLocked(d);
              d.away = 90;
            } else d.away--;
          } else d.away = 0;
        }
        continue;
      }
      if (d.area === CORE && d.elapsed === SHUTTER_TICKS)
        continue;
      if (d.elapsed === SHUTTER_TICKS) {
        const occupied = d.tiles.some((i) => {
          const q = coords(i);
          return (
            distance(p, q) <= 4 ||
            occupants.some(
              (b) => Math.abs(b.x - q.x) < 0.95 && Math.abs(b.y - q.y) < 0.95,
            )
          );
        });
        d.away = occupied ? 0 : d.away + 1;
        if (d.away < 30) continue;
        d.away = 0;
        d.closing = true;
        for (const i of d.tiles) this.tiles[i] = 5;
        this.target = -1;
        this.revision++;
        onStart(d, "doorClose");
        d.elapsed--;
        continue;
      }
      if (!d.elapsed || d.closing) {
        // Only the player can trip the sensor, and only from an unobstructed approach.
        const visible = d.tiles.some((i) => {
          const q = coords(i),
            len = distance(p, q);
          if (len > 2.65) return false;
          const dx = (q.x - p.x) / (len || 1),
            dy = (q.y - p.y) / (len || 1);
          const hit = this.ray(p, dx, dy, len) + 0.001;
          return d.tiles.includes(cell(p.x + dx * hit, p.y + dy * hit));
        });
        if (!visible) {
          if (d.closing && --d.elapsed === 0) d.closing = false;
          continue;
        }
        d.closing = false;
        onStart(d, "doorOpen");
      }
      if (++d.elapsed === SHUTTER_TICKS) {
        for (const i of d.tiles) this.clearTile(i);
        if (d === this.doors[0]) this.deployed = true;
      }
    }
  }
  // Navigation for the gold marker can plan through a proximity door.
  // Bullets and physical movement use the live grid until its last opening frame.
  private planFrom(goal: Point) {
    const start = cell(goal.x, goal.y);
    if (this.routeGoal !== start || this.routeVersion !== this.revision) {
      this.routeGoal = start;
      this.routeVersion = this.revision;
      const planned = this.tiles.slice();
      for (const d of this.doors)
        if (!d.locked) for (const i of d.tiles) planned[i] = 0;
      this.flood(start, this.routeField, planned);
    }
    return this.routeField;
  }
  reachable(p: Point, goal: Point) {
    return this.planFrom(goal)[cell(p.x, p.y)] >= 0;
  }
  closestReachable<T extends Point>(p: Point, choices: Iterable<T>) {
    const field = this.planFrom(p);
    let closest: T | undefined,
      best = Infinity;
    for (const q of choices) {
      const cost = field[cell(q.x, q.y)];
      if (cost >= 0 && cost < best) {
        closest = q;
        best = cost;
      }
    }
    return closest;
  }
  route(p: Point, goal: Point, limit = Infinity) {
    this.planFrom(goal);
    const path: Point[] = [];
    let i = cell(p.x, p.y);
    while (this.routeField[i] > 0 && path.length < limit) {
      const next = this.downhill(i, this.routeField);
      if (next === i) break;
      path.push(coords(next));
      i = next;
    }
    return path;
  }
  walkableLine(p: Point, q: Point) {
    const n = Math.ceil(distance(p, q) * 10);
    for (let j = 1; j <= n; j++)
      if (!this.free(p.x + ((q.x - p.x) * j) / n, p.y + ((q.y - p.y) * j) / n))
        return false;
    return true;
  }
  // Use the actual threshold on the shortest route, including open shutters.
  // Once standing in a doorway, lead through it instead of pointing sideways.
  stage(p: Point, goal: Point) {
    const path = this.route(p, goal);
    const here = cell(p.x,p.y);
    for (let i=0;i<path.length;i++) {
      const tile = path[i], id = cell(tile.x,tile.y);
      const door = this.doors.find(d=>d.tiles.includes(id));
      if (door && !door.tiles.includes(here)) {
        return { path:path.slice(0,i+1), target:tile, door };
      }
    }
    return { path, target:goal, door:undefined };
  }

  waypoint(p: Point, goal: Point, stage = this.stage(p,goal)) {
    const {path,target,door}=stage;
    if (!path.length) return cell(p.x,p.y)===cell(goal.x,goal.y) ? goal : p;
    // Look ahead only as far as the player's collision circle can travel.
    // A closed threshold is a valid bearing if the approach is unobstructed.
    for (let i=Math.min(path.length,14)-1;i>=0;i--) {
      const q=i===path.length-1 ? target : path[i];
      if (this.walkableLine(p,q)) return q;
      if (door && q===target && !door.locked && this.tiles[cell(q.x,q.y)]===5) {
        const len=distance(p,q);
        const dx=(q.x-p.x)/len,dy=(q.y-p.y)/len;
        const stop=Math.max(0,len-0.86);
        const hit=this.ray(p,dx,dy,len)+.001;
        if (len<=2.65 && this.walkableLine(p,{x:p.x+dx*stop,y:p.y+dy*stop}) &&
            door.tiles.includes(cell(p.x+dx*hit,
                                      p.y+dy*hit))) return q;
      }
    }
    return coords(cell(p.x,p.y));
  }
  free(x: number, y: number, r = 0.27) {
    for (let i = Math.round(x - r); i <= Math.round(x + r); i++)
      for (let j = Math.round(y - r); j <= Math.round(y + r); j++)
        if (
          this.tiles[cell(i, j)] !== 0 &&
          Math.hypot(
            Math.max(0, Math.abs(i - x) - 0.5),
            Math.max(0, Math.abs(j - y) - 0.5),
          ) < r
        )
          return false;
    return true;
  }
  move(p: Point, x: number, y: number, r = 0.27) {
    if (this.free(p.x + x, p.y, r)) p.x += x;
    if (this.free(p.x, p.y + y, r)) p.y += y;
  }
  navigate(p: Point) {
    let start = cell(p.x, p.y);
    if (this.target === start) return;
    this.target = start;
    this.flood(start, this.field, this.tiles);
  }
  private flood(start: number, field: Int16Array, tiles: Uint8Array) {
    field.fill(-1);
    field[start] = 0;
    this.queue[0] = start;
    let end = 1;
    for (let i = 0; i < end; i++) {
      const t = this.queue[i];
      for (const n of [t + 1, t - 1, t + W, t - W])
        if (!tiles[n] && field[n] < 0) {
          field[n] = field[t] + 1;
          this.queue[end++] = n;
        }
    }
  }
  next(p: Point) {
    return coords(this.downhill(cell(p.x, p.y), this.field));
  }
  private downhill(i: number, field: Int16Array) {
    let best = i;
    for (const n of [i - 1, i + 1, i - W, i + W])
      if (field[n] >= 0 && field[n] < field[best]) best = n;
    return best;
  }
  // Grid boundary traversal returns distance to the first solid tile.
  ray(
    p: Point,
    dx: number,
    dy: number,
    range: number,
    mode: "solid" | "light" = "solid",
  ) {
    let i = cell(p.x, p.y),
      t = 0;
    const sx = dx > 0 ? 1 : -1,
      sy = dy > 0 ? 1 : -1;
    let tx = dx ? (Math.round(p.x) + sx * 0.5 - p.x) / dx : Infinity;
    let ty = dy ? (Math.round(p.y) + sy * 0.5 - p.y) / dy : Infinity;
    while (t < range) {
      if (tx < ty) {
        t = tx;
        tx += Math.abs(1 / dx);
        i += sx;
      } else {
        t = ty;
        ty += Math.abs(1 / dy);
        i += sy * W;
      }
      const tile = this.tiles[i];
      // Equipment blocks shots and movement, but only walls and shutters block light.
      if (mode === "light" ? tile === 1 || tile === 5 : tile)
        return Math.min(t, range);
    }
    return range;
  }
}
