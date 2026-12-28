import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";
import { distance2D, segmentSphere, cellCenter, worldToCell } from "../shared/math.js";
import { clearRoute, waypointKey } from "./navigation.js";
import { blockedByCover } from "../combat/blast.js";
import { Enemy } from "./Enemy.js";

export class EnemyManager {
  constructor(game, spawns = []) {
    this.game = game;
    this.items = [];
    this.enemyIdCounter = 0;
    this.reservations = new Map();
    this.coordinationTimer = 0;
    const countFactor = game.difficulty.count;
    spawns.forEach((spawn, index) => {
      if (index < 3 || game.random.next() <= countFactor) this.items.push(new Enemy(this, [spawn[0], spawn[1]], spawn[2]));
    });
  }

  nextEnemyId() { return ++this.enemyIdCounter; }

  update(dt, time) {
    for (const enemy of this.items) {
      this.game.level.zoneManager.updateActor(enemy);
      if (this.game.level.zoneManager.isPositionActive(enemy.position)) enemy.update(dt, time);
      else {
        enemy.hasContact = false;
        this.reserveWaypoint(enemy, null);
      }
    }
    this.coordinationTimer -= dt;
    if (this.coordinationTimer <= 0) {
      this.coordinateSquad();
      this.coordinationTimer = .45;
    }
  }

  clearSight(from, to) {
    const level = this.game.level;
    return level.hasLineOfSight(from, to) &&
      !level.crates.some(crate => crate.active && blockedByCover(from, to, [crate.box]));
  }

  coordinateSquad() {
    const squad = this.items.filter(enemy => enemy.alive && this.game.level.zoneManager.isPositionActive(enemy.position));
    const observers = squad.filter(enemy => enemy.hasContact && enemy.lastKnown);
    for (const ally of squad) {
      if (ally.hasContact || ally.state === "hurt") continue;
      const spotter = observers.find(other => distance2D(ally.position,other.position) < 12 &&
        this.clearSight(ally.position, other.position));
      // Share a snapshot, never a live reference or a second-hand report.
      if (spotter && (!ally.alerted || !ally.lastKnown || distance2D(ally.lastKnown,spotter.lastKnown) > 1)) {
        ally.alert(spotter.lastKnown);
      }
    }

    const sentry = observers.find(enemy => enemy.type === "sentry" && enemy.state === "attack");
    for (const ally of squad) {
      if (!ally.flankTarget) continue;
      if (!sentry || ally.state !== "chase" || distance2D(ally.position, ally.flankTarget) < .7 ||
          distance2D(ally.flankTarget,sentry.lastKnown) > 6 || ally.flankCooldown < 3) {
        ally.role = "assault";
        ally.flankTarget = null;
        ally.pathTimer = 0;
      }
    }
    if (!sentry || squad.some(enemy => enemy.flankTarget)) return;
    const target = sentry.lastKnown;
    const axis = target.clone().sub(sentry.position).setY(0).normalize();
    const candidates = observers.filter(enemy => enemy.type === "crawler" && enemy.state === "chase" &&
      enemy.flankCooldown <= 0 && distance2D(enemy.position,target) > 4)
      .sort((a,b) => distance2D(a.position,target) - distance2D(b.position,target));
    for (const ally of candidates) {
      const options = [-1,1].map(side => target.clone().addScaledVector(axis,-1.5)
        .add(new THREE.Vector3(-axis.z,0,axis.x).multiplyScalar(3*side)));
      options.sort((a,b) => distance2D(a,ally.position) - distance2D(b,ally.position));
      const level = this.game.level;
      const flank = options.find(point => level.zoneManager.isPositionActive(point) &&
        clearRoute(level,ally.position,point,ally.radius) && clearRoute(level,point,target,ally.radius));
      if (!flank) continue;
      ally.role = "flanker";
      ally.flankTarget = flank;
      ally.flankCooldown = 6;
      ally.pathTimer = 0;
      break;
    }
  }

  tacticalTarget(enemy, fallback) {
    if (!enemy.flankTarget || distance2D(enemy.position, fallback) < 2.5) return fallback;
    return enemy.flankTarget;
  }

  reserveWaypoint(enemy, waypoint) {
    const key = waypoint ? waypointKey(waypoint) : null;
    if (key === enemy.reservedCell) return;
    if (this.reservations.get(enemy.reservedCell) === enemy.id) this.reservations.delete(enemy.reservedCell);
    enemy.reservedCell = null;
    if (key && !this.reservations.has(key)) {
      this.reservations.set(key, enemy.id);
      enemy.reservedCell = key;
    }
  }

  raycast(origin, direction, maxDistance) {
    let best = null;
    for (const enemy of this.items) {
      if (!enemy.alive || !this.game.level.zoneManager.isPositionVisible(enemy.position)) continue;
      if (enemy.weakPoint) {
        enemy.mesh.updateMatrixWorld(true);
        const weakCenter = enemy.weakPoint.getWorldPosition(new THREE.Vector3());
        const weakDistance = segmentSphere(origin, direction, weakCenter, .19, maxDistance);
        if (weakDistance != null && (!best || weakDistance < best.distance + .35)) {
          best = { enemy, distance:weakDistance, point:origin.clone().addScaledVector(direction, weakDistance), weakPoint:true };
          continue;
        }
      }
      const center = enemy.position.clone();
      center.y += enemy.type === "heavy" ? .45 : enemy.type === "sentry" ? .05 : 0;
      const radius = enemy.radius * (enemy.type === "heavy" ? 1.2 : 1);
      const distance = segmentSphere(origin, direction, center, radius, maxDistance);
      if (distance != null && (!best || distance < best.distance)) {
        best = { enemy, distance, point:origin.clone().addScaledVector(direction, distance), weakPoint:false };
      }
    }
    return best;
  }

  alertNearby(position, radius) {
    for (const enemy of this.items) if (enemy.alive && this.game.level.zoneManager.isPositionActive(enemy.position) && distance2D(enemy.position, position) < radius) enemy.alert(position);
  }

  separation(enemy) {
    const result = new THREE.Vector3();
    for (const other of this.items) {
      if (other === enemy || !other.alive) continue;
      const distance = distance2D(enemy.position, other.position);
      const range = enemy.radius + other.radius + .35;
      if (distance > 0 && distance < range) {
        result.add(new THREE.Vector3(enemy.position.x - other.position.x, 0, enemy.position.z - other.position.z)
          .normalize().multiplyScalar(1 - distance / range));
      }
    }
    return result;
  }

  spawnGroup(spawns, encounterTag = null) {
    for (const spawn of spawns) {
      const [x, z] = this.resolveReachableSpawn(spawn[0], spawn[1]);
      this.items.push(new Enemy(this, [x, z], spawn[2], encounterTag));
    }
    this.game.stats.totalEnemies += spawns.length;
    this.alertNearby(this.game.player.position, 100);
  }

  resolveReachableSpawn(requestedX, requestedZ) {
    const level = this.game.level;
    const player = this.game.player.position;
    const available = (x, z, minimumDistance) => {
      if (level.isSolidCell(x, z) || !level.isCellReachable(player, [x, z])) return false;
      const position = new THREE.Vector3(cellCenter(x), 0, cellCenter(z));
      if (distance2D(position, player) < minimumDistance) return false;
      return !this.items.some(enemy => enemy.alive && distance2D(enemy.position, position) < TILE * .7);
    };
    if (available(requestedX, requestedZ, 5)) return [requestedX, requestedZ];
    for (const minimumDistance of [7, 0]) {
      for (let radius = 1; radius <= 10; radius++) {
        for (let dz = -radius; dz <= radius; dz++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
            const x = requestedX + dx, z = requestedZ + dz;
            if (available(x, z, minimumDistance)) return [x, z];
          }
        }
      }
    }
    return [worldToCell(player.x), worldToCell(player.z)];
  }

  countAliveByTag(tag) { return this.items.filter(enemy => enemy.alive && enemy.encounterTag === tag).length; }

  relocateTaggedToReachableArea(tag, fallbackCells = []) {
    const survivors = this.items.filter(enemy => enemy.alive && enemy.encounterTag === tag);
    const player = this.game.player.position;
    const orderedCells = [...fallbackCells].sort((a, b) => {
      const distanceA = distance2D(new THREE.Vector3(cellCenter(a[0]), 0, cellCenter(a[1])), player);
      const distanceB = distance2D(new THREE.Vector3(cellCenter(b[0]), 0, cellCenter(b[1])), player);
      return distanceB - distanceA;
    });
    survivors.forEach((enemy, index) => {
      const requested = orderedCells[index % Math.max(1, orderedCells.length)] || [worldToCell(player.x) + 2, worldToCell(player.z)];
      const [x, z] = this.resolveReachableSpawn(requested[0], requested[1]);
      enemy.position.x = cellCenter(x);
      enemy.position.z = cellCenter(z);
      enemy.mesh.position.copy(enemy.position);
      enemy.path.length = 0;
      enemy.pathTimer = 0;
      enemy.lastKnown = player.clone();
      enemy.alerted = true;
      enemy.setState("chase");
      this.reserveWaypoint(enemy, null);
    });
  }

  onEnemyKilled() { /* Objective systems query tagged survivors during their update. */ }

  serialize() { return this.items.filter(enemy => enemy.alive).map(enemy => enemy.serialize()); }

  restore(states = []) {
    this.clear();
    this.enemyIdCounter = 0;
    for (const state of states) {
      const [x, y, z] = state.position;
      const spawn = [(x - TILE / 2) / TILE, (z - TILE / 2) / TILE];
      const enemy = new Enemy(this, spawn, state.type, state.encounterTag || null);
      enemy.id = state.id || enemy.id;
      this.enemyIdCounter = Math.max(this.enemyIdCounter, enemy.id);
      enemy.position.set(x, y, z);
      enemy.health = state.health;
      enemy.state = state.state || "idle";
      enemy.stateTime = state.stateTime || 0;
      enemy.alerted = !!state.alerted;
      enemy.hasContact = !!state.hasContact;
      enemy.lastKnown = state.lastKnown ? new THREE.Vector3().fromArray(state.lastKnown) : null;
      enemy.attackCooldown = state.attackCooldown || 0;
      enemy.lockedYaw = state.lockedYaw ?? null;
      enemy.staggerCooldown = state.staggerCooldown ?? 0;
      enemy.burstShots = state.burstShots || 0;
      enemy.burstTimer = state.burstTimer || 0;
      enemy.velocity.fromArray(state.velocity ?? [0,0,0]);
      enemy.pathTimer = 0;
      enemy.role = state.role || (enemy.type === "sentry" ? "suppressor" : "assault");
      enemy.flankTarget = state.flankTarget ? new THREE.Vector3().fromArray(state.flankTarget) : null;
      enemy.flankCooldown = state.flankCooldown ?? 0;
      enemy.strafeSide = state.strafeSide ?? enemy.strafeSide;
      enemy.strafeTimer = state.strafeTimer ?? 0;
      const motion = state.motion;
      if (motion) {
        enemy.stride = motion.stride;
        enemy.pace = motion.pace;
        enemy.turn = motion.turn;
        enemy.heading = motion.heading;
        enemy.mesh.rotation.y = motion.yaw;
        enemy.aimYaw = motion.aimYaw ?? 0;
        enemy.aimPitch = motion.aimPitch ?? 0;
        enemy.attackAge = motion.attackAge ?? Infinity;
        enemy.attackSide = motion.attackSide;
        enemy.hitSide = motion.hitSide;
        enemy.animate(0, this.game.stats.time);
      }
      enemy.mesh.position.copy(enemy.position);
      this.items.push(enemy);
    }
  }

  clear() {
    for (const enemy of this.items) enemy.mesh.parent?.remove(enemy.mesh);
    this.items.length = 0;
    this.reservations.clear();
    this.coordinationTimer = 0;
  }
}
