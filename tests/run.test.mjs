import test from "node:test";
import assert from "node:assert/strict";
import { CAMPAIGN } from "../src/data/campaign.js";
import { zoneAtCell } from "../src/data/zoneConfig.js";
import { createRun, prepareDeck } from "../src/progression/Run.js";

test("seeded loot stays in reachable supply slots within its original sector",()=>{
  const original = structuredClone(CAMPAIGN);
  for (const [i,data] of CAMPAIGN.entries()) {
    const loot = seed=>prepareDeck(data,createRun("campaign",seed),i).pickups;
    const results = loot(587);
    assert.deepEqual(results,loot(587));
    assert.notDeepEqual(results,loot(99723));
    assert.deepEqual(results.map(([x,z])=>[x,z]),data.pickups.map(([x,z])=>[x,z]));
    const sector = list=>list.map(([x,z,t])=>zoneAtCell(x,z,data.zones).id+t).sort();
    assert.deepEqual(sector(results),sector(data.pickups));
    assert.deepEqual(results.find(p=>p[2]==="red-key"),data.pickups.find(p=>p[2]==="red-key"));
  }
  assert.deepEqual(CAMPAIGN,original);
});
