import * as THREE from "three";
import { ENEMY_TYPES } from "../data/enemyConfig.js";
import { TILE } from "../data/worldConfig.js";
import { attackPose, cycleLength, droneFall, heavyRecovery, smooth, turnDelta, windupTime } from "./motion.js";
import { droneSteering, leadTime, meleeConnects, nextState } from "./combat.js";
import { blocked, clearRoute, findRoute } from "./navigation.js";
import { createCharacter } from "./characters.js";
import { damp, distance2D } from "../shared/math.js";

export class Enemy {
  constructor(manager, spawn, type, encounterTag = null) {
    this.manager = manager;
    this.game = manager.game;
    this.id = manager.nextEnemyId();
    this.type = type;
    this.encounterTag = encounterTag;
    this.config = { ...ENEMY_TYPES[type] };
    const difficulty = this.game.difficulty;
    this.maxHealth = this.config.health * difficulty.health;
    this.health = this.maxHealth;
    this.height = type === "drone" ? 1.35 : type === "sentry" ? 1.05 : .65;
    this.radius = this.config.radius;
    this.position = new THREE.Vector3(spawn[0] * TILE + TILE / 2, this.height, spawn[1] * TILE + TILE / 2);
    this.velocity = new THREE.Vector3();
    this.state = "idle";
    this.stateTime = 0;
    this.attackCooldown = this.game.random.next();
    this.lockedYaw = null;
    this.staggerCooldown = 0;
    this.burstShots = 0;
    this.burstTimer = 0;
    this.path = [];
    this.pathTimer = 0;
    this.lastKnown = null;
    this.alive = true;
    this.alerted = false;
    this.hasContact = false;
    this.hitFlashTimer = 0;
    this.role = type === "sentry" ? "suppressor" : "assault";
    this.flankTarget = null;
    this.flankCooldown = 0;
    this.strafeSide = this.id % 2 ? 1 : -1;
    this.strafeTimer = 0;
    this.reservedCell = null;
    this.materialType = ["drone", "sentry"].includes(type) ? "armor" : "flesh";
    this.rig = createCharacter(type, this.config, manager.geometryCache[type] ??= []);
    this.mesh = this.rig.root;
    this.weakPoint = this.rig.core;
    this.stride = this.id * 2.4;
    this.pace = this.turn = this.heading = 0;
    this.aimYaw = this.aimPitch = 0;
    this.hitSide = this.attackSide = 1;
    this.attackAge = Infinity;
    this.animate(0, 0);
    this.mesh.position.copy(this.position);
    this.game.level.addToZone(this.mesh, [Math.floor(spawn[0]), Math.floor(spawn[1])]);
  }

  setState(state) {
    if (this.state === state) return;
    if (this.state === "attack") {
      this.lockedYaw = null;
      this.burstShots = 0;
    }
    if (state === "attack") {
      this.attackCooldown = Math.max(this.attackCooldown, windupTime(this.type)) + this.game.director.openingDelay();
    }
    if (state === "idle") {
      this.alerted = false;
      this.lastKnown = null;
    }
    this.path.length = 0;
    this.pathTimer = 0;
    this.manager.reserveWaypoint(this, null);
    this.velocity.set(0,0,0);
    this.state = state;
    this.stateTime = 0;
  }

  alert(position) {
    if (!this.alive) return;
    this.alerted = true;
    this.lastKnown = position.clone();
    if (["idle", "patrol", "search"].includes(this.state)) this.setState("alert");
  }

  hearSound(event) {
    if (!this.alive || this.state === "hurt" || this.hasContact) return;
    const distance = distance2D(this.position, event.position);
    const uncertainty = Math.max(.7, distance / Math.max(2, event.intensity * 5));
    const angle = this.game.random.range(0, Math.PI * 2);
    this.lastKnown = event.position.clone().add(new THREE.Vector3(Math.cos(angle) * uncertainty, 0, Math.sin(angle) * uncertainty));
    if (blocked(this.game.level, this.lastKnown.x, this.lastKnown.z, this.radius)) this.lastKnown.copy(event.position);
    this.alerted = true;
    if (this.state !== "investigate") this.setState("suspicious");
  }

  update(dt, time) {
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.hitFlashTimer === 0) this.mesh.traverse(object => {
        if (object.material?.emissive) object.material.emissive.copy(object.material.userData.restGlow);
      });
    }
    if (!this.alive) return this.updateDeath(dt);
    const startX = this.position.x, startZ = this.position.z;
    this.stateTime += dt;
    this.flankCooldown -= dt;
    this.strafeTimer -= dt;
    this.staggerCooldown -= dt;
    this.attackCooldown -= dt;
    this.attackAge += dt;
    this.burstTimer -= dt;
    this.pathTimer -= dt;
    const player = this.game.player;
    const distance = distance2D(this.position, player.position);
    this.hasContact = distance < this.config.detect && this.manager.clearSight(this.position, player.position);
    this.setState(nextState(this, this.hasContact, distance, this.game.difficulty.reaction));
    if (this.hasContact) {
      this.lastKnown = player.position.clone();
      this.alerted = true;
    }
    switch (this.state) {
      case "idle": this.idle(dt, time); break;
      case "alert":
      case "suspicious":
        if (this.lastKnown) this.heading = Math.atan2(this.lastKnown.x-this.position.x, this.lastKnown.z-this.position.z);
        break;
      case "investigate":
      case "patrol":
        if (!this.lastKnown || distance2D(this.position, this.lastKnown) < .75 || this.stateTime > 10) {
          this.setState(this.alerted ? "search" : "idle");
        } else this.chase(dt, this.lastKnown);
        break;
      case "search":
        this.heading += Math.cos(this.stateTime * 2.5) * dt * 2.9;
        if (this.stateTime >= this.game.difficulty.searchTime) this.setState("idle");
        break;
      case "chase": this.chase(dt, this.lastKnown); break;
      case "attack":
        this.attack(distance);
        if (this.type === "drone") this.strafe(dt, distance);
        break;
    }
    this.animate(dt, time, Math.hypot(this.position.x - startX, this.position.z - startZ));
    this.mesh.position.copy(this.position);
  }

  idle(dt, time) {
    this.heading += Math.sin(time * .7 + this.position.x) * dt * .2;
    if (this.stateTime > 2.5 && this.game.random.next() < dt * .08) this.setState("patrol");
    if (this.state === "patrol") {
      this.lastKnown = this.position.clone().add(new THREE.Vector3(this.game.random.range(-3, 3), 0, this.game.random.range(-3, 3)));
      if (blocked(this.game.level, this.lastKnown.x, this.lastKnown.z, this.radius)) this.setState("idle");
    }
  }

  chase(dt, target) {
    if (!target) return;
    const goal = this.state === "chase" ? this.manager.tacticalTarget(this, target) : target;
    if (this.pathTimer <= 0) {
      this.path = findRoute(this.game.level, this, goal, this.manager.reservations);
      this.pathTimer = this.game.random.range(.32, .5);
    }
    while (this.path.length && distance2D(this.position, this.path[0]) < .32) this.path.shift();
    const waypoint = this.path[0];
    this.manager.reserveWaypoint(this, waypoint);
    if (!waypoint) return;
    const direction = new THREE.Vector3(waypoint.x-this.position.x, 0, waypoint.z-this.position.z).normalize();
    const pace = this.state === "chase" ? 1 : .72;
    this.move(dt, direction, pace);
    this.heading = Math.atan2(this.velocity.x, this.velocity.z);
  }

  move(dt, direction, pace) {
    this.manager.avoidAllies(this, direction);
    const speed = this.config.speed * pace;
    this.velocity.x = damp(this.velocity.x, direction.x*speed, 9, dt);
    this.velocity.z = damp(this.velocity.z, direction.z*speed, 9, dt);
    const next = this.game.level.collision.moveCircle(this.position, this.velocity.clone().multiplyScalar(dt), this.radius);
    this.manager.keepSpacing(this, next);
    this.position.x = next.x;
    this.position.z = next.z;
  }

  strafe(dt, distance) {
    if (this.strafeTimer <= 0) {
      this.strafeSide *= -1;
      this.strafeTimer = this.game.random.range(1.5, 2.7);
    }
    const {forward,lateral} = droneSteering(distance, this.health/this.maxHealth, this.strafeSide);
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    const direction = new THREE.Vector3();
    const level = this.game.level;
    // Look ahead before strafing into a corner, cover, or an inactive zone.
    for (const side of [1,-1,0]) {
      direction.set(sin*forward + cos*lateral*side, 0, cos*forward - sin*lateral*side);
      const ahead = this.position.clone().addScaledVector(direction, 1.15);
      if (level.zoneManager.isPositionActive(ahead) && clearRoute(level,this.position,ahead,this.radius)
          && this.manager.clearSight(ahead,this.lastKnown)) {
        if (side < 0) this.strafeSide *= -1;
        break;
      }
      direction.set(0,0,0);
    }
    this.move(dt, direction, 1);
  }

  attack(distance) {
    const player = this.game.player;
    const bearing = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
    // Commit the last part of the swing. A sidestep or a backstep can bait a miss.
    if (!this.config.ranged && this.lockedYaw == null && this.attackCooldown <= windupTime(this.type)*.75) {
      this.lockedYaw = bearing;
    }
    this.heading = this.lockedYaw ?? bearing;
    if (this.type === "sentry") return this.suppress(player);
    if (this.attackCooldown > 0) return;
    this.attackCooldown = this.config.cooldown * this.game.director.recoveryScale / this.game.difficulty.rate;
    this.attackAge = 0;
    this.attackSide *= -1;
    if (this.config.ranged) this.fireProjectile(player, .08, 8.5);
    else if (meleeConnects(this, distance, bearing)) {
      this.game.damage.player(this.config.damage * this.game.difficulty.damage, {
        eventId:this.game.damage.createId(`melee-${this.id}`), source:this.position, point:player.position, intensity:1.2
      });
    }
    this.lockedYaw = null;
    this.game.audio.tone("enemy", this.position);
  }

  suppress(player) {
    if (this.attackCooldown <= 0 && this.burstShots <= 0) {
      this.burstShots = 6;
      this.burstTimer = 0;
      this.attackCooldown = this.config.cooldown * this.game.director.recoveryScale / this.game.difficulty.rate;
    }
    if (this.burstShots > 0 && this.burstTimer <= 0) {
      this.attackAge = 0;
      this.fireProjectile(player, .13, 10.5);
      this.burstShots--;
      this.burstTimer = .13;
      this.game.audio.tone("sentry", this.position);
    }
  }

  fireProjectile(player, spread, speed) {
    const origin = this.position.clone();
    origin.y += this.type === "sentry" ? .12 : 0;
    const lead = leadTime(distance2D(origin, player.position), speed, this.game.difficulty.accuracy);
    const target = player.position.clone().addScaledVector(player.velocity, lead);
    if (!this.manager.clearSight(origin, target)) target.copy(player.position);
    const direction = target.sub(origin).normalize();
    direction.x += this.game.random.range(-.5, .5) * spread / this.game.difficulty.accuracy;
    direction.z += this.game.random.range(-.5, .5) * spread / this.game.difficulty.accuracy;
    this.game.projectiles.spawn(origin, direction.normalize().multiplyScalar(speed), this.config.damage * this.game.difficulty.damage, "enemy", this.game.damage.createId(`projectile-${this.id}`));
  }

  takeDamage(amount, source, direction = null, hit = {}) {
    return this.game.damage.enemy(this,amount,{...hit,eventId:hit.eventId||this.game.damage.createId("enemy"),source,direction,point:hit.point||this.position});
  }

  receiveDamage(amount, source, direction = null, hit = {}) {
    if (!this.alive) return;
    const yaw = this.mesh.rotation.y;
    const dx = direction?.x ?? this.position.x - source.x;
    const dz = direction?.z ?? this.position.z - source.z;
    this.hitSide = Math.sign(dx * Math.cos(yaw) - dz * Math.sin(yaw)) || 1;
    this.health -= amount;
    this.alert(source);
    // Armor resists repeated stun from automatic fire. Core hits and blasts interrupt it.
    if (this.staggerCooldown <= 0 || hit.weakPoint || hit.knockback) {
      this.setState("hurt");
      this.staggerCooldown = this.type === "heavy" || this.type === "sentry" ? 1.35 : .65;
    }
    if (hit.knockback && this.type !== "sentry") {
      const push = this.position.clone().sub(source);
      push.y = 0;
      push.setLength(hit.knockback * (this.type === "heavy" ? .45 : 1.2));
      this.position.copy(this.game.level.collision.moveCircle(this.position, push, this.radius));
    } else if (direction && this.type !== "sentry") {
      const push = direction.clone().multiplyScalar(this.type === "heavy" ? .04 : .12);
      this.position.copy(this.game.level.collision.moveCircle(this.position, push, this.radius));
    }
    this.mesh.traverse(object => { if (object.material?.emissive) object.material.emissive.set(0xffffff); });
    this.hitFlashTimer = .09;
    if (this.health <= 0) this.die(hit);
  }

  die(hit = {}) {
    if (!this.alive) return;
    this.alive = false;
    this.setState("dead");
    this.game.stats.enemiesDefeated++;
    this.game.stats.score += this.config.score;
    if (this.type === "sentry" && hit.weakPoint) {
      this.game.completeOptionalObjective("sentryWeakPoint");
      if (this.game.kit.has("shield")) {
        this.game.player.shield.charges++;
        this.game.hud.notify("CAPACITOR • SENTRY CORE RECOVERED [Q]");
      }
    }
    if (this.type === "drone" || this.type === "sentry") {
      this.game.explosions.spawn(this.position, true);
    } else {
      this.game.audio.tone("enemy", this.position);
      this.game.particles.burst(this.position, 0xb83228, 14, 4);
    }
    this.manager.onEnemyKilled(this);
  }

  updateDeath(dt) {
    this.stateTime += dt;
    if (this.stateTime >= 2.4) {
      this.mesh.visible = false;
      return;
    }
    const age = this.stateTime;
    const floor = this.game.level.floorHeight(this.position.x, this.position.z);
    const rest = this.lastPose;
    const fade = 1 - smooth(0, .34, age);
    const fall = smooth(.04, this.type === "heavy" ? .69 : .43, age);
    const buckle = smooth(0, .35, age);
    this.rig.pose({
      ...rest, dt, pace:rest.pace*fade, turn:rest.turn*fade, breath:rest.breath*fade,
      aimPitch:rest.aimPitch*fade, aimYaw:rest.aimYaw*fade,
      windup:rest.windup*fade, strike:rest.strike*fade, flash:0, burstShots:0,
      hurt:Math.sin(buckle*Math.PI)*.74, hitSide:this.hitSide,
      fall, buckle, age
    });
    this.mesh.position.copy(this.position);
    if (this.type === "drone") {
      this.mesh.position.y -= droneFall(age, Math.max(0, this.position.y - floor - .445));
    }
    // Leave the wreck at full scale, then lower it below the floor for cleanup.
    this.mesh.position.y -= 2 * smooth(1.75, 2.4, age);
  }

  animate(dt, time, travel = 0) {
    const yaw = this.mesh.rotation.y;
    const delta = turnDelta(yaw, this.heading);
    const rotation = delta * (1 - Math.exp(-(this.type === "heavy" ? 9 : 15) * dt));
    this.mesh.rotation.y += rotation;
    this.turn = damp(this.turn, Math.max(-1, Math.min(1, rotation / Math.max(dt*4, .001))), 10, dt);
    const speed = this.config.speed;
    const distance = Math.min(travel, speed * dt);
    this.pace = damp(this.pace, Math.min(1, distance / Math.max(.001, dt * speed)), 16, dt);
    this.stride += distance * 2 * Math.PI / cycleLength[this.type];
    const breath = Math.sin(time * 2 + this.id);
    const floor = this.game.level.floorHeight(this.position.x, this.position.z);
    const hover = this.type === "drone" ? Math.sin(time * 3 + this.id) * .145 : 0;
    this.position.y = floor + this.height + hover;
    let until = Infinity;
    if (this.state === "attack" && !this.burstShots) until = Math.max(0, this.attackCooldown);
    const hurt = this.state === "hurt" ? Math.sin(Math.PI * Math.min(1, this.stateTime/.22) ** .55) : 0;
    if (this.config.ranged) {
      const tracking = this.state === "attack" || this.state === "chase";
      const target = tracking ? this.lastKnown : null;
      const yaw = target
        ? turnDelta(this.mesh.rotation.y, Math.atan2(target.x-this.position.x, target.z-this.position.z))
        : Math.sin(time*1.52+this.id)*.48;
      const gunHeight = this.position.y - (this.type === "drone" ? .3 : .06);
      const pitch = target ? Math.atan2(target.y - gunHeight, distance2D(target,this.position)) : .06*breath;
      this.aimYaw = damp(this.aimYaw, Math.max(-1.2, Math.min(1.2, yaw)), 14, dt);
      this.aimPitch = damp(this.aimPitch, Math.max(-.38, Math.min(.54, pitch)), 14, dt);
    }
    this.lastPose = {
      time, dt, yaw:this.mesh.rotation.y, aimYaw:this.aimYaw, aimPitch:this.aimPitch, pace:this.pace, stride:this.stride, breath, turn:this.turn,
      hurt, hitSide:this.hitSide, burstShots:this.burstShots,
      // attackSide records the last contact. Wind up the other arm once recovery ends.
      attackSide:this.attackAge < heavyRecovery ? this.attackSide : -this.attackSide,
      ...attackPose(this.type, until, this.attackAge)
    };
    this.rig.pose(this.lastPose);
  }

  serialize() {
    return {
      id:this.id, type: this.type, encounterTag: this.encounterTag,
      position: this.position.toArray(), health: this.health,
      state: this.state, stateTime:this.stateTime, alerted: this.alerted, hasContact:this.hasContact,
      lastKnown: this.lastKnown?.toArray() || null,
      lockedYaw:this.lockedYaw, staggerCooldown:this.staggerCooldown,
      attackCooldown:this.attackCooldown, burstShots:this.burstShots, burstTimer:this.burstTimer,
      motion:{ stride:this.stride, pace:this.pace, turn:this.turn, heading:this.heading, yaw:this.mesh.rotation.y,
        aimYaw:this.aimYaw, aimPitch:this.aimPitch, attackAge:this.attackAge, attackSide:this.attackSide, hitSide:this.hitSide },
      velocity:this.velocity.toArray(), role:this.role,
      flankTarget:this.flankTarget?.toArray() || null, flankCooldown:this.flankCooldown,
      strafeSide:this.strafeSide, strafeTimer:this.strafeTimer
    };
  }
}
