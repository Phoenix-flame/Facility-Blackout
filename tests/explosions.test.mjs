import test from "node:test";
import assert from "node:assert/strict";
import { blockedByCover, detonate, updateFuses } from "../src/combat/blast.js";
import { DamageSystem } from "../src/combat/DamageSystem.js";
import { LEVEL_DEFINITION } from "../src/data/levelDefinition.js";
import { TILE } from "../src/data/worldConfig.js";

const point = (x,z=0) => ({ x, z });
const cover = { min:point(1,-1), max:point(2,1) };
function barrel(x,z) {
  return {
    active:true, solid:true, health:42, fuse:0,
    mesh:{ position:point(x,z), visible:true, material:{ emissive:{ setHex() {} } } }
  };
}

function fixture(boxes = []) {
  const events = [], hits = [], sounds = [];
  const player = {
    position:point(3), velocity:point(0), shake:0, damageCooldown:0,
    shield:{remaining:0}, receiveDamage:amount => hits.push(amount)
  };
  const enemy = {
    id:7, alive:true, position:point(1.5),
    receiveDamage:(amount,source,direction,context) => hits.push([amount,context.knockback])
  };
  const game = {
    player, enemies:{items:[enemy]}, settings:{shake:true}, impacts:{emit() {}}, audio:{tone() {}},
    explosions:{spawn:origin => events.push(origin)}, emitSound:(origin,sound) => sounds.push(sound)
  };
  game.damage = new DamageSystem(game);
  const barrels = [barrel(0),barrel(4),barrel(8)];
  const level = { game, barrels, crates:[], getCollisionBoxes:()=>boxes, explodeBarrel:b=>detonate(level,b) };
  game.level = level;
  return { level, barrels, player, enemy, events, hits, sounds };
}

test("a single blast applies radial falloff and knockback once per target", () => {
  const {level,barrels,player,events,hits,sounds} = fixture();
  level.game.damage.barrel(barrels[0],42);
  detonate(level,barrels[0]);
  assert.deepEqual(hits,[[60,.75],30]);
  assert.equal(events.length,1);
  assert.equal(sounds[0].kind,"explosion");
  assert.equal(barrels[0].mesh.visible,false);
  assert.equal(barrels[0].solid,false);
  assert.equal(player.velocity.x,3);
  assert.ok(player.shake>0);
});

test("walls, crates and closed doors block damage and ignition in either direction", () => {
  const {level,barrels,player,enemy,hits} = fixture([cover]);
  enemy.position = point(2.5);
  detonate(level,barrels[0]);
  assert.deepEqual(hits,[]);
  assert.equal(player.shake,0);
  assert.equal(barrels[1].fuse,0);
  assert.ok(blockedByCover(point(3),point(-1),[cover]));
  assert.ok(blockedByCover(point(1.5,-2),point(1.5,2),[cover]));
  assert.ok(!blockedByCover(point(0,2),point(3,2),[cover]));
  assert.ok(!blockedByCover(point(0),point(.8),[cover]));
});

test("shield prevents player damage and impulse, and camera shake can be disabled", () => {
  const {level,barrels,player,enemy,hits} = fixture();
  level.game.settings.shake = false;
  player.shield.remaining = 1;
  enemy.position = point(6);
  detonate(level,barrels[0]);
  assert.deepEqual(hits,[]);
  assert.equal(player.velocity.x,0);
  assert.equal(player.shake,0);
  assert.ok(player.damageCooldown>0);
});

test("chained fuses preserve delay, do not advance twice, and cancel on direct hits", () => {
  const {level,barrels,events} = fixture();
  detonate(level,barrels[0]);
  updateFuses(level,.1);
  updateFuses(level,0);
  assert.equal(events.length,1);
  updateFuses(level,.09);
  assert.equal(events.length,2);
  assert.equal(barrels[2].fuse,.18);
  level.game.damage.barrel(barrels[2],100);
  updateFuses(level,.3);
  assert.equal(events.length,3);
  assert.equal(barrels[2].fuse,0);
});

test("the generator hall has a reachable chain pair in unoccupied cells", () => {
  const {barrels, walls, crates, enemies, pickups, player} = LEVEL_DEFINITION;
  const pair = barrels.filter(([x])=>x<7);
  assert.equal(pair.length,2);
  const [[x,z],[a,b]] = pair;
  assert.ok(Math.hypot(x-a,z-b)*TILE<4.5);
  for (const [x,z] of pair) {
    assert.ok(![...walls,...crates,...enemies,...pickups].some(([a,b])=>x===a && z===b));
    assert.ok(Math.hypot(x-player[0],z-player[1])*TILE>6);
  }
});

test("a crate absorbs the blast that breaks it and shields other crates", () => {
  const { level, barrels, hits } = fixture([cover]);
  level.game.particles = { burst() {} };
  const makeCrate = (x, box) => ({ box, active:true, solid:true, health:54, mesh:{ position:point(x), visible:true } });
  const first = makeCrate(1.5, cover), second = makeCrate(3, {});
  level.crates.push(first, second);
  detonate(level, barrels[0]);
  assert.equal(first.active, false);
  assert.equal(first.solid, false);
  assert.equal(first.mesh.visible, false);
  assert.equal(second.health, 54);
  assert.deepEqual(hits, []);
});

test("a damage event leaves one spray using the target material even on a weak point", () => {
  const { level, enemy } = fixture();
  const stains = [];
  level.game.impacts.decals = {splatter:(target,amount) => stains.push([target.materialType,amount])};
  for (const materialType of ["armor","flesh"]) {
    enemy.materialType = materialType;
    const hit = {eventId:materialType,weakPoint:true};
    level.game.damage.enemy(enemy,15,hit);
    level.game.damage.enemy(enemy,15,hit);
  }
  assert.deepEqual(stains,[["armor",15],["flesh",15]]);
});
