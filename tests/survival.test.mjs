import {test} from "node:test";
import assert from "node:assert/strict";
import {CAMPAIGN} from "../src/data/campaign.js";
import {DeterministicRandom} from "../src/core/DeterministicRandom.js";
import {entrances,Survival,wavePlan} from "../src/objectives/Survival.js";

test("waves use free, unique entrances away from the player, with a bounded population",()=>{
  const deck = CAMPAIGN[2], random = new DeterministicRandom(11);
  const key = ([x,z])=>x+","+z;
  const blocked = new Set([...deck.walls,...deck.crates,...deck.barrels,deck.exit.cell].map(key));
  for (const cell of entrances) assert.ok(!blocked.has(key(cell)),key(cell));
  for (const player of entrances) for (const wave of [1,3,6,40]) {
    const spawns = wavePlan(wave,player,random);
    assert.ok(spawns.length>=3 && spawns.length<=12);
    assert.equal(new Set(spawns.map(key)).size,spawns.length);
    assert.ok(spawns.every(([x,z])=>Math.hypot(x-player[0],z-player[1])>=2.5));
  }
});

test("clears resupply once, open the lift on wave three and keep increasing the threat",()=>{
  const mission = new Survival({type:"survival"});
  let healed=0,opens=0;
  const enemies = {
    items:[],retireWave(){this.items=[];},
    spawnGroup(list){this.items=list.map(()=>({maxHealth:100,config:{damage:10}}));},
    countAliveByTag(){return this.items.length;},alertNearby(){}
  };
  const game = {enemies,stats:{score:0},hud:{setObjectiveProgress(){},notify(){}},audio:{tone(){}},
    player:{position:{x:42,z:62},shield:{charges:0},heal:n=>healed+=n},weapons:{addAmmo(){}},
    level:{syncMission:()=>opens++},random:new DeterministicRandom(4)};
  for(let i=1;i<=5;i++){
    mission.tick(9,game);
    assert.equal(mission.wave,i);
    assert.equal(mission.ready,i>3);
    assert.ok(enemies.items[0].health>=100+7*(i-1));
    enemies.items.length=0;
    mission.tick(.1,game);
    mission.tick(.1,game);
    assert.equal(healed,i*20);
  }
  assert.equal(opens,1);
  assert.equal(game.player.shield.charges,1);
});
