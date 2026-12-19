import { type Model } from "./model";
import {
  coords,
  layout,
  sector,
  rooms,
  point,
  SHUTTER_TICKS,
  type Point,
  W,
  H,
} from "./world";

const number = (i: number) => String(i + 1).padStart(2, "0");
export function showFacility(
  g: Model,
  overlay: HTMLElement,
  close: () => void,
) {
  const current = sector(g.player);
  const objective = g.destination;
  const task = !g.world.deployed
    ? "Approach the automatic door"
    : g.mission + " / 6 · " + g.missionName + " · " + g.objective;
  overlay.innerHTML = `<section id="blueprint" role="dialog" aria-label="Facility map">
    <div class="hazard-strip"></div>
    <header>
      <div class="bp-title"><b>SECTOR MAP</b><span>STAGE 0${g.mission} / 06</span></div>
      <div id="map-task">${task}</div>
      <button id="close-map" class="gbtn gbtn-secondary" type="button">CLOSE ×</button>
    </header>
    <div id="plan"><canvas width="890" height="504" aria-label="Floor plan"></canvas>
    <aside><small>SECTORS</small>${rooms.map((name, i) => `<div class="${current === i ? "here" : ""}"><b>${number(i)}</b>${name}</div>`).join("")}</aside></div>
    <footer><span class="lg-you">● YOU</span><span class="lg-obj" style="color:${g.markerColor}">◆ TARGET</span><span class="lg-auto">▰ DOOR</span><span class="lg-lock">▰ LOCKED</span><span class="lg-open">▰ OPEN</span><span class="lg-sup">◆ SUPPLY</span><span style="color:#5aff9b">✚ MEDKIT</span></footer>
  </section>`;
  const closeBtn = overlay.querySelector<HTMLButtonElement>("button")!;
  let closed = false;
  const finish = () => {
    if (closed) return;
    closed = true;
    close();
  };
  closeBtn.onpointerdown = (e) => {
    e.preventDefault();
    finish();
  };
  closeBtn.onclick = finish;
  const c = overlay.querySelector("canvas")!.getContext("2d")!;
  const scale = 4.8;
  function project(p: Point) {
    const x = p.x - (W - 1) / 2,
      y = p.y - (H - 1) / 2;
    return { x: 445 + scale * (x - y), y: 252 + scale * (x + y) * 0.54 };
  }
  const poly = (p: Point, color: string, size: number) => {
    const { x, y } = project(p);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - size, y);
    c.lineTo(x, y - size * 0.54);
    c.lineTo(x + size, y);
    c.lineTo(x, y + size * 0.54);
    c.fill();
  };
  for (const [i, v] of g.world.tiles.entries()) {
    const p = coords(i);
    if (v === 1) continue;
    const floor = sector(p) === current ? "#488c80" : "#425656";
    poly(p, v === 0 || v === 5 ? floor : "#253534", scale + 0.67);
  }
  {
    for (const room of [2, 12])
      poly(point(layout.centers[room]), "#56baff", 14);
    for (const d of g.drops) {
      if (d.kind === 5 || d.kind === 7) poly(d, "#56baff", 5);
      else if (d.kind === 9) {
        const q = project(d);
        c.fillStyle = "#5aff9b";
        c.fillRect(q.x - 1.5, q.y - 4.5, 3, 9);
        c.fillRect(q.x - 4.5, q.y - 1.5, 9, 3);
      }
    }
  }
  if (objective) {
    c.strokeStyle = "#ffcf6f";
    c.lineWidth = 2.3;
    c.setLineDash([5, 4]);
    c.beginPath();
    for (const q of [g.player, ...g.world.route(g.player, objective)]) {
      const p = project(q);
      c.lineTo(p.x, p.y);
    }
    c.stroke();
    c.setLineDash([]);
  }
  for (const d of g.world.doors) {
    const color = d.locked || d.sealed
      ? "#ff765e"
      : d.elapsed === SHUTTER_TICKS
        ? "#90d59a"
        : "#e7c18e";
    for (const t of d.tiles) poly(coords(t), color, scale + 0.45);
  }
  c.font = "bold 14px monospace";
  c.textAlign = "center";
  c.textBaseline = "middle";
  layout.centers.forEach((center, i) => {
    const p = point(center);
    const { x, y } = project(p);
    const py = y - 21;
    c.fillStyle = i === current ? "#a4f4db" : "#111e20";
    c.fillRect(x - 14, py - 10, 28, 20);
    c.fillStyle = i === current ? "#0c201a" : "#ede9ce";
    c.fillText(number(i), x, py + 0.5);
  });
  if (objective) {
    const stage = g.world.stage(g.player,objective);
    if (stage.door) {
      const gate = project(stage.target);
      c.strokeStyle="#fff3a4";
      c.lineWidth=3;
      c.beginPath(); c.arc(gate.x,gate.y,9,0,Math.PI*2); c.stroke();
      c.fillStyle="#111e20";
      c.fillRect(gate.x-30,gate.y+11,60,18);
      c.fillStyle="#fff3a4";
      c.fillText("DOOR "+stage.door.id,gate.x,gate.y+20);
    }
    const { x, y } = project(g.objectiveMarker);
    c.fillStyle = g.markerColor;
    c.strokeStyle = "#20201a";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y - 9);
    c.lineTo(x + 9, y);
    c.lineTo(x, y + 9);
    c.lineTo(x - 9, y);
    c.closePath();
    c.fill();
    c.stroke();
  }
  const player = project(g.player);
  c.fillStyle = "#81ffe5";
  c.strokeStyle = "#132322";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(player.x, player.y, 7, 0, Math.PI * 2);
  c.fill();
  c.stroke();
}
