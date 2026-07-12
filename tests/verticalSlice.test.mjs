import assert from "node:assert/strict";
import { calculateMissionRank, isBetterRank } from "../src/progression/MissionRank.js";
import { TerminalDefense } from "../src/objectives/TerminalDefense.js";
import { DeterministicRandom } from "../src/core/DeterministicRandom.js";
import { GameTime } from "../src/core/GameTime.js";
import { DamageSystem } from "../src/combat/DamageSystem.js";
import { CheckpointManager } from "../src/core/CheckpointManager.js";
import { TERMINAL_DEFENSE } from "../src/data/missionConfig.js";
import { LEVEL_DEFINITION } from "../src/data/levelDefinition.js";
import { horizontalDistance, isWithinPickupRange, PICKUP_COLLECTION_RADIUS } from "../src/shared/spatial.js";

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

const blocked = new Set([
  ...LEVEL_DEFINITION.walls.map(([x, z]) => `${x},${z}`),
  ...LEVEL_DEFINITION.doors.map(door => `${door.cell[0]},${door.cell[1]}`)
]);
const reachable = new Set();
const queue = [[...LEVEL_DEFINITION.switch.cell]];
const cellKey = (x, z) => `${x},${z}`;
reachable.add(cellKey(...queue[0]));
while (queue.length) {
  const [x, z] = queue.shift();
  for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const nextX = x + dx, nextZ = z + dz, key = cellKey(nextX, nextZ);
    if (nextX < 0 || nextZ < 0 || nextX >= LEVEL_DEFINITION.size.width || nextZ >= LEVEL_DEFINITION.size.height) continue;
    if (blocked.has(key) || reachable.has(key)) continue;
    reachable.add(key);
    queue.push([nextX, nextZ]);
  }
}
for (const [waveIndex, wave] of TERMINAL_DEFENSE.waves.entries()) {
  for (const [x, z, type] of wave.enemies) {
    assert.ok(reachable.has(cellKey(x, z)), `Wave ${waveIndex + 1} ${type} at [${x},${z}] must be reachable from the control room`);
  }
}
for (const [x, z] of TERMINAL_DEFENSE.fallbackCells) {
  assert.ok(reachable.has(cellKey(x, z)), `Fallback cell [${x},${z}] must be reachable from the control room`);
}

let relocationCount = 0;
const relocationGame = {
  setObjective:() => {},
  hud:{ setObjectiveProgress:() => {}, notify:() => {} },
  checkpoints:{ capture:() => {} },
  enemies:{
    spawnGroup:() => {},
    countAliveByTag:() => 2,
    relocateTaggedToReachableArea:() => relocationCount++
  },
  level:{ unlockExtraction:() => {} },
  stats:{ score:0 }
};
const relocationDefense = new TerminalDefense(relocationGame);
relocationDefense.prepare();
relocationDefense.start();
relocationDefense.update(40);
relocationDefense.update(1);
assert.equal(relocationCount, 1, "Surviving defense enemies must be relocated exactly once");
assert.equal(relocationDefense.serialize().finalRelocationDone, true);

const floorItem = { x:10, y:.58, z:10 };
const standingPlayer = { x:10, y:1.68, z:10 };
assert.equal(horizontalDistance(floorItem, standingPlayer), 0);
assert.equal(isWithinPickupRange(floorItem, standingPlayer), true, "Vertical height must not prevent collection");
assert.equal(isWithinPickupRange(floorItem, { x:10+PICKUP_COLLECTION_RADIUS+.01, y:1.68, z:10 }), false);

console.log("Vertical-slice tests passed.");
