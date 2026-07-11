import assert from "node:assert/strict";
import { calculateMissionRank, isBetterRank } from "../src/progression/MissionRank.js";
import { TerminalDefense } from "../src/objectives/TerminalDefense.js";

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

console.log("Vertical-slice tests passed.");
