import test from "node:test";
import assert from "node:assert/strict";
import { FieldKit } from "../src/progression/FieldKit.js";

test("skills require a parent and spend each point once across chapters", () => {
  const kit = new FieldKit(0);
  assert.equal(kit.learn("power"), false);
  assert.equal(kit.learn("loader"), true);
  assert.equal(kit.learn("loader"), false);
  assert.equal(kit.learn("medic"), false);
  assert.equal(kit.learn("missing"), false);
  const next = new FieldKit(2, kit.serialize());
  assert.equal(next.points, 2);
  assert.equal(next.learn("power"), true);
  assert.equal(next.points, 0);
  assert.equal(new FieldKit(2, next.serialize()).points, 0);
});

import { FINDS, TAPES } from "../src/data/collectibles.js";
import { CAMPAIGN } from "../src/data/campaign.js";

test("each deck has two unique recordings and a module on reachable, free tiles", () => {
  assert.equal(new Set(FINDS.map(item => item.id)).size, CAMPAIGN.length * 3);
  assert.equal(new Set(TAPES.map(t => t.name)).size, 12);
  for (const level of CAMPAIGN) {
    const items = FINDS.filter(item => item.chapter === level.id);
    assert.equal(items.length, 3);
    assert.equal(items.filter(item => item.module).length, 1);
    const key = ([x,z]) => x + "," + z;
    const blocked = new Set([...level.walls,...level.crates,...level.barrels,...(level.breakers ?? []).map(b=>b.cell)].map(key));
    const occupied = new Set([...level.pickups,...level.enemies,level.player,level.exit.cell,
      ...(level.mission?.stations ?? level.doors).map(s=>s.cell)].map(key));
    const queue = [level.player];
    const seen = new Set(queue.map(key));
    for (const [x,z] of queue) {
      for (const cell of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]) {
        if (blocked.has(key(cell)) || seen.has(key(cell))) continue;
        seen.add(key(cell));
        queue.push(cell);
      }
    }
    for (const { id, cell } of items) {
      assert.ok(seen.has(key(cell)) && !occupied.has(key(cell)), id);
      occupied.add(key(cell));
    }
  }
});

test("modules cannot be farmed, tape ending and paid skills survive serialization", () => {
  const kit = new FieldKit(5);
  for (const { id } of FINDS) {
    assert.equal(kit.collect(id), true);
    assert.equal(kit.collect(id), false);
  }
  assert.equal(kit.complete, true);
  assert.equal(kit.points, 12);
  for (const id of ["medic","vitals","plates","loader","steady"]) assert.ok(kit.learn(id));
  const resumed = new FieldKit(5,kit.serialize());
  assert.equal(resumed.points, 4);
  assert.equal(resumed.complete, true);
});

test("every chapter can fund a base skill and limited upgrades require decisions", () => {
  const full = new FieldKit(CAMPAIGN.length - 1);
  for (const { id } of FINDS) full.collect(id);
  for (const id of ["medic", "loader", "stride", "shield", "salvage", "power", "vitals"]) assert.ok(full.learn(id));
  assert.equal(full.points, 1);
  assert.equal(full.learn("plates"), false);
  assert.equal(full.learn("steady"), false);
});
