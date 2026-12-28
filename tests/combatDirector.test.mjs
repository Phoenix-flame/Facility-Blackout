import test from "node:test";
import assert from "node:assert/strict";
import { CombatDirector } from "../src/combat/CombatDirector.js";
import { advanceWaves } from "../src/combat/reinforcements.js";
import { CAMPAIGN } from "../src/data/campaign.js";
import { ChapterMission } from "../src/objectives/ChapterMission.js";
import { TerminalDefense } from "../src/objectives/TerminalDefense.js";

function fixture() {
  const director = new CombatDirector();
  const game = {
    player:{health:100,maxHealth:100},
    enemies:{items:[]},
    level:{zoneManager:{isPositionActive:p=>p.active}},
    stats:{damageReceived:0,enemiesDefeated:0}
  };
  const advance = (seconds, fps=60) => {
    for (let i=0;i<Math.round(seconds*fps);i++) director.update(1/fps,game);
  };
  return {game,director,advance};
}

test("only active threats raise pressure, which decays after escaping", () => {
  const {game,director,advance} = fixture();
  game.enemies.items = Array.from({length:4},()=>({
    alive:true, position:{active:false}, state:"attack", config:{ranged:true}
  }));
  advance(2);
  assert.equal(director.pressure,0);
  for (const enemy of game.enemies.items) enemy.position.active = true;
  advance(2);
  assert.equal(director.mode,"recover");
  assert.ok(director.recoveryScale>1);
  assert.equal(director.openingDelay(),0);
  assert.ok(director.openingDelay()>.2);
  for (const enemy of game.enemies.items) enemy.alive = false;
  advance(4);
  assert.equal(director.mode,"steady");
  assert.equal(director.recoveryScale,1);
  assert.equal(director.openingDelay(),0);
});

test("recent damage overrides a fast clear and stays in recovery through the spike", () => {
  const {game,director,advance} = fixture();
  game.stats.enemiesDefeated = 3;
  advance(1);
  assert.equal(director.mode,"push");
  game.player.health = 76;
  game.stats.damageReceived = 24;
  advance(.8);
  assert.equal(director.mode,"recover");
  advance(12);
  assert.equal(director.mode,"steady");
  game.player.health = 25;
  advance(1);
  assert.equal(director.mode,"recover");
});

test("pacing uses game time and restores recent events without replaying older stats", () => {
  const {game,director,advance} = fixture();
  game.stats.damageReceived=60;
  game.stats.enemiesDefeated=7;
  director.restore(undefined,game.stats);
  advance(1);
  assert.equal(director.mode,"steady");
  game.stats.damageReceived+=30;
  advance(.1);
  director.openingDelay();
  const saved = JSON.parse(JSON.stringify(director.serialize()));
  director.update(0,game);
  assert.deepEqual(director.serialize(),saved);
  const resumed = new CombatDirector();
  resumed.restore(saved,game.stats);
  for (const d of [director,resumed]) d.update(.1,game);
  assert.deepEqual(resumed.serialize(),director.serialize());
});

function encounter(mode, survivors = 0) {
  const groups = [];
  const game = {
    director:{mode}, groups, survivors,
    enemies:{
      countAliveByTag:() => game.survivors,
      spawnGroup:(enemies,tag) => groups.push([tag,enemies.length])
    },
    checkpoints:{capture() {}}, setObjective() {},
    hud:{notify() {}, setObjectiveProgress:(_,label) => game.label = label}
  };
  return game;
}

function startDefense(game) {
  const defense = new TerminalDefense(game);
  defense.prepare();
  assert.ok(defense.start());
  return defense;
}

test("control room waves use bounded windows at different frame rates", () => {
  for (const [mode,survivors,second,third] of [
    ["push",0,8,20], ["steady",0,11,23], ["push",1,11,23],
    ["push",2,15,27], ["recover",0,15,27]
  ]) {
    for (const fps of [20,30,60,120]) {
      const game = encounter(mode,survivors);
      const defense = startDefense(game);
      for (let frame=1;frame<=33*fps;frame++) {
        defense.update(1/fps);
        const t = frame/fps;
        assert.equal(game.groups.length, t < second ? 1 : t < third ? 2 : 3);
        if (t === second-2 || t === third-2) assert.match(game.label,/WAVE IN 2s/);
      }
      assert.deepEqual(game.groups, Array(3).fill(["terminal-defense",3]));
      assert.ok(Math.abs(defense.remaining-1)<1e-8);
    }
  }
});

test("clearing a backlog gives warning and a restored countdown cannot move", () => {
  const game = encounter("push",3);
  const defense = startDefense(game);
  defense.update(12);
  assert.equal(defense.dueAt,null);
  game.survivors = 0;
  defense.update(.05);
  assert.equal(defense.dueAt,14);
  const resumed = new TerminalDefense(game);
  resumed.restore(JSON.parse(JSON.stringify(defense.serialize())));
  game.director.mode = "recover";
  resumed.update(0);
  assert.match(game.label,/WAVE IN 2s/);
  resumed.update(1);
  assert.match(game.label,/WAVE IN 1s/);
  assert.equal(game.groups.length,1);
  resumed.update(1);
  assert.equal(game.groups.length,2);
  assert.doesNotMatch(game.label,/WAVE IN/);
});

const broadcast = CAMPAIGN.find(level=>level.id==="signal").mission;

test("Dead Air pauses scheduled arrivals with the link and resumes exactly once", () => {
  for (const [mode,arrival] of [["push",6],["steady",8],["recover",10]]) {
    const game = encounter(mode);
    const mission = new ChapterMission(broadcast);
    for (const station of ["L","R","T"]) mission.use(station);
    const advance = (dt=0) => {
      mission.transmit(dt,true);
      advanceWaves(game,"broadcast",broadcast.waves,mission.upload,mission.upload.seconds,dt);
    };
    advance();
    advance(arrival-2);
    assert.deepEqual(game.groups,[["broadcast",3]]);
    assert.match(mission.progress[1],/WAVE IN 2s/);
    mission.transmit(20,false);
    mission.restore(JSON.parse(JSON.stringify(mission.serialize())));
    assert.match(mission.progress[1],/RETURN TO T.*WAVE IN 2s/);
    game.director.mode = "steady";
    advance(2);
    assert.deepEqual(game.groups,[["broadcast",3],["broadcast",2]]);
    mission.restore(mission.serialize());
    advance(16-arrival);
    assert.equal(game.groups.length,2);
    assert.ok(mission.ready && !mission.bonusEarned);
  }
});

test("legacy Dead Air checkpoints infer the old halfway spawn", () => {
  const mission = new ChapterMission(broadcast);
  for (const seconds of [7,8,9]) {
    mission.restore({...mission.serialize(),upload:{seconds,interrupted:false,paused:false}});
    assert.equal(mission.upload.nextWave,seconds < 8 ? 1 : 2);
    assert.equal(mission.upload.dueAt,null);
  }
});
