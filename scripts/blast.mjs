// Bake a 40-frame pixel-art eruption. Noise moves upward through expanding
// lobes, so flame cools into the same plume instead of cross-fading sprites.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
const size = 192,
  sheet = createCanvas(size * 8, size * 5),
  ctx = sheet.getContext("2d");
let seed = 719;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const table = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
const at = (x, y) => table[(x & 255) + ((y & 255) << 8)];
const lerp = (a, b, t) => a + (b - a) * t;
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y);
  return lerp(
    lerp(at(i, j), at(i + 1, j), x - i),
    lerp(at(i, j + 1), at(i + 1, j + 1), x - i),
    y - j,
  );
}
const plumes = Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.4,
    d = i === 0 ? 0 : 12 + rand() * 25;
  return {
    x: Math.cos(a) * d,
    y: Math.sin(a) * d * 0.65,
    r: i === 0 ? 34 : 12 + rand() * 14,
    delay: rand() * 0.09,
  };
});
const fragments = Array.from({ length: 85 }, () => ({
  a: rand() * 6.283,
  v: 36 + rand() * 78,
  h: rand() * 110 + 18,
  life: 0.36 + rand() * 0.63,
}));
const palette = [
  "#25232b",
  "#39333a",
  "#50454a",
  "#705952",
  "#9c442b",
  "#c43b13",
  "#f4570e",
  "#ff8b17",
  "#ffca3b",
  "#fff08b",
  "#fffddd",
];
for (let frame = 0; frame < 40; frame++) {
  const t = frame / 40;
  ctx.save();
  ctx.translate((frame % 8) * size, Math.floor(frame / 8) * size);
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.clip();
  ctx.translate(96, 124);
  const glow = ctx.createRadialGradient(0, -12, 0, 0, -12, 88);
  glow.addColorStop(0, "#fff196");
  glow.addColorStop(0.55, "#ff730095");
  glow.addColorStop(1, "#ff440000");
  ctx.globalAlpha = Math.max(0, 1 - t * 2);
  ctx.fillStyle = glow;
  ctx.fillRect(-90, -104, 180, 180);
  if (t < 0.32) {
    ctx.strokeStyle = "#ffcc6b";
    ctx.lineWidth = 3 - 7 * t;
    ctx.beginPath();
    const r = 87 * (1 - (1 - t / 0.32) ** 3);
    ctx.ellipse(0, 0, r, r * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const clouds = plumes.map((p) => {
    const u = Math.max(0, t - p.delay),
      spread = 1 - Math.exp(-12 * u);
    return {
      x: p.x * spread + u * 7,
      y: p.y * spread - 9 - 56 * u,
      r: p.r * spread * (1 - 0.28 * u),
    };
  });
  for (let y = -122; y < 47; y++)
    for (let x = -75; x <= 75; x++) {
      const z = y + 82 * t;
      const n =
        noise(x / 12, z / 12) * 0.47 +
        noise(x / 5, z / 5) * 0.29 +
        noise(x / 2, z / 2) * 0.16;
      let field = -2;
      for (const p of clouds) {
        if (p.r < 1) continue;
        const dx = x - p.x,
          dy = y - p.y;
        field = Math.max(field, 1 - (dx * dx + dy * dy) / (p.r * p.r));
      }
      if (field + n * 1.7 < 0) continue;
      const heat = 1.23 - 2.13 * t + field * 0.35 + n * 1.3 + 0.002 * y;
      ctx.globalAlpha =
        Math.min(1, (1 - t) * 2.6) * Math.min(1, (field + n * 1.7) * 5);
      ctx.fillStyle =
        palette[Math.max(0, Math.min(10, Math.floor(heat * 8 + 1)))];
      ctx.fillRect(x, y, 1, 1);
    }
  for (const [i, p] of fragments.entries()) {
    if (t >= p.life) continue;
    const u = t / p.life,
      r = p.v * (1 - Math.exp(-4 * t));
    const x = Math.cos(p.a) * r,
      y = Math.sin(p.a) * r * 0.43 - 4 * p.h * u * (1 - u) * p.life;
    ctx.globalAlpha = 1 - u * u;
    ctx.fillStyle = i % 5 === 0 ? "#352727" : u < 0.3 ? "#fffbb2" : "#ff8a24";
    ctx.fillRect(Math.round(x), Math.round(y), i % 5 === 0 ? 4 : 2, 2);
    if (i % 5 !== 0) {
      ctx.strokeStyle = "#ff6814";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(p.a) * 7 * (1 - u), y + 5 * (1 - 2 * u));
      ctx.stroke();
    }
  }
  if (t < 0.15) {
    ctx.globalAlpha = 1 - t / 0.15;
    ctx.fillStyle = "#fffce2";
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const r = i % 2 ? 16 : 38 + rand() * 39;
      ctx.lineTo(
        Math.cos((i * Math.PI) / 18) * r,
        Math.sin((i * Math.PI) / 18) * r * 0.7 - 9,
      );
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
writeFileSync("public/assets/foundry/blast.png", sheet.toBuffer("image/png"));
