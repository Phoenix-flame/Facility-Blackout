import { windupTime } from "../src/enemies/motion.js";
import test from "node:test";
import assert from "node:assert/strict";
import { ENEMY_TYPES } from "../src/data/enemyConfig.js";
import { leadTime, meleeConnects, wantsAttack } from "../src/enemies/combat.js";

test("melee stays committed to a swing, but stepping out or circling dodges it", () => {
  for (const type of ["heavy", "crawler"]) {
    const enemy = { type, config:ENEMY_TYPES[type], state:"attack", lockedYaw:0 };
    const reach = enemy.config.attackRange;
    assert.ok(wantsAttack(enemy, reach+1));
    assert.ok(!meleeConnects(enemy, reach+.05, 0));
    assert.ok(!meleeConnects(enemy, reach-.2, 1.3));
    assert.ok(meleeConnects(enemy, reach, 2*Math.PI-.1));
    enemy.lockedYaw = null;
    assert.ok(!wantsAttack(enemy, reach+.05));
  }
  assert.ok(windupTime("heavy") > windupTime("crawler"));
});

test("ranged units hold their range and lead faster targets within a dodgeable window", () => {
  const drone = {config:ENEMY_TYPES.drone, state:"chase"};
  assert.ok(!wantsAttack(drone, 9.3));
  drone.state = "attack";
  assert.ok(wantsAttack(drone, 9.3));
  assert.ok(!wantsAttack(drone, 10));
  assert.ok(leadTime(6,8.5,1) > leadTime(3,8.5,1));
  assert.ok(leadTime(6,8.5,.65) < leadTime(6,8.5,1));
  assert.ok(leadTime(20,8.5,1.35) < .4);
});
