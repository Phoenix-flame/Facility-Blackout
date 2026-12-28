import assert from "node:assert/strict";
import test from "node:test";
import { WeaponSystem } from "../src/weapons/WeaponSystem.js";
import { DeterministicRandom } from "../src/core/DeterministicRandom.js";

// Identity camera for checking the shot pattern without a WebGL context.
class TestVector {
  clone() { return new TestVector(); }
  set(x,y,z) { Object.assign(this,{x,y,z}); return this; }
  normalize() {
    const length = Math.hypot(this.x,this.y,this.z);
    return this.set(this.x/length,this.y/length,this.z/length);
  }
  applyQuaternion() { return this; }
}

function equip(index = 0) {
  const tones = [], rays = [];
  const game = {
    player:{ velocity:{ length:()=>0 }, addRecoil() {} },
    camera:{ position:new TestVector(), zoom:1, updateProjectionMatrix() {} },
    stats:{ shotsFired:0, shotsHit:0, damageDealt:0 },
    random:new DeterministicRandom(123), settings:{ bob:true },
    audio:{ tone:key=>tones.push(key) }, hud:{ notify() {} }, emitSound() {},
    enemies:{ raycast() {} }, level:{ raycast(o,d) { rays.push(d); } }
  };
  const w = new WeaponSystem(game, { getContext() {} });
  w.draw = () => {};
  w.owned.fill(true);
  w.index = index;
  function step(seconds, buttons = {}, key = "") {
    w.update(seconds, { mouse:{dx:0, dy:0, ...buttons}, consume:code=>code===key }, 0);
  }
  function wait(seconds, buttons) {
    for (let i=0; i<Math.round(seconds*100); i++) step(.01,buttons);
  }
  const fire = () => step(.01,{ left:true, leftPressed:true });
  return { w, game, rays, tones, step, wait, fire };
}

test("automatic fire keeps its cadence and recovers accuracy after a burst", () => {
  for (const fps of [20,30,60,144]) {
    const {w,step,wait,fire} = equip(2);
    const rested = w.spread;
    fire();
    for (let i=0;i<fps*2;i++) step(1/fps,{left:true});
    assert.equal(w.magazines[2],10);
    assert.ok(w.spread>rested);
    wait(.7);
    assert.equal(w.spread,rested);
  }
});

test("semi-auto buffers an early tap once and never repeats while held", () => {
  const {w,fire,wait} = equip();
  fire();
  wait(.21);
  fire();
  wait(.6,{left:true});
  assert.equal(w.magazines[0],10);
});

test("focus zooms in, tightens the cone and resets on release", () => {
  const {w,game,wait} = equip();
  const rested = w.spread;
  wait(.5,{right:true});
  assert.equal(game.camera.zoom,w.current.zoom);
  assert.ok(w.spread<rested);
  wait(.5);
  assert.equal(game.camera.zoom,1);
  game.player.velocity.length = () => 6;
  assert.ok(w.spread>rested);
});

test("a scatter shot has a center pellet and a bounded pattern with one confirmation", () => {
  const {w,game,fire,rays,tones} = equip(1);
  const enemy = {alive:true,config:{}};
  game.enemies.raycast = () => ({enemy,weakPoint:rays.length===2});
  game.damage = {createId(){},enemy:()=>true};
  fire();
  assert.equal(rays.length,8);
  assert.equal(Math.hypot(rays[0].x,rays[0].y),0);
  for (const ray of rays) assert.ok(Math.hypot(ray.x,ray.y)/-ray.z <= w.spread + 1e-8);
  assert.equal(game.stats.shotsHit,8);
  assert.equal(w.shotHit,2);
  assert.equal(tones.filter(key=>key==="confirm").length,1);
});

test("scatter reload inserts one shell at a time and fire interrupts it", () => {
  const {w,wait,fire} = equip(1);
  w.magazines[1]=0;
  w.reserve.shells=5;
  w.reload();
  wait(.48);
  assert.equal(w.magazines[1],0);
  wait(.25);
  assert.equal(w.magazines[1],2);
  fire();
  wait(1);
  assert.equal(w.reloadTimer,0);
  assert.equal(w.magazines[1],1);
  assert.equal(w.reserve.shells,3);
  w.reload();
  wait(1.1);
  assert.equal(w.magazines[1],4);
  assert.equal(w.reserve.shells,0);
});

test("switching clears pending and active reloads without transferring ammo", () => {
  const {w,fire,wait} = equip();
  w.magazines[0]=1;
  w.magazines[2]=10;
  w.reserve.pulse=50;
  fire();
  w.switchTo(2);
  assert.equal(w.autoReloadDelay,0);
  assert.equal(w.displayIndex,0);
  wait(.5);
  assert.equal(w.displayIndex,2);
  w.reload();
  wait(.8);
  w.switchTo(0);
  wait(2);
  assert.equal(w.magazines[2],10);
  assert.equal(w.reserve.pulse,50);
  w.reload();
  wait(1.1);
  assert.equal(w.magazines[0],12);
  assert.equal(w.reserve.cells,60);
});

test("energy charge cancels on short taps, fires on release and cools when stowed", () => {
  const {w,wait,step,game} = equip(3);
  wait(.1,{left:true});
  step(.01);
  assert.equal(w.magazines[3],100);
  wait(.55,{left:true});
  step(.01);
  assert.equal(game.stats.shotsFired,1);
  assert.ok(w.heat>0);
  wait(1.6,{left:true});
  assert.equal(game.stats.shotsFired,2);
  assert.equal(w.overheated,true);
  w.switchTo(0);
  wait(3);
  assert.equal(w.overheated,false);
});

test("empty weapon clicks once per pull and can auto-reload after a pickup", () => {
  const {w,fire,wait,tones} = equip(2);
  w.magazines[2]=0;
  fire();
  wait(.5,{left:true});
  wait(.1);
  fire();
  assert.equal(tones.filter(key=>key==="locked").length,2);
  w.addAmmo("pulse",5);
  wait(.2,{left:true});
  wait(2);
  assert.equal(w.magazines[2],5);
});

test("checkpoint restore retains ammo and pending auto-reload but clears temporary handling", () => {
  const {w,fire,wait} = equip();
  w.magazines[0] = 1;
  fire();
  const saved = w.serialize();
  w.switchTo(1);
  w.restore(saved);
  assert.equal(w.switchTimer,0);
  assert.equal(w.flash,0);
  assert.equal(w.triggerBuffer,0);
  wait(1.3);
  assert.equal(w.magazines[0],12);
  assert.equal(w.reserve.cells,60);
  assert.equal(saved.magazines[0],0);
});

test("switching away from a charged rifle cancels discharge and eases zoom out", () => {
  const {w,game,wait,step} = equip(3);
  wait(.5,{left:true,right:true});
  const zoom = game.camera.zoom;
  assert.ok(w.charge>w.current.minCharge);
  w.switchTo(1);
  step(.01);
  assert.ok(game.camera.zoom<zoom && game.camera.zoom>w.current.zoom);
  wait(.5);
  assert.equal(game.camera.zoom,1);
  assert.equal(w.charge,0);
  assert.equal(game.stats.shotsFired,0);
});

test("weapon lighting tracks camera direction and excludes disabled lamps", async () => {
  const {weaponLight}=await import("../src/weapons/weaponLight.js");
  const lamp={visible:true,position:{x:1,y:0,z:0},color:{r:1,g:0,b:0},intensity:3};
  const game={player:{position:{x:0,y:0,z:0},yaw:0},lowCostLights:[lamp],explosions:{light:{visible:false}}};
  const right=weaponLight(game);
  assert.ok(right.side>0 && right.strength>0);
  game.player.yaw=Math.PI;
  assert.ok(weaponLight(game).side<0);
  lamp.visible=false;
  assert.equal(weaponLight(game).strength,0);
});

test("equipped skills improve aim, shorten shell timing, and increase supplies and damage", () => {
  const { w, game } = equip(1);
  const original = w.spread;
  const skills = new Set(["loader","steady","power","salvage"]);
  game.kit = { has:id=>skills.has(id) };
  assert.equal(w.spread, original * .7);
  w.magazines[1] = 0;
  w.addAmmo("shells", 8);
  assert.equal(w.reserve.shells, 11);
  w.reload();
  assert.equal(w.reloadDuration, w.current.reload * .8);
  w.advanceReload(.41);
  assert.equal(w.magazines[1],1);
  w.advanceReload(1);
  assert.equal(w.magazines[1],6);
  assert.equal(w.reserve.shells,5);
  game.enemies.raycast = () => ({ enemy:{alive:true} });
  let damage;
  game.damage = { createId:()=>1, enemy:(_,amount)=>{ damage = amount; return true; } };
  w.traceShot({}, {}, 100);
  assert.ok(Math.abs(damage - 115) < .001);
});
