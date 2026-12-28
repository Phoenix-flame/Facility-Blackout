import assert from "node:assert/strict";
import { CAMPAIGN } from "../src/data/campaign.js";
import { ChapterMission } from "../src/objectives/ChapterMission.js";
import { DeterministicRandom } from "../src/core/DeterministicRandom.js";
import { calculateMissionRank } from "../src/progression/MissionRank.js";
import { PLAYER } from "../src/data/playerConfig.js";
import { TILE } from "../src/data/worldConfig.js";

const [, flood, ward, echo, signal, storm] = CAMPAIGN;
assert.equal(new Set(CAMPAIGN.map(level => level.id)).size, 6);

function distances(level, origin) {
  const blocked = new Set([...level.walls, ...level.crates].map(cell => cell.join()));
  const steps = new Map([[origin.join(), 0]]);
  const queue = [origin];
  assert.ok(!blocked.has(origin.join()));
  while (queue.length) {
    const [x,z] = queue.shift();
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next = [x+dx,z+dz];
      if (blocked.has(next.join()) || steps.has(next.join())) continue;
      assert.ok(next[0] >= 0 && next[0] < level.size.width && next[1] >= 0 && next[1] < level.size.height);
      steps.set(next.join(), steps.get([x,z].join()) + 1);
      queue.push(next);
    }
  }
  return steps;
}

for (const level of CAMPAIGN.slice(1)) {
  const steps = distances(level, level.player);
  for (const [x,z] of [...level.mission.stations.map(item => item.cell), level.exit.cell, ...(level.mission.waves?.flatMap(wave=>wave.enemies) ?? []), ...level.enemies, ...level.pickups]) {
    assert.ok(steps.has([x,z].join()), `${level.name} unreachable cell ${x},${z}`);
  }
}

for (const [first, second] of ["WE","EW"]) {
  const mission = new ChapterMission(flood.mission);
  assert.equal(mission.water, 1);
  assert.equal(mission.use(first), "progress");
  assert.equal(mission.use(first), "inactive");
  assert.equal(mission.water, .5);
  mission.tick(46);
  assert.equal(mission.use(second), "ready");
  assert.equal(mission.water, 0);
  assert.equal(mission.bonusEarned, false);
  assert.equal(mission.ready, true);
}

for (const [index, phrase] of echo.mission.phrases.entries()) {
  const mission = new ChapterMission(echo.mission, { next:() => index / echo.mission.phrases.length });
  assert.equal(mission.phrase, phrase);
  assert.equal(mission.use(phrase[0]), "progress");
  const saved = mission.serialize();
  assert.equal(mission.use(phrase[2]), "wrong");
  assert.equal(mission.completed.length, 0);
  for (const id of phrase) mission.use(id);
  assert.equal(mission.ready, true);
  assert.equal(mission.bonusEarned, false);
  const resumed = new ChapterMission(echo.mission, new DeterministicRandom(123));
  resumed.restore(saved);
  assert.equal(resumed.phrase, phrase);
  for (const id of phrase.slice(1)) resumed.use(id);
  assert.equal(resumed.bonusEarned, true);
}

const relay = new ChapterMission(storm.mission);
const core = storm.mission.stations[0];
const cells = distances(storm, core.cell).get(storm.exit.cell.join());
assert.ok(cells * TILE / PLAYER.sprintSpeed < storm.mission.bonusTime);
assert.equal(relay.use(core.id), "ready");
relay.tick(5);
const restored = new ChapterMission(storm.mission);
restored.restore(relay.serialize());
assert.equal(restored.remaining, storm.mission.seconds - 5);
assert.equal(restored.use(core.id), "inactive");
assert.equal(restored.tick(17), true);
assert.equal(restored.ready, false);
assert.equal(restored.tick(1), false);
assert.equal(restored.use(core.id), "ready");
assert.equal(restored.remaining, storm.mission.seconds);
assert.equal(restored.bonusEarned, true);
assert.equal(calculateMissionRank({
  shotsFired:1, shotsHit:1, time:90, damageReceived:0, optionalCompleted:1, optionalTotal:1, hasSecret:false
}).score, 100);

console.log("Campaign routes, objectives, ranking and recovery passed.");

for (const [first, second] of ["AB","BA"]) {
  const mission = new ChapterMission(ward.mission);
  assert.equal(mission.use(first), "empty");
  assert.equal(mission.use("O"), "loaded");
  assert.equal(mission.use("O"), "inactive");
  assert.equal(mission.use(first), "progress");
  assert.equal(mission.use(second), "empty");
  mission.use("O");
  const restored = new ChapterMission(ward.mission);
  restored.restore(mission.serialize());
  assert.equal(restored.use(first), "inactive");
  assert.equal(restored.use(second), "ready");
  assert.equal(restored.bonusEarned, true);
  assert.equal(restored.use("O"), "inactive");
}

for (const leave of [true,false]) {
  const mission = new ChapterMission(signal.mission);
  assert.equal(mission.use("T"), "offline");
  mission.use("R");
  mission.use("L");
  assert.equal(mission.use("T"), "transmitting");
  assert.equal(mission.use("T"), "inactive");
  assert.equal(mission.transmit(8, true), "halfway");
  if (leave) mission.transmit(20, false);
  assert.equal(mission.upload.seconds, 8);
  const resumed = new ChapterMission(signal.mission);
  resumed.restore(mission.serialize());
  assert.equal(resumed.transmit(8, true), "sent");
  assert.equal(resumed.ready, true);
  assert.equal(resumed.bonusEarned, !leave);
  assert.equal(resumed.transmit(1, true), undefined);
}
