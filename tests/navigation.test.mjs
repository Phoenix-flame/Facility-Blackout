import test from "node:test";
import assert from "node:assert/strict";
import { findRoute, clearRoute, waypointKey } from "../src/enemies/navigation.js";

const enemy = {id:1,radius:.7,position:{x:6,z:10}};
const goal = {x:18,z:10};
const level = {
  props:[],
  isSolidWorld(x,z,r) { return x-r<4 || z-r<4 || x+r>24 || z+r>16; }
};

test("a route around a live crate clears the whole body and shortens once it breaks", () => {
  const crate = {type:"crate",active:true,solid:true,box:{min:{x:9.15,z:9.15}, max:{x:10.85,z:10.85}}};
  const room = {...level,props:[crate]};
  const route = findRoute(room,enemy,goal,new Map());
  assert.ok(route.length>1);
  let from = enemy.position;
  for (const to of route) {
    assert.ok(clearRoute(room,from,to,enemy.radius));
    from = to;
  }
  assert.equal(from,goal);
  crate.active = false;
  assert.deepEqual(findRoute(room,enemy,goal,new Map()),[goal]);
});

test("a reserved doorway is still usable and a closed wall has no route", () => {
  let open = true;
  const room = {...level,isSolidWorld(x,z,r) {
    return level.isSolidWorld(x,z,r) || (x+r>12 && x-r<16 && (!open || z+r>8));
  }};
  const reserved = new Map([[waypointKey({x:14,z:6}),2]]);
  const route = () => findRoute(room,enemy,goal,reserved);
  assert.ok(route().some(p=>p.z===6));
  open = false;
  assert.deepEqual(route(),[]);
});
