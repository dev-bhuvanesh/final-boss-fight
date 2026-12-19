import { DETAIL } from "./art";
import type { Scene, GameObjects } from "phaser";
import {
  layout,
  project,
  SHUTTER_TICKS,
  type Point,
  type World,
} from "./world";

type C = CanvasRenderingContext2D;
function slab(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function stripes(c: C, x: number, y: number, w: number, h: number) {
  slab(c, "#191b18", x, y, w, h);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = "#d0a447";
  for (let i = -16; i < w; i += 18) {
    c.beginPath();
    c.moveTo(x + i, y);
    c.lineTo(x + i + 9, y);
    c.lineTo(x + i + 9 + h * 0.65, y + h);
    c.lineTo(x + i + h * 0.65, y + h);
    c.fill();
  }
  c.restore();
}
function lamp(c: C, x: number, y: number, w: number, color: string) {
  slab(c, "#131712", x - 3, y - 3, w + 6, 10);
  c.save();
  c.globalAlpha = 0.22;
  slab(c, color, x - 6, y - 6, w + 12, 17);
  c.globalAlpha = 0.45;
  slab(c, color, x - 3, y - 3, w + 6, 11);
  c.globalAlpha = 1;
  slab(c, color, x, y, w, 5);
  slab(c, "#ffffdf", x + 1, y + 1, w - 2, 2);
  c.restore();
}

// Each sheet is shared by doors with the same orientation. The slats wind up
// behind the stationary lintel. The two posts remain after the passage clears.
function shutter(c: C, axis: string, frame: number, area: number) {
  const sign = axis === "x" ? 1 : -1;
  const t = Math.max(0, frame) / SHUTTER_TICKS;
  const travel = Math.round(100 * t * t * (3 - 2 * t));
  const color = frame < 0 ? "#ff422c" : frame === 0 ? "#ffc14c" : "#75ffb2";
  c.translate(152, 202);
  c.transform(1, 0.5 * sign, 0, 1, 0, 0);
  // Thick folded cap and return on the far jamb.
  c.save();
  c.globalAlpha = 1 - t * 0.79;
  c.fillStyle = "#30352f";
  c.beginPath();
  c.moveTo(-104, -119);
  c.lineTo(-104 + sign * 22, -141);
  c.lineTo(104 + sign * 22, -141);
  c.lineTo(104, -119);
  c.fill();
  for (let i = 0; i < 9; i++)
    slab(c, "#484c43", -95 + sign * 12 + i * 22, -137, 14, 9);
  c.restore();
  c.save();
  c.beginPath();
  c.rect(-96, -101, 192, 104);
  c.clip();
  const style = layout.areas[area][1];
  const paint = [
    "#557776",
    "#a17940",
    "#799397",
    "#606960",
    "#8c683d",
    "#903f31",
  ][style];
  const split = style === 0 || style === 2 || style === 5;
  if (!split) c.translate(0, -travel);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    if (split) c.translate(travel, 0);
    slab(c, "#111615", 0, -102, 96, 104);
    const steel = c.createLinearGradient(0, -100, 0, 0);
    steel.addColorStop(0, "#303838");
    steel.addColorStop(0.24, paint);
    steel.addColorStop(0.73, "#444b49");
    steel.addColorStop(1, "#1b2120");
    c.fillStyle = steel;
    c.fillRect(3, -98, 91, 94);
    slab(c, "#a9a797", 4, -95, 1, 86);
    slab(c, "#181d1d", 8, -93, 2, 85);
    if (style === 0 || style === 2) {
      // Reinforced observation glass and a recessed lower kick plate.
      slab(c, "#1d292a", 14, -83, 61, 33);
      slab(c, "#8eaaa4", 15, -82, 59, 1);
      slab(c, "#102124", 18, -78, 53, 24);
      slab(c, "#438184", 19, -77, 51, 12);
      for (const x of [23, 42]) {
        c.fillStyle = "#a7e9e73b";
        c.beginPath();
        c.moveTo(x, -55);
        c.lineTo(x + 12, -77);
        c.lineTo(x + 20, -77);
        c.lineTo(x + 8, -55);
        c.fill();
      }
      for (const x of [32, 55]) slab(c, "#202c2c", x, -79, 3, 26);
      slab(c, "#273332", 15, -40, 59, 24);
      slab(c, paint, 17, -38, 55, 21);
    } else if (style === 1 || style === 4) {
      for (let y = -94; y < -19; y += 10) {
        slab(c, "#151b19", 2, y, 89, 3);
        slab(c, "#cbb68e", 3, y + 3, 88, 1);
      }
      slab(c, "#2a2c26", 24, -97, 10, 81);
      slab(c, paint, 26, -97, 5, 81);
      stripes(c, 0, -17, 96, 14);
    } else {
      // Armoured ribs wrap around the recessed locking mechanism.
      slab(c, "#242b29", 12, -89, 65, 68);
      slab(c, paint, 14, -87, 61, 64);
      for (const y of [-82, -31]) {
        c.save();
        c.translate(17, y);
        c.rotate(y === -82 ? 0.48 : -0.48);
        slab(c, "#202625", 0, -6, 60, 13);
        slab(c, "#9b9e88", 0, -5, 59, 2);
        slab(c, "#52574e", 0, -3, 59, 8);
        c.restore();
      }
      for (const x of [13, 26, 39, 52, 65]) slab(c, "#191f1f", x, -15, 8, 6);
      stripes(c, 77, -94, 10, 86);
    }
    for (let i = 0; i < 160; i++)
      slab(
        c,
        i % 2 ? "#12161255" : "#ffe7bc42",
        4 + ((i * 43 + area * 7) % 86),
        -94 + ((i * 13) % 88),
        1 + (i % 4),
        1,
      );
    for (const y of [-89, -18])
      for (const x of [7, 71, 82]) {
        slab(c, "#171b18", x, y, 4, 4);
        slab(c, "#c2c3ae", x, y, 3, 1);
      }
    slab(c, "#181e1b", 0, -64, 12, 29);
    slab(c, "#838676", 1, -63, 10, 2);
    lamp(c, 3, -54, 6, color);
    c.restore();
  }
  c.restore();
  for (const x of [-103, 87]) {
    slab(c, "#101210", x, -115, 17, 119);
    slab(c, "#575b51", x + 2, -113, 12, 113);
    slab(c, "#a09981", x + 3, -111, 2, 108);
    slab(c, "#242926", x + 7, -111, 5, 108);
    stripes(c, x + 1, -27, 15, 23);
    slab(c, "#222720", x - 2, -66, 20, 30);
    lamp(c, x + 1, -60, 14, color);
    for (let y = -50; y < -37; y += 4) slab(c, "#8a8c72", x + 2, y, 10, 1);
  }
  c.globalAlpha = 1 - t * 0.79;
  slab(c, "#121513", -104, -119, 208, 22);
  slab(c, "#454a43", -102, -117, 204, 15);
  slab(c, "#96947d", -102, -116, 204, 2);
  for (const x of [-90, -76, 65, 79]) slab(c, "#24251f", x, -113, 8, 8);
  lamp(c, -53, -111, 106, color);
}

export function buildShutters(scene: Scene, world: World) {
  const entries = world.doors.map((door) => {
    const { x, y } = project(door.x, door.y);
    const key = "sill-" + door.axis;
    if (!scene.textures.exists(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = 280 * DETAIL;
      canvas.height = 150 * DETAIL;
      const c = canvas.getContext("2d")!;
      c.scale(DETAIL, DETAIL);
      c.translate(140, 75);
      c.transform(1, door.axis === "x" ? 0.5 : -0.5, 0, 1, 0, 0);
      slab(c, "#191d1a", -99, -18, 198, 36);
      for (const y of [-16, 10]) stripes(c, -98, y, 196, 7);
      for (const y of [-7, 4]) slab(c, "#76776d", -97, y, 194, 2);
      scene.textures.addCanvas(key, canvas);
    }
    scene.add
      .image(x, y, key)
      .setScale(1 / DETAIL)
      .setDepth(-260);
    return { door, x, y, img: null as GameObjects.Image | null, frame: -2 };
  });
  return (player: Point) => {
    for (const e of entries) {
      const { door, x, y } = e;
      if (Math.abs(player.x - x) > 1130 || Math.abs(player.y - y) > 760)
        continue;
      const frame = door.locked || (door.sealed && door.elapsed === 0) ? -1 : door.elapsed;
      if (frame !== e.frame) {
        // Keep only the current rolling frame for each doorway.
        const key = "shutter-" + door.label;
        if (!scene.textures.exists(key)) {
          const canvas = document.createElement("canvas");
          canvas.width = 304 * DETAIL;
          canvas.height = 290 * DETAIL;

          scene.textures.addCanvas(key, canvas);
        }
        const texture = scene.textures.get(
          key,
        ) as Phaser.Textures.CanvasTexture;
        const ctx = texture.getContext();
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.save();
        ctx.scale(DETAIL, DETAIL);
        shutter(ctx, door.axis, frame, door.area);
        ctx.restore();
        texture.refresh();
        if (!e.img)
          e.img = scene.add
            .image(x, y, key)
            .setOrigin(0.5, 202 / 290)
            .setScale(1 / DETAIL)
            .setDepth(y + 0.5);
        else e.img.setTexture(key);
        e.frame = frame;
      }
      e.img!.alpha =
        y > player.y && y - player.y < 140 && Math.abs(x - player.x) < 97
          ? 0.48
          : 1;
    }
  };
}
