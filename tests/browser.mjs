import assert from "node:assert/strict";
export default async function (p) {
  const get = () =>
    p.evaluate(() => {
      const g = window.factory.g;
      return [
        g.status,
        g.hp,
        g.cellsDestroyed,
        g.ammo,
        g.player,
        g.weapon,
        g.tick,
        g.mission,
        g.armor,
        g.reload,
      ];
    });
  console.log(await get());
  await p.mouse.move(192, 388);
  await p.mouse.down();
  await p.waitForTimeout(900);
  await p.mouse.up();
  console.log(await get());
  assert((await get())[3][0] < 36);
  await p.keyboard.down("d");
  await p.keyboard.down("2");
  await p.waitForTimeout(580);
  await p.keyboard.up("2");
  await p.keyboard.up("d");
  console.log(await get());
  assert((await get())[4].x > 12);
  assert.equal((await get())[5], 1);
  await p.mouse.down();
  await p.waitForTimeout(430);
  await p.mouse.up();
  assert((await get())[3][1] < 8);
  await p.keyboard.press("Escape");
  console.log(await get());
  await p.click("#resume");
  await p.evaluate(() => {
    const g = window.factory.g;
    g.armor = 0;
    g.hp = 1;
    g.hurt = 0;
    g.damage(10);
  });
  await p.waitForSelector("#restart", { timeout: 4000 });
  console.log(await get());
  assert.equal((await get())[0], "lost");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(400);
  console.log(await get());
  assert.equal((await get())[8], 50);
  await p.keyboard.down("d");
  await p.waitForFunction(() => window.factory.g.nearby);
  await p.keyboard.up("d");
  await p.keyboard.press("e");
  await p.waitForTimeout(400);
  console.log(await get());
  assert.equal((await get())[7], 3);
  await p.screenshot({ path: "/tmp/mission.png" });
}
