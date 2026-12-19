export const DETAIL = 1.5;
import type { Scene, GameObjects } from "phaser";
import {
  type Point,
  project,
  sector,
  theme,
  layout,
  World,
  cell,
  W,
  H,
} from "./world";
type C = CanvasRenderingContext2D;
const dark = "#0a121b",
  steel = "#627787",
  cyan = "#48f6ff",
  gold = "#ffb538",
  red = "#ff482d";
function rect(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function shape(c: C, color: string, ...p: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
}
function oval(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function glow(c: C, color: string, x: number, y: number, r: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + "aa");
  g.addColorStop(1, color + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function lamp(c: C, color: string, x: number, y: number, w: number) {
  glow(c, color, x + w / 2, y, 12 + w * 0.45);
  rect(c, color, x, y, w, 3);
  rect(c, "#ffffff", x + 1, y, w - 2, 1);
}
type Source = HTMLImageElement | HTMLCanvasElement;
const hash = (x: number, y: number) =>
  (Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
const surface = [0, 1, 0, 2, 1, 2];
const band = ["#335c58", "#956126", "#526774", "#40473e", "#806138", "#863d24"];
function floor(c: C, mat: Source, x: number, y: number, world: World) {
  const room = theme({ x, y }),
    n = hash(x, y),
    kind = surface[room];
  const [, , cx, cy] = layout.areas[layout.zones[cell(x, y)]];
  const route = (y === cy || x === cx) && layout.zones[cell(x, y)] !== 0;
  const type = route && room !== 3 ? 1 : kind;
  c.transform(1, 0.5, -1, 0.5, 0, -32);
  // Twenty independent texture cuts, aligned with the slab joints.
  const size = type === 0 ? 209 : type === 1 ? 155 : 157;
  const tiles = type === 0 ? 3 : 4;
  const sx = (type === 1 ? 628 : 0) + (x % tiles) * size,
    sy = (type === 2 ? 626 : 0) + (y % tiles) * size;
  c.drawImage(mat, sx, sy, size, size, -0.55, -0.55, 65.1, 65.1);
  rect(
    c,
    [
      "#1a2928a3",
      "#271d1482",
      "#24303099",
      "#1c201d53",
      "#241f1a94",
      "#341e1255",
    ][room],
    -0.35,
    -0.35,
    64.7,
    64.7,
  );
  if (route) {
    for (const side of [0, 1]) {
      c.save();
      if (side) c.transform(0, 1, 1, 0, 0, 0);
      if ((side ? x === cx : y === cy) && (side ? y !== cy : x !== cx)) {
        for (const line of [2, 60])
          rect(c, room === 2 ? "#d1d7b58c" : "#d6aa53a1", 0, line, 64, 2);
        if ((side ? y : x) % 7 === 0) {
          c.fillStyle = "#e0cc926e";
          c.font = "bold 17px monospace";
          c.fillText(
            String(layout.zones[cell(x, y)] + 1).padStart(2, "0"),
            21,
            37,
          );
        }
      }
      c.restore();
    }
  }
  const id = cell(x, y);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(32, 32);
    c.rotate((i * Math.PI) / 2);
    c.translate(-32, -32);
    if (world.tiles[id + [-W, 1, W, -1][i]] === 1) {
      const g = c.createLinearGradient(0, 0, 0, 60);
      g.addColorStop(0, "#060803c9");
      g.addColorStop(1, "#0c100d00");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 60);
      if (room === 1 || room === 3 || room === 5)
        for (let j = 0; j < 64; j += 16)
          shape(c, "#e8ab3d88", j, 4, j + 7, 4, j + 13, 11, j + 6, 11);
    }
    c.restore();
  }
  const decal = (n >>> 5) % 78;
  if (layout.zones[id] === 0) {
    if (y === 33 && x >= 15 && x <= 17) {
      for (let j = 0; j < 64; j += 16)
        shape(c, "#dab04aba", j, 1, j + 8, 1, j + 15, 12, j + 7, 12);
    }
    if ((x === 14 || x === 18) && y <= 36)
      rect(c, "#ecb64cba", x === 14 ? 57 : 3, 0, 4, 64);
    if (x === 16 && y === 35) {
      for (const offset of [4, 22])
        shape(
          c,
          "#ffe299da",
          11,
          offset + 15,
          32,
          offset,
          53,
          offset + 15,
          53,
          offset + 24,
          32,
          offset + 9,
          11,
          offset + 24,
        );
    }
    if (x >= 11 && x <= 17 && y <= 37) return;
  }
  if (decal < 16) {
    c.translate(32, 32);
    c.rotate(((n % 4) * Math.PI) / 2);
    c.scale(0.74 + (n % 6) * 0.06, 0.72 + (n % 5) * 0.06);
    if (decal < 6) {
      for (let i = 0; i < 20; i++)
        oval(
          c,
          decal < 3 ? "#20140926" : "#0e13122b",
          sin(i * 13 + n) * i,
          Math.cos(i * 9) * i,
          1 + (i % 6) * 1.9,
          1 + (i % 4) * 2,
        );
    } else if (decal < 10) {
      for (let i = 0; i < decal - 4; i++) {
        c.rotate(0.82);
        rect(c, "#14151093", 6, i * 3, 11, 7);
        rect(c, "#d2c9a7bd", 5, i * 3, 11, 6);
        rect(c, "#48423a99", 7, i * 3 + 2, 5, 1);
      }
    } else if (decal < 13) {
      rect(c, "#141818cf", -21, -13, 42, 26);
      for (let i = -18; i <= 18; i += 4) rect(c, "#736f60", i, -12, 1.6, 24);
    } else {
      const wiring = (n >>> 8) % 8;
      const bend = ((wiring % 4) - 1.5) * 16;
      if (wiring >= 4) {
        c.rotate(Math.PI * 0.25);
        for (let i = 0; i < (wiring === 5 ? 3 : 2); i++) {
          const x = -11 + i * 9;
          rect(c, "#131510", x, -22, 8, 44);
          rect(c, wiring === 7 ? "#885138" : "#707167", x + 1, -22, 6, 44);
          rect(c, "#b4af9a", x + 2, -22, 1, 44);
          for (const y of [-19, 12]) {
            rect(c, "#23251f", x - 1, y, 10, 5);
            rect(c, "#959485", x, y, 8, 2);
          }
        }
        return;
      }
      for (let i = 0; i < 3; i++) {
        c.lineWidth = 2;
        c.strokeStyle = ["#110f0e", "#55382a", "#161612"][i];
        c.beginPath();
        c.moveTo(-30, -20 + i * 3);
        c.bezierCurveTo(34 + bend, -26 + bend, -28, 24 + bend, 31, 19 + i * 3);
        c.stroke();
      }
    }
  }
}
const sin = Math.sin;
const items = [
  -1, -1, 0, 11, 10, -1, 12, 4, 4, 5, 6, 8, 3, 1, 2, 7, 13, 14, 15, 9,
];
const widths = [
  0, 0, 69, 134, 110, 0, 115, 91, 91, 129, 89, 111, 79, 151, 87, 127, 63, 119,
  96, 118,
];
// Hand-set bounds preserve the long forks and the top of the exhaust stack.
const bounds = [
  [12, 15, 295, 292],
  [293, 2, 337, 305],
  [650, 46, 288, 249],
  [954, 8, 297, 299],
  [20, 313, 268, 314],
  [318, 312, 312, 311],
  [682, 307, 210, 318],
  [945, 313, 302, 312],
  [13, 627, 280, 307],
  [318, 626, 311, 309],
  [632, 631, 305, 301],
  [942, 637, 309, 293],
  [4, 942, 324, 308],
  [395, 937, 155, 314],
  [628, 959, 310, 291],
  [965, 936, 276, 314],
];
export function propKey(tile: number, x: number, y: number, world: World) {
  const room = sector({ x, y }),
    n = hash(x, y);
  if (tile === 1) {
    const gate = layout.inlets.find(q => q.x - q.dx === x && q.y - q.dy === y);
    if (gate) return "wall-inlet-" + gate.dx;
    const id = cell(x, y);
    // Only light the coping where the wall ends, so adjoining spans share a top.
    const rim =
      Number(world.tiles[id + W] !== 1) + 2 * Number(world.tiles[id + 1] !== 1);
    return "wall" + room + "-" + ((x * 7 + y * 5) % 3) + "-" + rim;
  }
  return "prop" + tile + "-" + (n % (tile === 2 || tile === 14 ? 5 : 3));
}
function wall(c: C, mat: Source, area: number, v: number, rim = 3) {
  const height = 99,
    room = layout.areas[area][1];
  for (const sign of [-1, 1]) {
    c.save();
    c.transform(sign, -0.5, 0, 1, 0, 32 - height);
    c.drawImage(mat, 632 + (v % 3) * 151, 636, 152, 597, -0.5, 0, 65, height);
    rect(c, sign === 1 ? "#0a0d0d61" : "#15140f27", 0, 0, 64, height);
    rect(c, band[room], 0, 62, 64, 30);
    rect(c, "#15171997", 0, 62, 64, 2);
    rect(c, "#c2b177", 0, 66, 64, 1);
    for (const [y, h] of [
      [0, 9],
      [91, 8],
      [16, 2],
    ]) {
      rect(c, "#262827", 0, y, 64, h);
      rect(c, "#777466", 0, y + 1, 64, 1);
    }
    rect(c, "#100e0e55", 0, 0, 2, height);
    if (v === 1) {
      for (let j = 0; j < 3; j++) {
        rect(c, "#27231f", 3 + j * 6, 6, 6, 87);
        rect(c, "#78766a", 4 + j * 6, 7, 2, 85);
      }
      rect(c, "#3c3f36", 1, 33, 24, 22);
      rect(c, "#1a1917", 4, 36, 18, 17);
      lamp(c, "#ffb747", 7, 40, 6);
    } else if (!v) {
      rect(c, "#20231e", 5, 7, 54, 8);
      lamp(c, room === 5 ? "#ffbe77" : "#e8ffe8", 10, 10, 44);
      c.font = "900 18px monospace";
      c.fillStyle = "#34372fc9";
      if (sign === 1) c.fillText(String(area + 1).padStart(2, "0"), 19, 46);
    } else {
      rect(c, "#353931", 9, 23, 46, 26);
      for (let j = 0; j < 6; j++) rect(c, "#161818", 11, 25 + j * 4, 42, 2);
    }
    c.restore();
  }
  shape(
    c,
    "#242725",
    -64,
    -height,
    0,
    -32 - height,
    64,
    -height,
    0,
    32 - height,
  );

  c.save();
  c.transform(1, 0.5, -1, 0.5, 0, -height - 32);
  c.drawImage(mat, 636 + v * 37, 5, 210, 210, -0.4, -0.4, 64.8, 64.8);
  rect(c, "#090a09cd", -0.4, -0.4, 64.8, 64.8);
  for (let i = 0; i < 2; i++) {
    if (rim & (1 << i)) {
      rect(c, "#77786a", 0, 62, 64, 2);
      rect(c, "#45483f", 0, 60, 64, 2);
    }
    c.transform(0, 1, 1, 0, 0, 0);
  }
  c.restore();
}
export function art(scene: Scene, world: World) {
  const mat = scene.textures.get("materials").getSourceImage() as Source,
    atlas = scene.textures.get("equipment").getSourceImage() as Source;
  function paint(key: string, w: number, h: number, draw: (c: C) => void) {
    if (scene.textures.exists(key)) return;
    const canvas = document.createElement("canvas");
    const density =
      key.startsWith("wall") ||
        key.startsWith("prop") ||
        key.startsWith("stencil-")
        ? DETAIL
        : 1;
    canvas.width = w * density;
    canvas.height = h * density;
    const c = canvas.getContext("2d")!;
    c.scale(density, density);
    c.translate(w / 2, h / 2);
    draw(c);
    scene.textures.addCanvas(key, canvas);
  }
  // Keep a margin outside the camera. Unload a chunk only after the player
  // has gone well past it, so strafing along a boundary cannot thrash the cache.
  const chunks: {
    x: number;
    y: number;
    key: string;
    create: () => GameObjects.Image;
    img?: GameObjects.Image;
  }[] = [];
  for (let i = 0; i < W; i += 6)
    for (let j = 0; j < H; j += 6) {
      const key = "deck" + i + "-" + j;
      let used = false;
      for (let x = i; x < i + 6; x++)
        for (let y = j; y < j + 6; y++)
          if (x < W && y < H && world.tiles[cell(x, y)] !== 1) used = true;
      if (!used) continue;
      const p = project(i, j);
      const create = () => {
        paint(key, 776, 392, (c) => {
          c.translate(0, -160);
          for (let x = i; x < i + 6; x++)
            for (let y = j; y < j + 6; y++)
              if (x < W && y < H && world.tiles[cell(x, y)] !== 1) {
                const p = project(x - i, y - j);
                c.save();
                c.translate(p.x, p.y);
                floor(c, mat, x, y, world);
                c.restore();
              }
        });
        return scene.add
          .image(p.x, p.y + 160, key)

          .setDepth(-500);
      };
      chunks.push({ key, x: p.x, y: p.y + 160, create });
    }
  for (const mark of layout.markings) {
    const p = project(mark.x, mark.y),
      key = "stencil-" + mark.label;
    paint(key, 320, 176, (c) => {
      c.transform(
        1,
        mark.axis === "x" ? 0.5 : -0.5,
        mark.axis === "x" ? -1 : 1,
        0.5,
        0,
        0,
      );
      c.font = "900 26px monospace";
      c.textAlign = "center";
      c.fillStyle = "#ece7c38c";
      c.fillText(mark.label, 0, 9);
      const width = c.measureText(mark.label).width;
      for (const x of [-1, 1])
        rect(c, "#e5d59b94", x * (width / 2 + 10), -12, 4, 24);
    });
    scene.add
      .image(p.x, p.y, key)
      .setScale(1 / DETAIL)
      .setDepth(-410);
  }
  // Recessed breaches sit on the back wall of each service spur.
  for (const dx of [0, 1]) paint("wall-inlet-" + dx, 140, 228, c => {
    c.translate(0, 72);
    wall(c, mat, 1, 0);
    c.transform(dx ? 1 : -1, -.5, 0, 1, 0, 32 - 99);
    rect(c, "#111719", 0, 0, 64, 99);
    rect(c, "#020508", 5, 9, 54, 90);
    for (const x of [1, 57]) {
      rect(c, "#657079", x, 2, 6, 97);
      for (let y = 12; y < 96; y += 14)rect(c, "#f7a339", x, y, 6, 6);
    }
    for (let y = 2; y < 14; y += 4)rect(c, "#495354", 6, y, 51, 3);
    lamp(c, "#ff4928", 20, 6, 24);
    for (let i = 0; i < 3; i++)rect(c, "#384046", 7, 91 + 3 * i, 50, 1);
  });
  for (let r = 0; r < layout.areas.length; r++)
    for (let j = 0; j < 3; j++)
      for (let rim = 0; rim < 4; rim++)
        paint("wall" + r + "-" + j + "-" + rim, 140, 228, (c) => {
          c.translate(0, 72);
          wall(c, mat, r, j, rim);
        });
  for (let k = 2; k < items.length; k++)
    if (items[k] >= 0) {
      for (let v = 0; v < (k === 2 || k === 14 ? 5 : 3); v++)
        paint("prop" + k + "-" + v, 184, 228, (c) => {
          const [x, y, w, h] = bounds[items[k]],
            dw = widths[k],
            dh = (dw * h) / w;
          c.translate(0, 72);
          c.imageSmoothingQuality = "high";
          const bottom = Math.min(29, dw * 0.22);
          c.save();
          c.filter =
            (k === 8 ? "hue-rotate(-86deg) " : "") +
            [
              "brightness(1)",
              "brightness(.87) saturate(.84)",
              "sepia(.28) contrast(1.12)",
              "hue-rotate(18deg) brightness(.83)",
              "saturate(.6)",
            ][v];
          c.drawImage(atlas, x, y, w, h, -dw / 2, bottom - dh, dw, dh);
          c.restore();
          if (v === 1 && [3, 9, 10, 11, 16, 18].includes(k)) {
            c.save();
            c.transform(1, -0.42, 0, 1, 1, bottom - dh * 0.45);
            rect(c, "#b9924e", 0, 0, 12, 9);
            shape(c, "#191a15", 1, 8, 6, 1, 11, 8);
            rect(c, "#e4b84d", 6, 3, 1, 3);
            c.restore();
          }
          if (v === 2 && [3, 4, 11, 19].includes(k)) {
            for (let i = 0; i < 4; i++)
              rect(
                c,
                "#18170fb3",
                i * 4 - 7,
                bottom - dh * 0.24,
                2,
                5 + i * 1.4,
              );
          }
          if (k === 14 || k === 2) {
            c.save();
            c.transform(1, -0.47, 0, 1, 1, bottom - 15);
            rect(
              c,
              ["#e3d9bb", "#d0a342", "#cb5834", "#8ca09e", "#d9d2a7"][v],
              0,
              0,
              14,
              7,
            );
            rect(c, "#343329", 2, 2, 8, 1);
            rect(c, "#343329", 2, 4, 6, 1);
            c.restore();
          }
          if (k === 14) lamp(c, "#ffb637", -9, -22, 16);
        });
    }
  paint("steam", 52, 52, (c) => glow(c, "#c6cbc0", 0, 0, 25));
  paint("fan", 52, 52, (c) => {
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      shape(c, "#a4a398aa", 0, 0, 8, -18, 15, -12, 4, 1);
    }
    oval(c, "#55564d", 0, 0, 5, 5);
  });
  for (let i = 0; i < 8; i++)
    paint("pool" + i, 460, 240, (c) => {
      c.scale(1, 0.52);
      glow(
        c,
        [
          "#e7ddab",
          "#95ebdf",
          "#ffc98c",
          "#9bffe0",
          "#ffbc69",
          "#e79759",
          "#b7d6ff",
          "#ffaa68",
        ][i],
        0,
        0,
        229,
      );
    });
  for (let k = 0; k < 9; k++) {
    if (k === 2) continue;
    paint("drop" + k, 48, 48, (c) => {
      const col = [
        "#87dc72",
        "#8bb9ff",
        "",
        "#efc963",
        "#ef9650",
        "#91ff91",
        "#ffd567",
        "#ffb641",
        "#c68aff",
      ][k];
      glow(c, col, 0, 0, 22);
      rect(c, "#131710", -11, -8, 22, 16);
      rect(c, "#5b604c", -10, -7, 20, 13);
      rect(c, "#282a22", -9, -5, 18, 10);
      rect(c, col, -9, -7, 18, 2);
      if (k === 0 || k === 5) {
        rect(c, col, -5, -1, 10, 3);
        rect(c, col, -1, -4, 3, 9);
      } else if (k === 1)
        shape(c, col, -5, -3, 5, -3, 3, 2, 0, 5, -3, 2);
      else for (let i = -5; i <= 5; i += 5) rect(c, col, i, -3, 3, 7);
    });
  }
  // Dedicated Medkit case: white steel body, handle, glowing green halo & bold red cross
  paint("drop9", 48, 48, (c) => {
    glow(c, "#5cff9c", 0, 0, 23);
    // Top carry handle
    rect(c, "#131710", -6, -12, 12, 5);
    rect(c, "#8c9ba6", -4, -10, 8, 2);
    // Outer ink + white medical case
    rect(c, "#131710", -13, -9, 26, 20);
    rect(c, "#d8e3e6", -12, -8, 24, 17);
    rect(c, "#f6fbfc", -12, -8, 24, 5);
    rect(c, "#95a8b0", -12, 6, 24, 3);
    // Side latch clips
    rect(c, "#2c3840", -11, -3, 2, 6);
    rect(c, "#2c3840", 9, -3, 2, 6);
    // Bold crimson medical cross
    rect(c, "#c92020", -6, -2, 12, 5);
    rect(c, "#c92020", -2.5, -5.5, 5, 12);
    rect(c, "#ff4d3b", -5, -1.5, 10, 3.5);
    rect(c, "#ff4d3b", -1.5, -5, 3, 10);
  });
  paint("shadow", 172, 90, (c) => {
    c.scale(1, 0.5);
    glow(c, "#00050c", 0, 0, 85);
    oval(c, "#050b1477", 0, 0, 48, 41);
  });
  paint("wreck", 110, 74, (c) => {
    c.scale(1, 0.65);
    glow(c, "#06090c", 0, 0, 52);
    oval(c, "#0b131bbb", 0, 0, 31, 22);
    for (let i = 0; i < 26; i++) {
      const x = Math.cos(i * 42) * (9 + i * 1.3),
        y = Math.sin(i * 71) * (6 + i);
      rect(c, dark, x, y, 8, 6);
      rect(c, [steel, "#683122", "#303e4d"][i % 3], x, y, 6, 3);
    }
    glow(c, red, 1, 0, 12);
    rect(c, gold, -5, 1, 9, 2);
  });
  for (const key of ["bolt", "loot", "dot", "aura"])
    paint(key, 80, 80, (c) => {
      const col = key === "bolt" ? red : key === "loot" ? gold : cyan;
      glow(c, col, 0, 0, key === "aura" ? 40 : 16);
      if (key !== "aura") {
        oval(c, col, 0, 0, 5, 5);
        oval(c, "#fff", 0, 0, 2, 2);
      }
    });

  return (p: Point) => {
    for (const chunk of chunks) {
      const dx = Math.abs(p.x - chunk.x),
        dy = Math.abs(p.y - chunk.y);
      if (dx < 1520 && dy < 940) {
        chunk.img ??= chunk.create();
      } else if (dx > 1860 || dy > 1160) {
        if (chunk.img) {
          chunk.img.destroy();
          chunk.img = undefined;
        }
        if (scene.textures.exists(chunk.key)) scene.textures.remove(chunk.key);
      }
    }
  };
}
