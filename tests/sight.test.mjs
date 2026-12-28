import test from "node:test";
import assert from "node:assert/strict";
import { sightBlockers, sightPolygon } from "../src/ui/sight.js";
import { ENEMY_TYPES } from "../src/data/enemyConfig.js";

const origin = {x:6,z:10};
const box = (x,z,w,h) => ({min:{x,z}, max:{x:x+w,z:z+h}});
const east = points => points.find(p => p.z===origin.z && p.x>origin.x).x;

test("each enemy's sight reaches its detection range in every open direction", () => {
  for (const {detect} of Object.values(ENEMY_TYPES)) {
    const points = sightPolygon(origin,detect,[]);
    for (const p of points) assert.ok(Math.abs(Math.hypot(p.x-origin.x,p.z-origin.z)-detect)<1e-8);
    assert.ok(points.some(p=>p.x<origin.x) && points.some(p=>p.x>origin.x));
  }
});

test("walls, door state and destroyed crates change the nearest visible edge", () => {
  const door = {cell:[3,2],passable:false};
  const crate = {active:true,box:box(8,9,1.7,1.7)};
  const level = {wallBoxes:[box(20,8,4,4)], doors:[door], crates:[crate]};
  const edge = () => east(sightPolygon(origin,22,sightBlockers(level)));
  assert.equal(edge(),8);
  crate.active = false;
  assert.equal(edge(),12);
  door.passable = true;
  assert.equal(edge(),20);
  assert.equal(level.wallBoxes.length,1);
});

test("rays reach through narrow openings and never cross the adjacent walls", () => {
  const points = sightPolygon(origin,16,[box(10,-10,4,19.9),box(10,10.1,4,20)]);
  assert.equal(east(points),22);
  for (const p of points) {
    if (p.x > 10.001) assert.ok(Math.abs((p.z-10)*4/(p.x-6)) <= .10001);
  }
});
