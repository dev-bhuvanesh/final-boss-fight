import type { Point } from "./world.ts";
export const weapons = [
  {
    name: "Pulse rifle",
    size: 36,
    reload: 78,
    delay: 6,
    pellets: 1,
    damage: 19,
    spread: 0.02,
    range: 14,
  },
  {
    name: "Scatter cannon",
    size: 8,
    reload: 102,
    delay: 35,
    pellets: 9,
    damage: 16,
    spread: 0.54,
    range: 6,
  },
  {
    name: "Arc laser",
    size: 6,
    reload: 112,
    delay: 32,
    pellets: 1,
    damage: 104,
    spread: 0,
    range: 18,
  },
  {
    name: "Blast cannon",
    size: 6,
    reload: 110,
    delay: 38,
    pellets: 1,
    damage: 145,
    spread: 0,
    range: 12,
  },
];
export const BLAST_RADIUS = 2.65;
export type Effect = (kind: string, from: Point, to?: Point) => void;
