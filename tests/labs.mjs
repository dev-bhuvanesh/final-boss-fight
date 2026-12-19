import assert from "node:assert/strict";
import { Model } from "../src/game/model.ts";
import { cell } from "../src/game/world.ts";
const session = new Model();
session.status = "live";
session.player = { x: 24, y: 18 };
const input = { mx: 0, my: 0, angle: -Math.PI / 2, weapon: 0 };
session.step({ ...input, shoot: true });
assert.equal(session.world.tiles[cell(24, 16)], 0);
assert.equal(session.armor, 32);

session.world.tiles[cell(24, 17)] = 7;
session.reserve.fill(0, 0, 3);
for (let i = 0; i < 7; i++) session.step({ ...input, shoot: true });
assert.deepEqual(session.reserve.slice(0, 3), [18, 4, 2]);
