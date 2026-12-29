import test from "node:test";
import assert from "node:assert/strict";
import { dailyOperation,applyDailyRules,dailyKit,dailyBrief } from "../src/progression/Daily.js";
import { prepareDeck } from "../src/progression/Run.js";
import { CAMPAIGN } from "../src/data/campaign.js";
import { DIFFICULTIES } from "../src/data/gameConfig.js";

test("the daily switches at UTC midnight with one standard loadout and seed",()=>{
  const a = dailyOperation(new Date("2026-03-01T00:00Z"));
  const b = dailyOperation(new Date("2026-03-01T23:59:59Z"));
  const c = dailyOperation(new Date("2026-03-02T00:00Z"));
  assert.deepEqual(a,b);
  assert.notEqual(a.chapter,c.chapter);
  assert.notEqual(a.run.seed,c.run.seed);
  assert.ok(a.solo);
  assert.equal(a.difficultyName,"Operative");
});

test("every rotation applies its announced threat and supply rules",()=>{
  const seen = new Set();
  for(let day=1;day<=30;day++) {
    const {chapter,run} = dailyOperation(new Date(Date.UTC(2026,1,day)));
    const settings = {...DIFFICULTIES.Operative};
    applyDailyRules(settings,run);
    assert.notDeepEqual(settings,DIFFICULTIES.Operative);
    assert.ok(dailyBrief(run).length>20);
    const player = {shield:{charges:0}};
    const weapons = {reserve:{shells:13},unlock(i,n){this.gear=[i,n];}};
    dailyKit({run,player,weapons});
    const deck = prepareDeck(CAMPAIGN[chapter],run,chapter);
    if(run.condition===0) assert.ok(deck.pickups.every(p=>!["health-large","armor-full"].includes(p[2])));
    if(run.condition===1) assert.equal(player.shield.charges,2);
    if(run.condition===2) assert.equal(weapons.reserve.shells,6);
    if(run.condition===3) assert.deepEqual(weapons.gear,[3,90]);
    seen.add(run.condition);
  }
  assert.equal(seen.size,4);
});
