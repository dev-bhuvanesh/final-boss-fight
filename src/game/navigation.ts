import { project, distance, type Point, type World } from "./world.ts";

// HUD coordinates use the same 1280 × 720 fit as the game camera.
export function edgePosition(origin: Point, delta: Point) {
  const { x, y } = origin;
  const tx = delta.x ? ((delta.x > 0 ? 1265 : 15) - x) / delta.x : Infinity;
  const ty = delta.y ? ((delta.y > 0 ? 705 : 15) - y) / delta.y : Infinity;
  const k = Math.min(tx, ty);
  return {
    x: x + k * delta.x,
    y: y + k * delta.y,
    side: tx < ty,
    angle: Math.atan2(delta.y, delta.x),
  };
}

export class Guidance {
  sample(world: World, p: Point, goal: Point, origin: Point, _dt: number) {
    const stage = world.stage(p,goal);
    const next = world.waypoint(p,goal,stage);
    if (distance(p,next)<0.035) return;
    const edge = edgePosition(origin,project(next.x-p.x,next.y-p.y));
    // Match the bearing and distance to the same stage, even during door motion.
    let meters=distance(p,next);
    const i=stage.path.indexOf(next);
    if (next!==stage.target && i>=0) meters+=stage.path.length-1-i;
    return {...edge,next,door:!!stage.door,threshold:stage.door,
      target:stage.target,meters:Math.max(1,Math.ceil(meters))};
  }
}
