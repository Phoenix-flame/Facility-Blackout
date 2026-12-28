import test from "node:test";
import assert from "node:assert/strict";
import { CombatDirector } from "../src/combat/CombatDirector.js";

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
