import { rotateRequired } from "./orientation";
import { CRUCIBLE_HP } from "./zombie";
import { read } from "./platform";
import { Model } from "./model";
import { illuminated } from "./light";
import {
  rooms,
  sector,
  coords,
  project,
  W,
  H,
  SHUTTER_TICKS,
  type Point,
  type World,
} from "./world";
import { weapons } from "./combat";
const by = (s: string) => document.getElementById(s)!;
const icon = (path: string) =>
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="' +
  path +
  '"/></svg>';
const needsSticks = () => navigator.maxTouchPoints > 0 ||
  matchMedia("(any-pointer: coarse), (max-width: 600px), (max-height: 500px), (orientation: portrait) and (max-width: 1024px)").matches;
export let touch = needsSticks();
let stopResize: (() => void) | undefined;
// Display order: Blast cannon first (key 1), then Pulse (2), Scatter (3), Arc laser (4).
export const SLOT_ORDER = [3, 0, 1, 2] as const;
const SLOT_ART = ["pulse", "scatter", "rail", "blast"] as const;

const RADAR_W = 228;
const RADAR_H = 148;
const ISO_STEP = 5.4; // pixels per tile along screen X on the zoomed tactical minimap
const ISO_Y_RATIO = 0.5;
const BASE_PAD = 12;
const BASE_W = Math.ceil((W + H) * ISO_STEP + BASE_PAD * 2);
const BASE_H = Math.ceil((W + H) * ISO_STEP * ISO_Y_RATIO + BASE_PAD * 2);
const BASE_OX = H * ISO_STEP + BASE_PAD;
const BASE_OY = BASE_PAD;

const toBase = (x: number, y: number) => ({
  x: BASE_OX + (x - y) * ISO_STEP,
  y: BASE_OY + (x + y) * ISO_STEP * ISO_Y_RATIO,
});

export function mount() {
  stopResize?.();
  document.querySelector("#ui")?.remove();
  const ui = document.createElement("div");
  ui.id = "ui";
  ui.oncontextmenu = (e) => e.preventDefault();
  ui.classList.toggle("touch",touch);
  ui.innerHTML = `
 <div id="crucible-hud" hidden><span id="crucible-name"></span><div><i id="crucible-life"></i></div></div>
 <div id="route-edge" hidden><span></span></div>
 <div id="map-wrap" class="panel" role="button" aria-label="Open facility map" title="Facility map (M)">
   <div id="map-head"><b id="map-sector">01 · DEPLOYMENT BAY</b><span>[M]</span></div>
   <canvas id="map" width="${RADAR_W}" height="${RADAR_H}"></canvas>
   <div id="map-foot"><i id="map-step">01</i><span id="task"></span></div>
 </div>
 <div id="score" class="panel">${icon("M3 6h18v12H3zM8 10v4m8-4v4M6 3v3m12-3v3M9 18v3m6-3v3")}<b id="salvaged"></b><span></span>${icon("M12 2l9 5v10l-9 5-9-5V7zM8 10l4-2 4 2v4l-4 2-4-2z")}<b id="parts"></b><span></span><small id="caches"></small></div>
 <button id="pause" class="panel">Ⅱ</button>
 <div id="suit" class="panel"><div id="badge">✚<small>VITALS</small></div>
 <div>${["hp", "armor"].map((v, i) => '<div class="line">' + icon(["M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z", "M12 2l9 4v6l-9 10-9-10V6Z"][i]) + '<div class="bar"><div id="' + v + '"></div></div><b id="' + v + 'n"></b></div>').join("")}</div></div>
 <div id="slots">${SLOT_ORDER.map((id, pos) => '<button id="slot' + id + '" aria-label="' + weapons[id].name + '">' + (pos + 1) + '<img src="assets/engineer/' + SLOT_ART[id] + '.svg" alt=""></button>').join("")}</div>
 <div id="weapon" class="panel"><div><small id="gun"></small><img id="weapon-art" width="118" height="35" alt="" src="assets/engineer/pulse.svg"></div><b id="rounds"></b></div>
<div id="alert"></div><div id="tips"></div>
 <div id="overlay"></div><div id="hit"></div>
 <div id="blast-doors" aria-hidden="true"><div class="bdoor top"><div class="bdoor-rib"></div><div class="bdoor-plate"><span>FOUNDRY BLAST SEAL</span></div><div class="bdoor-lip"></div><i class="bdoor-light"></i></div><div class="bdoor bot"><div class="bdoor-lip"></div><i class="bdoor-light"></i><div class="bdoor-plate"><span>SECTOR AIRLOCK</span></div><div class="bdoor-rib"></div></div></div>
 <div id="left" class="stick" aria-label="Move"><i></i></div><div id="right" class="stick" role="button" aria-label="Hold Fire"><i></i><b>FIRE</b></div>
 <button id="reload" class="action-btn" aria-label="Reload">
   <svg class="act-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" stroke-dasharray="182.2" stroke-dashoffset="182.2" id="reload-arc"/></svg>
   <svg class="act-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>
   <span>RELOAD</span>
 </button>
 <button id="use" class="action-btn" aria-label="Use console">
   <svg class="act-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v10M8 6l4-4 4 4"/><rect x="4" y="12" width="16" height="9" rx="2"/><path d="M9 16.5h6"/></svg>
   <span>USE</span>
 </button>
 <pre id="perf"></pre>`;
  document.body.append(ui);
  ui.style.setProperty("--opacity", read("opacity") || "1");
  ui.style.setProperty("--stick-scale", read("stickScale") || "1");
  ui.classList.toggle("handed-left", read("hand") === "left");
  const resize = () => {
    touch = needsSticks();
    ui.inert = rotateRequired();
    ui.classList.toggle("touch",touch);
    const width = window.visualViewport?.width ?? innerWidth;
    const height = window.visualViewport?.height ?? innerHeight;
    const scale = Math.min(width / 1280, height / 720);
    ui.style.transform = "translate(-50%,-50%) scale(" + scale + ")";
    ui.style.setProperty("--ui-scale", String(scale));
    ui.style.setProperty("--wing", Math.max(0,(width/scale-1280)/2)+"px");
    ui.style.setProperty("--gutter", Math.max(0, (height / scale - 720) / 2) + "px");
    ui.style.setProperty("--safe-l", "calc(env(safe-area-inset-left, 0px) / var(--ui-scale, 1))");
    ui.style.setProperty("--safe-r", "calc(env(safe-area-inset-right, 0px) / var(--ui-scale, 1))");
  };
  resize();
  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize", resize);
  stopResize = () => {
    window.removeEventListener("resize", resize);
    window.visualViewport?.removeEventListener("resize", resize);
  };
}
let baseCanvas: HTMLCanvasElement | undefined,
  cacheKey = -1,
  cachedWorld: World | undefined;

function buildBaseMap(world: World, currentSector: number) {
  if (!baseCanvas) {
    baseCanvas = document.createElement("canvas");
    baseCanvas.width = BASE_W;
    baseCanvas.height = BASE_H;
  }
  const bc = baseCanvas.getContext("2d")!;
  bc.clearRect(0, 0, BASE_W, BASE_H);

  const diamond = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    bc.fillStyle = color;
    bc.beginPath();
    bc.moveTo(cx, cy - ry);
    bc.lineTo(cx + rx, cy);
    bc.lineTo(cx, cy + ry);
    bc.lineTo(cx - rx, cy);
    bc.closePath();
    bc.fill();
  };

  const rx = ISO_STEP + 0.45;
  const ry = rx * ISO_Y_RATIO;
  // Pass 1: floors, props, terminals, explosive barrels
  for (let i = 0; i < W * H; i++) {
    const v = world.tiles[i];
    if (v === 1) continue;
    const p = coords(i);
    const q = toBase(p.x, p.y);
    const here = sector(p) === currentSector;
    if (v === 0 || v === 5) {
      diamond(q.x, q.y, rx, ry, here ? "#2f5364" : "#1c303b");
    } else {
      diamond(q.x, q.y, rx, ry, here ? "#25404d" : "#16252d");
      if (v === 6) {
        diamond(q.x, q.y, rx * 0.6, ry * 0.6, "#ffcb57");
      } else if (v === 12) {
        diamond(q.x, q.y, rx * 0.45, ry * 0.45, "#f07a32");
      } else if (v === 2 || v === 7 || v === 8 || v === 10 || v === 14) {
        diamond(q.x, q.y, rx * 0.55, ry * 0.55, v === 14 ? "#56baff" : here ? "#466878" : "#2c434f");
      } else {
        diamond(q.x, q.y, rx * 0.52, ry * 0.52, here ? "#182831" : "#101b22");
      }
    }
  }
  // Pass 2: crisp structural wall edges bordering walkable tiles
  bc.strokeStyle = "#8bb8cc";
  bc.lineWidth = 1.5;
  bc.lineCap = "round";
  bc.beginPath();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (world.tiles[x + y * W] !== 1) continue;
      const q = toBase(x, y);
      const sx = ISO_STEP,
        sy = ISO_STEP * ISO_Y_RATIO;
      // In isometric projection, -y is top-right, +x is bottom-right, +y is bottom-left, -x is top-left.
      if (y > 0 && world.tiles[x + (y - 1) * W] !== 1) {
        bc.moveTo(q.x, q.y - sy);
        bc.lineTo(q.x + sx, q.y);
      }
      if (x < W - 1 && world.tiles[x + 1 + y * W] !== 1) {
        bc.moveTo(q.x + sx, q.y);
        bc.lineTo(q.x, q.y + sy);
      }
      if (y < H - 1 && world.tiles[x + (y + 1) * W] !== 1) {
        bc.moveTo(q.x, q.y + sy);
        bc.lineTo(q.x - sx, q.y);
      }
      if (x > 0 && world.tiles[x - 1 + y * W] !== 1) {
        bc.moveTo(q.x - sx, q.y);
        bc.lineTo(q.x, q.y - sy);
      }
    }
  }
  bc.stroke();
}

function label(id: string, value: string) {
  const el = by(id);
  if (el.textContent !== value) el.textContent = value;
}
export function hud(g: Model, aimAngle = -Math.PI / 4) {
  by("crucible-hud").hidden = !g.crucible;
  if (g.crucible) {
    const boss = g.crucible;
    const state = boss.attack || boss.recovery
      ? (boss.activeWeapons.length ? boss.activeWeapons : [boss.weapon]).map(w => w.toUpperCase()).join(" + ")
      : boss.enraged ? "OVERHEATED" : "TRACKING";
    label("crucible-name", "CRUCIBLE · " + state + " · " + boss.hp + "/" + CRUCIBLE_HP);
    by("crucible-life").style.width = (100*g.crucible.hp/CRUCIBLE_HP) + "%";
  }
  const curSector = sector(g.player);
  label(
    "map-sector",
    String(curSector + 1).padStart(2, "0") + " · " + rooms[curSector].toUpperCase(),
  );
  label("map-step", String(g.mission).padStart(2, "0"));
  label(
    "task",
    !g.world.deployed
      ? g.world.doors[0].elapsed
        ? "Opening shutter…"
        : "Approach the exit door"
      : g.objective,
  );
  label(
    "alert",
    g.blackout && g.status === "live"
      ? g.horde.lockedRoom >= 0
        ? "POWER OUT · SECTOR LOCKED · WAVE " + g.horde.group + " / 3 · " + g.horde.remainingHostiles + " LEFT"
        : "POWER OUT  ·  NIGHT VISION  /  AIM FLASHLIGHT"
      : g.horde.clearBanner > 0
        ? "SECTOR CLEAR · DOORS UNLOCKED"
        : g.horde.lockedRoom >= 0 && !g.crucible
          ? "SECTOR LOCKED · WAVE " + g.horde.group + " / 3 · " + g.horde.remainingHostiles + " LEFT"
          : g.horde.notice && !g.crucible
            ? "WAVE " + g.horde.group + " / 3 · " + g.horde.nearby + " HOSTILES NEARBY"
            : "",
  );
  label("caches", g.caches + " CACHE" + (g.caches === 1 ? "" : "S"));
  for (let i = 0; i < weapons.length; i++) {
    by("slot" + i).classList.toggle("selected", g.weapon === i);
    by("slot" + i).classList.toggle("empty", !g.ammo[i] && !g.reserve[i]);
  }
  label("salvaged", String(g.cellsDestroyed).padStart(2, "0"));
  label("parts", String(g.parts).padStart(2, "0"));
  for (const k of ["hp", "armor"] as const) {
    by(k).style.width = g[k] * (k === "armor" ? 2 : 1) + "%";
    label(k + "n", String(Math.ceil(g[k])));
  }
  const weaponArt = by("weapon-art") as HTMLImageElement;
  const file = SLOT_ART[g.weapon] + ".svg";
  if (!weaponArt.src.endsWith(file)) weaponArt.src = "assets/engineer/" + file;
  label("gun", (SLOT_ORDER.indexOf(g.weapon as 0 | 1 | 2 | 3) + 1) + "  /  " + weapons[g.weapon].name.toUpperCase());
  by("rounds").innerHTML = g.reload
    ? "↻<small>RELOAD</small>"
    : g.ammo[g.weapon] +
      "<em> / " +
      g.reserve[g.weapon] +
      "</em>";
  by("use").classList.toggle("dim", !g.nearby);
  by("use").classList.toggle("ready", g.nearby);
  const w = weapons[g.weapon];
  by("reload").classList.toggle(
    "dim",
    g.reload > 0 || g.reserve[g.weapon] <= 0 || g.ammo[g.weapon] >= w.size,
  );
  by("reload").classList.toggle("reloading", g.reload > 0);
  const arc = document.getElementById("reload-arc");
  if (arc) {
    const circ = 182.2;
    const progress = g.reload > 0 && w.reload > 0 ? 1 - g.reload / w.reload : 0;
    arc.setAttribute("stroke-dashoffset", String(g.reload > 0 ? circ * (1 - progress) : circ));
  }
  by("tips").innerHTML =
    !g.world.deployed && g.status === "live"
      ? touch || Math.abs(g.player.x + g.player.y - 48) > 1 || g.player.x > 16
        ? "Move toward the striped door"
        : "Hold <kbd>D</kbd> to approach the door"
      : g.nearby
        ? (touch ? "Use · " : "<kbd>E</kbd> ") + g.objective
        : "";
  by("hit").style.background =
    "radial-gradient(ellipse at " +
    (50 + 50 * Math.cos(g.incoming)) +
    "% " +
    (50 + 50 * Math.sin(g.incoming)) +
    "%,#ed3d2280,transparent 45%)";
  by("hit").style.opacity = String(Math.max(0, g.hurt / 21));

  // Player-centered isometric tactical radar
  const canvas = by("map") as HTMLCanvasElement;
  const c = canvas.getContext("2d")!;
  const key = curSector + g.world.revision * 100;
  if (!baseCanvas || key !== cacheKey || cachedWorld !== g.world) {
    cachedWorld = g.world;
    cacheKey = key;
    buildBaseMap(g.world, curSector);
  }

  const pBase = toBase(g.player.x, g.player.y);
  const midX = RADAR_W / 2;
  const midY = RADAR_H / 2;
  const toRadar = (p: Point) => {
    const b = toBase(p.x, p.y);
    return { x: midX + (b.x - pBase.x), y: midY + (b.y - pBase.y) };
  };

  c.fillStyle = "#08131a";
  c.fillRect(0, 0, RADAR_W, RADAR_H);

  // Subtle radar background grid
  c.strokeStyle = "#3a657a1f";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, midY);
  c.lineTo(RADAR_W, midY);
  c.moveTo(midX, 0);
  c.lineTo(midX, RADAR_H);
  c.stroke();

  c.drawImage(baseCanvas!, midX - pBase.x, midY - pBase.y);

  // Subtle distance range ellipse around the player
  c.strokeStyle = "#56ffff24";
  c.lineWidth = 1;
  c.beginPath();
  c.ellipse(midX, midY, ISO_STEP * 10, ISO_STEP * 10 * ISO_Y_RATIO, 0, 0, Math.PI * 2);
  c.stroke();

  // Doors (exact 3-tile positions, color-coded live state)
  for (const d of g.world.doors) {
    const locked = d.locked || d.sealed;
    const open = d.elapsed === SHUTTER_TICKS && !locked;
    c.fillStyle = locked ? "#ff5238" : open ? "#6ee892" : "#f2c166";
    for (const ti of d.tiles) {
      const q = toRadar(coords(ti));
      if (q.x < -8 || q.x > RADAR_W + 8 || q.y < -8 || q.y > RADAR_H + 8) continue;
      c.beginPath();
      c.moveTo(q.x, q.y - 2.6);
      c.lineTo(q.x + 5, q.y);
      c.lineTo(q.x, q.y + 2.6);
      c.lineTo(q.x - 5, q.y);
      c.closePath();
      c.fill();
    }
  }

  // Live navigation route line to active objective
  const dest = g.destination;
  const stage = g.world.stage(g.player, dest);
  const target = stage.door ? stage.target : g.objectiveMarker;
  if (dest) {
    const pts = g.world.route(g.player, dest);
    if (pts.length > 0) {
      c.strokeStyle = "#ffcf6fcc";
      c.lineWidth = 1.8;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(midX, midY);
      for (const wp of pts) {
        const q = toRadar(wp);
        c.lineTo(q.x, q.y);
      }
      c.stroke();
      c.setLineDash([]);
    }
  }

  // Drops (supply caches & medkits)
  for (const d of g.drops) {
    if (d.kind !== 5 && d.kind !== 7 && d.kind !== 9) continue;
    if (g.blackout && !illuminated(g, aimAngle, d)) continue;
    const q = toRadar(d);
    if (q.x < -6 || q.x > RADAR_W + 6 || q.y < -6 || q.y > RADAR_H + 6) continue;
    if (d.kind === 9) {
      c.fillStyle = "#5aff9b";
      c.fillRect(q.x - 1.2, q.y - 3.5, 2.4, 7);
      c.fillRect(q.x - 3.5, q.y - 1.2, 7, 2.4);
    } else {
      c.fillStyle = "#56baff";
      c.beginPath();
      c.moveTo(q.x, q.y - 4);
      c.lineTo(q.x + 4, q.y);
      c.lineTo(q.x, q.y + 4);
      c.lineTo(q.x - 4, q.y);
      c.closePath();
      c.fill();
    }
  }

  // Live enemies (hidden outside flashlight during blackout)
  const pulse = 0.5 + 0.5 * Math.sin(g.tick * 0.18);
  for (const z of g.zombies) {
    if (z.hp <= 0) continue;
    if (g.blackout && !illuminated(g, aimAngle, z)) continue;
    const q = toRadar(z);
    if (q.x < -8 || q.x > RADAR_W + 8 || q.y < -8 || q.y > RADAR_H + 8) continue;
    if (z.kind === "crucible") {
      c.fillStyle = pulse > 0.5 ? "#ff3824" : "#ffcf4a";
      c.beginPath();
      c.moveTo(q.x, q.y - 8.5);
      c.lineTo(q.x + 8.5, q.y);
      c.lineTo(q.x, q.y + 8.5);
      c.lineTo(q.x - 8.5, q.y);
      c.closePath();
      c.fill();
      c.strokeStyle = "#fff";
      c.lineWidth = 1;
      c.stroke();
    } else if (z.kind === "brute" || z.kind === "cinder") {
      c.fillStyle = z.kind === "cinder" ? "#ff7a28" : "#ff9d3b";
      c.beginPath();
      c.moveTo(q.x, q.y - 4.2);
      c.lineTo(q.x + 4.2, q.y);
      c.lineTo(q.x, q.y + 4.2);
      c.lineTo(q.x - 4.2, q.y);
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = "#ff5040";
      c.beginPath();
      c.arc(q.x, q.y, 2.3, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Objective beacon (or edge arrow if outside radar frame)
  const tq = toRadar(target);
  const pad = 9;
  const inBounds =
    tq.x >= pad && tq.x <= RADAR_W - pad && tq.y >= pad && tq.y <= RADAR_H - pad;
  c.fillStyle = g.markerColor;
  if (inBounds) {
    c.strokeStyle = g.markerColor;
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(tq.x, tq.y, 5 + pulse * 3, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(tq.x, tq.y - 4.5);
    c.lineTo(tq.x + 4.5, tq.y);
    c.lineTo(tq.x, tq.y + 4.5);
    c.lineTo(tq.x - 4.5, tq.y);
    c.closePath();
    c.fill();
  } else {
    const dx = tq.x - midX,
      dy = tq.y - midY;
    const scale = Math.min(
      Math.abs(dx) > 0.01 ? (midX - pad) / Math.abs(dx) : Infinity,
      Math.abs(dy) > 0.01 ? (midY - pad) / Math.abs(dy) : Infinity,
    );
    const ex = midX + dx * scale;
    const ey = midY + dy * scale;
    const ang = Math.atan2(dy, dx);
    c.save();
    c.translate(ex, ey);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(5.5, 0);
    c.lineTo(-4.5, -4);
    c.lineTo(-2.5, 0);
    c.lineTo(-4.5, 4);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Player aim cone & directional chevron
  const dir = project(Math.cos(aimAngle), Math.sin(aimAngle));
  const screenAim = Math.atan2(dir.y, dir.x);
  c.save();
  c.translate(midX, midY);
  c.rotate(screenAim);
  c.fillStyle = g.blackout ? "#63ff9b38" : "#56ffff28";
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 26, -0.45, 0.45);
  c.closePath();
  c.fill();
  c.fillStyle = "#56ffff";
  c.strokeStyle = "#04161f";
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(6.5, 0);
  c.lineTo(-4.5, -4);
  c.lineTo(-2.5, 0);
  c.lineTo(-4.5, 4);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}
export { by };
