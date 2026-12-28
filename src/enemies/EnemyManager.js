import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";
import { distance2D, segmentSphere, cellCenter, worldToCell } from "../shared/math.js";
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
    this.coordinationTimer -= dt;
    if (this.coordinationTimer <= 0) {
      this.coordinateSquad();
      this.coordinationTimer = .45;
    }
    for (const enemy of this.items) {
      this.game.level.zoneManager.updateActor(enemy);
      if (this.game.level.zoneManager.isPositionActive(enemy.position)) enemy.update(dt, time);
    }
  }

  coordinateSquad() {
    const active = enemy => this.game.level.zoneManager.isPositionActive(enemy.position);
    const suppressor = this.items.find(enemy => enemy.alive && active(enemy) && enemy.type === "sentry" && ["attack", "chase"].includes(enemy.state));
    for (const enemy of this.items) {
      if (!enemy.alive || enemy.type === "sentry") continue;
      enemy.role = "assault";
      enemy.flankTarget = null;
    }
    if (!suppressor) return;
    suppressor.role = "suppressor";
    const candidates = this.items.filter(enemy => enemy.alive && active(enemy) && enemy !== suppressor && enemy.type !== "heavy")
      .sort((a, b) => distance2D(a.position, this.game.player.position) - distance2D(b.position, this.game.player.position));
    const flanker = candidates[0];
    if (!flanker) return;
    const player = this.game.player.position;
    const fromSuppressor = new THREE.Vector3(player.x - suppressor.position.x, 0, player.z - suppressor.position.z).normalize();
    const side = flanker.id % 2 ? 1 : -1;
    const flank = new THREE.Vector3(-fromSuppressor.z * side, 0, fromSuppressor.x * side).multiplyScalar(7).add(player);
    if (!this.game.level.isSolidWorld(flank.x, flank.z, flanker.radius)) {
      flanker.role = "flanker";
      flanker.flankTarget = flank;
      if (!["hurt", "attack"].includes(flanker.state)) flanker.setState("chase");
    }
  }

  tacticalTarget(enemy, fallback) {
    return enemy.role === "flanker" && enemy.flankTarget ? enemy.flankTarget : fallback;
  }

  reserveWaypoint(enemy, waypoint) {
    if (!waypoint) return;
    const key = `${worldToCell(waypoint.x)},${worldToCell(waypoint.z)}`;
    if (enemy.reservedCell && enemy.reservedCell !== key && this.reservations.get(enemy.reservedCell) === enemy.id) {
      this.reservations.delete(enemy.reservedCell);
    }
    if (!this.reservations.has(key) || this.reservations.get(key) === enemy.id) {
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

  findPath(start, target, requester = null) {
    const sx = worldToCell(start.x), sz = worldToCell(start.z), tx = worldToCell(target.x), tz = worldToCell(target.z);
    const key = (x, z) => `${x},${z}`;
    const open = [{ x:sx, z:sz, g:0, f:0 }];
    const came = new Map(), cost = new Map([[key(sx, sz), 0]]), directions = [[1,0],[-1,0],[0,1],[0,-1]];
    let iterations = 0, found = null;
    while (open.length && iterations++ < 350) {
      open.sort((a, b) => a.f - b.f);
      const current = open.shift();
      if (current.x === tx && current.z === tz) { found = current; break; }
      for (const [dx, dz] of directions) {
        const x = current.x + dx, z = current.z + dz;
        if (this.game.level.isSolidCell(x, z)) continue;
        const cellKey = key(x, z), nextCost = current.g + 1;
        const reservedBy = this.reservations.get(cellKey);
        if (reservedBy && reservedBy !== requester?.id && !(x === tx && z === tz)) continue;
        if (nextCost < (cost.get(cellKey) ?? Infinity)) {
          cost.set(cellKey, nextCost);
          came.set(cellKey, current);
          open.push({ x, z, g:nextCost, f:nextCost + Math.abs(tx - x) + Math.abs(tz - z) });
        }
      }
    }
    if (!found) return [target.clone()];
    const cells = [];
    let current = found;
    while (current && !(current.x === sx && current.z === sz)) {
      cells.push(new THREE.Vector3(cellCenter(current.x), 0, cellCenter(current.z)));
      current = came.get(key(current.x, current.z));
    }
    return cells.reverse().slice(0, 18);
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
      if (enemy.reservedCell && this.reservations.get(enemy.reservedCell) === enemy.id) this.reservations.delete(enemy.reservedCell);
      enemy.reservedCell = null;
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
      enemy.lastKnown = state.lastKnown ? new THREE.Vector3().fromArray(state.lastKnown) : null;
      enemy.attackCooldown = state.attackCooldown || 0;
      enemy.lockedYaw = state.lockedYaw ?? null;
      enemy.staggerCooldown = state.staggerCooldown ?? 0;
      enemy.burstShots = state.burstShots || 0;
      enemy.burstTimer = state.burstTimer || 0;
      enemy.pathTimer = state.pathTimer || 0;
      enemy.role = state.role || (enemy.type === "sentry" ? "suppressor" : "assault");
      enemy.flankTarget = state.flankTarget ? new THREE.Vector3().fromArray(state.flankTarget) : null;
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
  }
}
