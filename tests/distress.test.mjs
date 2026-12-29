import test from "node:test";
import assert from "node:assert/strict";
import { CALLS, Distress } from "../src/objectives/Distress.js";
import { CAMPAIGN } from "../src/data/campaign.js";
import { FINDS } from "../src/data/collectibles.js";

test("responders time out only after accepting the call and cannot be farmed",()=>{
  const rescue = new Distress("facility");
  rescue.tick(90);
  assert.equal(rescue.remaining,45);
  rescue.use();
  rescue.tick(13.5);
  const retry = new Distress("facility");
  retry.restore(rescue.serialize());
  assert.equal(retry.remaining,31.5);
  assert.equal(retry.tick(31.5),true);
  assert.equal(retry.use(),false);
  assert.equal(retry.status,"lost");
  rescue.use();
  rescue.tick(50);
  assert.equal(rescue.status,"saved");
  assert.equal(rescue.use(),false);
});

test("both legs of each SOS are reachable without going through a door or occupied cell",()=>{
  for (const data of CAMPAIGN) {
    const {beacon,shelter,supply} = CALLS[data.id];
    const key = ([x,z])=>x+","+z;
    const blocked = new Set([...data.walls,...data.crates,...data.barrels,...data.doors.map(d=>d.cell)].map(key));
    const occupied = new Set([...data.pickups,...data.enemies,data.player,data.exit.cell,
      ...(data.mission?.stations ?? data.breakers).map(s=>s.cell),
      ...FINDS.filter(f=>f.chapter===data.id).map(f=>f.cell)].map(key));
    const queue = [data.player], seen = new Set(queue.map(key));
    for (const [x,z] of queue) {
      for (const next of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]) {
        if (blocked.has(key(next)) || seen.has(key(next))) continue;
        seen.add(key(next));
        queue.push(next);
      }
    }
    for (const cell of [beacon,shelter,supply].filter(Boolean)) {
      assert.ok(seen.has(key(cell)) && !occupied.has(key(cell)),data.id+" "+cell);
      occupied.add(key(cell));
    }
  }
});

test("guard progress pauses away from the survivor while the SOS clock runs",()=>{
  const rescue = new Distress("signal");
  rescue.use();rescue.use();
  rescue.tick(3,true);rescue.tick(8,false);
  assert.equal(rescue.remaining,34);
  assert.equal(rescue.hold,3);
  assert.equal(rescue.use(),false);
  const retry = new Distress("signal");
  retry.restore(rescue.serialize());
  assert.equal(retry.tick(3,true),true);
  assert.equal(retry.status,"saved");
  assert.equal(retry.tick(4,true),false);
  rescue.tick(33,false);rescue.tick(5,true);
  assert.equal(rescue.status,"lost");
});

test("supply missions require the kit before opening the hatch",()=>{
  const rescue = new Distress("ward");
  rescue.use();
  assert.equal(rescue.target,rescue.call.supply);
  rescue.use();
  assert.equal(rescue.target,rescue.call.shelter);
  rescue.use();
  assert.equal(rescue.status,"saved");
});
