import { distance, type Point, type World } from "./world.ts";
import type { Effect } from "./combat.ts";
import type { Crucible } from "./zombie.ts";

export type Round = {
  origin: Point;
  target: Point;
  age: number;
  duration: number;
  radius: number;
  damage: number;
  hunter?: boolean;
};

export function position(round: Round, age = round.age): Point {
  const t = Math.min(1, Math.max(0, age / round.duration));
  return {
    x: round.origin.x + (round.target.x - round.origin.x) * t,
    y: round.origin.y + (round.target.y - round.origin.y) * t,
  };
}

// Missiles arc over equipment to a fixed landing point. Bullets use live cover.
export class Ordnance {
  rounds: Round[] = [];

  fire(boss: Crucible, world: World, player: Point, effect: Effect) {
    const origin = {x:boss.x,y:boss.y};
    if (boss.activeWeapons.includes("missiles") && boss.recovery === 24) {
      const {x,y} = boss.lock;
      const angle = Math.atan2(y-boss.y,x-boss.x);
      const count = boss.enraged ? 6 : 4;
      for (let i=0;i<count;i++) {
        const a = angle + Math.PI/2 + (i-1)*2*Math.PI/(count-1);
        const flank = {x:x+2.25*Math.cos(a),y:y+2.25*Math.sin(a)};
        const target = i && world.free(flank.x,flank.y) && world.walkableLine(boss.lock,flank)
          ? flank : {x,y};
        this.rounds.push({origin,target,age:-i*4,duration:44,radius:1.55,damage:38});
      }
    }
    if (!boss.activeWeapons.includes("guns") || !boss.recovery ||
        (24-boss.recovery) % (boss.enraged ? 2 : 3)) return;
    const a = Math.atan2(player.y-boss.y,player.x-boss.x);
    const offset = Math.sin(boss.recovery*2.4)*0.045;
    const target = {x:boss.x+16*Math.cos(a+offset),y:boss.y+16*Math.sin(a+offset)};
    this.rounds.push({origin,target,age:0,duration:50,radius:0,damage:13});
    effect("cannon",origin);
  }

  step(world: World, player: Point, effect: Effect, hurt: (amount:number, source:Point)=>void) {
    for(let i=this.rounds.length-1;i>=0;i--){
      const round=this.rounds[i];
      if(round.age++<0) continue;
      if(round.radius){
        if(round.age===1) effect("missile",round.origin);
        if(round.age<round.duration) continue;
        effect("detonate",round.target);
        if(distance(player,round.target)<round.radius && world.walkableLine(round.target,player))
          hurt(round.damage,round.target);
      } else {
        const p=position(round),prev=position(round,round.age-1);
        const angle=Math.atan2(p.y-prev.y,p.x-prev.x),step=distance(prev,p);
        if(world.ray(prev,Math.cos(angle),Math.sin(angle),step)<step) effect("spark",prev);
        else if(distance(p,player)<0.36) hurt(round.damage,round.origin);
        else if(round.age<round.duration) continue;
      }
      this.rounds.splice(i,1);
    }
  }
}
