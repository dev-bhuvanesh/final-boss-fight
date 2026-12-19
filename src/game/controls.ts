// Shared radial dead zone and bounded travel for analog input.
export function stickVector(x: number, y: number, dead = 0.16) {
  const magnitude = Math.hypot(x, y);
  if (!Number.isFinite(magnitude) || magnitude <= dead) return { x: 0, y: 0 };
  const scale = Math.min(1, (magnitude - dead) / (1 - dead)) / magnitude;
  return { x: x * scale, y: y * scale };
}
