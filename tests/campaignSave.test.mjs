import assert from "node:assert/strict";
import test from "node:test";
import { CheckpointManager } from "../src/core/CheckpointManager.js";

test("campaign saves preserve entry, progress and handoff independently of chapter select", () => {
  let value;
  const storage = { getItem:()=>value, setItem:(key,data)=>value=data, removeItem:()=>value=null };
  const snapshot = { chapter:2, level:{}, stats:{}, weapons:{}, player:{ health:90 }, kit:{ learned:["loader"] } };
  const game = { entry:{ snapshot:structuredClone(snapshot) }, createSnapshot:()=>snapshot, difficultyName:"Recruit", hud:{notify(){}} };
  const saves = new CheckpointManager(game, storage);
  snapshot.player.health = 75;
  saves.capture("field", "Field save");
  const fresh = new CheckpointManager(game, storage);
  assert.equal(fresh.read().entry.snapshot.player.health, 90);
  assert.equal(fresh.read().latest.snapshot.player.health, 75);
  game.solo = true;
  snapshot.player.health = 50;
  saves.capture("entry", "Standalone");
  saves.clearCampaign();
  assert.equal(fresh.read().latest.snapshot.player.health, 75);
  game.solo = false;
  const travel = { chapter:3, previous:{ time:60 }, inventory:{ kit:snapshot.kit } };
  saves.persist(travel);
  assert.deepEqual(fresh.read().travel, travel);
  saves.clearCampaign();
  assert.equal(saves.read(), null);
  value = "{bad";
  assert.equal(saves.read(), null);
});
