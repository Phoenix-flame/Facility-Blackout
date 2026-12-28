import { windupTime } from "../src/enemies/motion.js";
import test from "node:test";
import assert from "node:assert/strict";
import { ENEMY_TYPES } from "../src/data/enemyConfig.js";
import { droneSteering, leadTime, meleeConnects, nextState, wantsAttack } from "../src/enemies/combat.js";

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

test("first contact respects reaction time, then losing sight breaks an attack", () => {
  const enemy = {state:"idle",stateTime:2,config:ENEMY_TYPES.sentry};
  assert.equal(nextState(enemy,true,5,1),"alert");
  Object.assign(enemy,{alerted:true,lastKnown:{x:1,z:2},state:"alert",stateTime:.23});
  assert.equal(nextState(enemy,true,5,1.3),"alert");
  assert.equal(nextState(enemy,true,5,.62),"attack");
  enemy.state = "attack";
  assert.equal(nextState(enemy,false,5,1),"investigate");
  enemy.state = "investigate";
  assert.equal(nextState(enemy,false,5,1),"investigate");
  assert.equal(nextState(enemy,true,18,1),"chase");
  enemy.state = "hurt";
  enemy.stateTime = .12;
  assert.equal(nextState(enemy,true,5,1),"hurt");
});

test("drones strafe at range, retreat when hurt and close a large gap", () => {
  const left = droneSteering(6,1,-1);
  const right = droneSteering(6,1,1);
  assert.equal(left.forward,0);
  assert.equal(left.lateral,-right.lateral);
  assert.ok(right.lateral>0);
  assert.ok(droneSteering(3,1,1).forward<0);
  assert.ok(droneSteering(6,.3,1).forward<0);
  assert.ok(droneSteering(9,.3,1).forward>0);
});
