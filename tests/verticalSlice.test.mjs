import assert from "node:assert/strict";
import { calculateMissionRank, isBetterRank } from "../src/progression/MissionRank.js";
import { TerminalDefense } from "../src/objectives/TerminalDefense.js";
import { DeterministicRandom } from "../src/core/DeterministicRandom.js";
import { GameTime } from "../src/core/GameTime.js";
import { DamageSystem } from "../src/combat/DamageSystem.js";
import { CheckpointManager } from "../src/core/CheckpointManager.js";

const perfect = calculateMissionRank({
  shotsFired:100, shotsHit:100, time:120, secretsFound:1,
  damageReceived:0, optionalCompleted:2, optionalTotal:2
});
assert.equal(perfect.rank, "S");
assert.equal(perfect.score, 100);

const poor = calculateMissionRank({
  shotsFired:100, shotsHit:10, time:600, secretsFound:0,
  damageReceived:200, optionalCompleted:0, optionalTotal:2
});
assert.equal(poor.rank, "D");
assert.equal(isBetterRank("A", "C"), true);
assert.equal(isBetterRank("C", "A"), false);

const events = [];
const game = {
  setObjective:text => events.push(["objective", text]),
  hud:{ setObjectiveProgress:() => {}, notify:text => events.push(["notice", text]) },
  checkpoints:{ capture:id => events.push(["checkpoint", id]) },
  enemies:{
    spawnGroup:(enemies, tag) => events.push(["wave", enemies.length, tag]),
    countAliveByTag:() => 0
  },
  level:{ unlockExtraction:() => events.push(["unlock"]) },
  stats:{ score:0 }
};
const defense = new TerminalDefense(game);
defense.prepare();
assert.equal(defense.stage, "preparation");
assert.equal(defense.start(), true);
defense.update(40);
assert.equal(defense.stage, "completed");
assert.equal(events.filter(event => event[0] === "wave").length, 3);
assert.ok(events.some(event => event[0] === "checkpoint" && event[1] === "before-defense"));
assert.ok(events.some(event => event[0] === "checkpoint" && event[1] === "before-extraction"));

const randomA = new DeterministicRandom(12345);
randomA.next();
const savedRandomState = randomA.serialize();
const expectedSequence = [randomA.next(), randomA.next(), randomA.next()];
const randomB = new DeterministicRandom(1);
randomB.restore(savedRandomState);
assert.deepEqual([randomB.next(), randomB.next(), randomB.next()], expectedSequence);

const time = new GameTime();
time.triggerSlowMotion(1, .5);
const frozenState = time.serialize();
assert.equal(time.step(.5, false), 0);
assert.deepEqual(time.serialize(), frozenState);
assert.equal(time.step(.5, true), .25);

let damageCalls = 0;
const impactMaterials = [];
const damageGame = {
  impacts:{ emit:material => impactMaterials.push(material) },
  audio:{},
  player:null
};
const damage = new DamageSystem(damageGame);
const target = {
  alive:true, materialType:"flesh", position:{},
  receiveDamage:() => damageCalls++
};
assert.equal(damage.enemy(target, 10, { eventId:"shot:1" }), true);
assert.equal(damage.enemy(target, 10, { eventId:"shot:1" }), false);
assert.equal(damageCalls, 1);
assert.deepEqual(impactMaterials, ["flesh"]);

let restartedWith = null;
const liveSnapshot = { objective:"defend", randomState:123, inventory:["energy"] };
const checkpointGame = {
  createSnapshot:() => liveSnapshot,
  hud:{ notify:() => {} },
  start:options => { restartedWith = options; }
};
const checkpoints = new CheckpointManager(checkpointGame);
checkpoints.capture("before-defense", "CONTROL ROOM SECURED");
const capturedState = checkpoints.latest.snapshot.randomState;
liveSnapshot.randomState = 999;
await checkpoints.restart();
assert.equal(capturedState, 123);
assert.equal(restartedWith.checkpoint.snapshot.objective, "defend");

console.log("Vertical-slice tests passed.");
