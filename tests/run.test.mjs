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

import { ChapterMission } from "../src/objectives/ChapterMission.js";
import { ending } from "../src/progression/Ending.js";
import { CALLS } from "../src/objectives/Distress.js";

test("the bypass leaves water and changes the next deck only on that run",()=>{
  const run = createRun();
  run.choices.flood = "bypass";
  const m = new ChapterMission(prepareDeck(CAMPAIGN[1],run,1).mission);
  assert.equal(m.use("W"),"inactive");
  assert.equal(m.use("E"),"ready");
  assert.equal(m.water,.5);
  assert.equal(prepareDeck(CAMPAIGN[2],run,2).enemies.length,CAMPAIGN[2].enemies.length+2);
  assert.equal(prepareDeck(CAMPAIGN[2],createRun(),2).enemies.length,CAMPAIGN[2].enemies.length);
});

test("public broadcast requires the press relay and a longer defense after restore",()=>{
  const run = createRun();
  run.choices.signal = "public";
  const spec = prepareDeck(CAMPAIGN[4],run,4).mission;
  const m = new ChapterMission(spec);
  m.use("L"); m.use("R");
  assert.equal(m.use("T"),"offline");
  m.use("P");
  assert.equal(m.use("T"),"transmitting");
  m.transmit(16,true);
  const retry = new ChapterMission(spec);
  retry.restore(m.serialize());
  assert.equal(retry.ready,false);
  assert.equal(retry.transmit(8,true),"sent");
  assert.equal(spec.waves.length,3);
  assert.equal(prepareDeck(CAMPAIGN[5],run,5).enemies.length,CAMPAIGN[5].enemies.length+2);
});

test("the rescue tally and broadcast route lead to four endings plus the inquiry",()=>{
  const titles = new Set();
  for (const signal of ["dispatch","public"]) for (const status of ["lost","saved"]) {
    const run = createRun();
    run.choices.signal = signal;
    for (const id of Object.keys(CALLS)) run.responders[id] = status;
    titles.add(ending(run,false).title);
    assert.ok(ending(run,true).report.includes("twelve tapes"));
  }
  assert.equal(titles.size,4);
});

import { FieldKit } from "../src/progression/FieldKit.js";
import { combatSettings } from "../src/progression/Run.js";
import { DIFFICULTIES } from "../src/data/gameConfig.js";
import { CheckpointManager } from "../src/core/CheckpointManager.js";

test("NG+ inherits gear and free skills, resets finds and scales difficulty exactly once",()=>{
  const storage = new Map();
  const game = {weapons:{serialize:()=>({owned:[true,true],heat:90})},player:{armor:33,shield:{charges:2}},
    kit:{learned:new Set(["medic","vitals"])}};
  const saves = new CheckpointManager(game,{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)});
  assert.equal(saves.loadout(),null);
  assert.ok(saves.saveLoadout());
  const inventory = saves.loadout();
  assert.equal(inventory.weapons.heat,0);
  assert.equal(inventory.armor,33);
  const kit = new FieldKit(0,inventory.kit);
  assert.ok(kit.has("vitals"));
  assert.equal(kit.tapeCount,0);
  assert.ok(kit.learn("loader"));
  assert.equal(new FieldKit(0,kit.serialize()).points,0);
  const base = DIFFICULTIES.Operative;
  assert.equal(combatSettings(base,createRun("plus")).health,1.35);
  assert.equal(base.health,1);
  game.solo = true;
  assert.equal(saves.saveLoadout(),false);
});
