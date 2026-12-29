// Run from the game's browser console with the existing Three.js import map:
// (await import("./tests/enemySimulation.js")).runEnemySimulation()
import * as THREE from "three";
import { CombatDirector } from "../src/combat/CombatDirector.js";
import { Enemy } from "../src/enemies/Enemy.js";
import { EnemyManager } from "../src/enemies/EnemyManager.js";
import { Level } from "../src/level/Level.js";
import { CollisionSystem } from "../src/physics/CollisionSystem.js";
import { ProjectileManager } from "../src/weapons/ProjectileManager.js";
import { DeterministicRandom } from "../src/core/DeterministicRandom.js";
import { DIFFICULTIES } from "../src/data/gameConfig.js";

function simulate(fps) {
  function check(condition, message) {
    if (!condition) throw new Error(`${fps} FPS: ${message}`);
  }
  const level = Object.create(Level.prototype);
  const player = {health:100,maxHealth:100,position:new THREE.Vector3(),velocity:new THREE.Vector3(),radius:.42};
  let hits, shots, crateHits = 0;
  const game = {
    player, level, difficulty:DIFFICULTIES.Operative, random:new DeterministicRandom(11),
    director:new CombatDirector(), stats:{time:0,damageReceived:0,enemiesDefeated:0}, audio:{tone() {}}, particles:{burst() {}},
    damage:{player() { hits++; }, crate() { crateHits++; }, createId() {}},
    projectiles:{spawn() { shots++; }}
  };
  Object.assign(level, {
    game, zoneManager:{updateActor() {},isPositionActive:()=>true}, addToZone() {},
    data:{size:{width:20,height:20},ramps:[]}, wallSet:new Set(), doors:[],
    props:[], crates:[], wallBoxes:[], collision:new CollisionSystem(level)
  });
  const squad = new EnemyManager(game);
  game.enemies = squad;
  function add(type, distance) {
    const enemy = new Enemy(squad,[2,2],type);
    squad.items.push(enemy);
    enemy.position.z += distance;
    enemy.attackCooldown = 0;
    return enemy;
  }
  function reset(type, distance) {
    squad.clear();
    game.director.restore();
    squad.enemyIdCounter = 0;
    player.position.set(10,1.68,10);
    hits = shots = 0;
    return add(type,distance);
  }
  function run(seconds) {
    for (let i=0; i<Math.round(seconds*fps); i++) {
      game.stats.time += 1/fps;
      game.director.update(1/fps,game);
      squad.update(1/fps,game.stats.time);
    }
  }

  for (const type of ["crawler","heavy","sentry","drone"]) {
    const actor = reset(type,6);
    const count = distant => {
      actor.rig.setDetail(distant);
      let vertices = 0;
      actor.mesh.traverse(part=>{ if (part.geometry) vertices += part.geometry.attributes.position.count; });
      return vertices;
    };
    const near = count(false);
    check(count(true)<near && count(false)===near,type+" detail switch");
  }

  for (const type of ["crawler","heavy"]) {
    const enemy = reset(type,1.2);
    for (let i=0; i<fps && enemy.lockedYaw == null; i++) run(1/fps);
    check(enemy.lockedYaw != null && !hits, type+" skipped its windup");
    squad.restore(JSON.parse(JSON.stringify(squad.serialize())));
    check(squad.items[0].hasContact, "lost active contact on restore");
    check(squad.items[0].lockedYaw === enemy.lockedYaw, "lost attack direction on restore");
    player.position.z += 2.4;
    run(.4);
    check(!hits, type+" hit behind its back");
  }

  reset("sentry",7);
  run(1.7);
  check(shots === 6, "incorrect burst size");
  // Low health spreads simultaneous attacks and lengthens the cooldown
  // between bursts while preserving all six shots.
  player.health = 25;
  const first = reset("sentry",7);
  const second = add("sentry",9);
  for (let i=0; i<fps && second.state !== "attack"; i++) run(1/fps);
  check(first.state === "attack" && second.state === "attack", "missing sentry attack");
  check(second.attackCooldown - first.attackCooldown > .29, "simultaneous sentry openers");
  for (let i=0; i<fps && !shots; i++) run(1/fps);
  check(shots === 1 && first.attackCooldown > first.config.cooldown/game.difficulty.rate, "missing recovery delay");
  run(1.3);
  check(shots === 12, "recovery changed burst size");
  player.health = 100;
  const sentry = reset("sentry",7);
  for (let i=0; i<fps && !shots; i++) run(1/fps);
  const crate = {active:true, solid:true, box:new THREE.Box3(
    new THREE.Vector3(9.15,0,13.15),new THREE.Vector3(10.85,1.7,14.85))};
  level.props.push(crate);
  level.crates.push(crate);
  run(.1);
  player.position.x++;
  run(.15);
  check(shots === 1 && !sentry.burstShots, "burst continued through cover");
  check(sentry.state === "investigate" && sentry.lastKnown.x === 10, "tracked a hidden player");
  const projectiles = new ProjectileManager(new THREE.Scene(),game);
  projectiles.spawn(new THREE.Vector3(10,1.3,17),new THREE.Vector3(0,0,-10.5),12);
  projectiles.update(.7);
  check(crateHits === 1 && !projectiles.activeCount, "projectile passed through crate");

  const mutant = reset("heavy",9);
  mutant.alert(player.position);
  run(8);
  check(hits && !squad.reservations.size, "mutant stalled at cover or kept its reservation");
  crate.active = false;
  const drone = reset("drone",2);
  run(1.9);
  check(drone.position.z>14 && Math.abs(drone.position.x-10)>.35 && shots, "drone failed to reposition");

  reset("sentry",9);
  const crawler = add("crawler",12);
  run(.6);
  check(crawler.flankTarget && crawler.flankTarget.x!==10, "no flank");
  run(4);
  check(!crawler.flankTarget && hits, "crawler never closed for a strike");

  // An observer can warn a nearby ally outside that ally's own sight range.
  // When the observer loses contact the report must stay at the original spot.
  for (const [name,difficulty] of Object.entries(DIFFICULTIES)) {
    game.difficulty = difficulty;
    const scout = reset("sentry",10);
    const listener = add("crawler",20);
    run(.1);
    check(!listener.hasContact && listener.alerted === (name !== "Recruit"), name+" report distance");
    scout.alive = false;
    player.position.x += 3;
    run(.5);
    if (listener.alerted) check(listener.lastKnown.x === 10, "report followed an unseen player");
    listener.setState("search");
    run(2);
    check((listener.state === "idle") === (name === "Recruit"), name+" search time");
  }
  game.difficulty = DIFFICULTIES.Operative;
  reset("heavy",4);
  for (const distance of [6,8,10]) add("crawler",distance);
  run(6);
  for (const actor of squad.items) {
    check(actor.state === "attack", "blocked melee approach");
    for (const other of squad.items) {
      if (actor === other) continue;
      const gap = Math.hypot(actor.position.x-other.position.x, actor.position.z-other.position.z);
      check(gap >= actor.radius + other.radius - .001, "overlapping attackers");
    }
  }
}

export function runEnemySimulation() {
  for (const fps of [20,30,60,120]) simulate(fps);
  return "Enemy simulation passed";
}
