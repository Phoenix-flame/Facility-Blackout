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
    this.geometryCache = {};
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
      this.coordinationTimer = this.game.difficulty.reportInterval;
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
      const spotter = observers.find(other => distance2D(ally.position,other.position) < this.game.difficulty.reportRange &&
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

  avoidAllies(enemy, direction) {
    const right = new THREE.Vector3(direction.z,0,-direction.x);
    let closest = Infinity, dodge = 0;
    for (const other of this.items) {
      if (other === enemy || !other.alive) continue;
      const dx = other.position.x-enemy.position.x, dz = other.position.z-enemy.position.z;
      const ahead = dx*direction.x + dz*direction.z;
      const across = dx*right.x + dz*right.z;
      const width = enemy.radius + other.radius + .18;
      if (ahead <= 0 || ahead >= closest || ahead > width+1.25 || Math.abs(across) >= width) continue;
      closest = ahead;
      // Break ties deterministically so a column splits around a stationary attacker.
      const side = Math.abs(across) < .05 ? (enemy.id%2 ? 1 : -1) : -Math.sign(across);
      dodge = side * Math.min(1, (width+1.25-ahead) * (1-Math.abs(across)/width)*1.8);
    }
    if (!dodge) return;
    const clearance = side => {
      const probe = enemy.position.clone().addScaledVector(right,side);
      if (!clearRoute(this.game.level,enemy.position,probe,enemy.radius)) return -Infinity;
      let space = .4;
      for (const other of this.items) {
        if (other !== enemy && other.alive) {
          space = Math.min(space, distance2D(probe,other.position) - enemy.radius - other.radius);
        }
      }
      return space;
    };
    const near = clearance(Math.sign(dodge)), far = clearance(-Math.sign(dodge));
    if (far > near+.1) dodge *= -1;
    else if (near === -Infinity) return;
    direction.multiplyScalar(1-.8*Math.abs(dodge)).addScaledVector(right,dodge).clampLength(0,1);
  }

  keepSpacing(enemy, position) {
    for (const other of this.items) {
      if (other === enemy || !other.alive) continue;
      const gap = enemy.radius + other.radius;
      const distance = distance2D(position, other.position);
      if (distance >= gap || distance < .001) continue;
      const push = (gap-distance)/distance;
      position.x += (position.x-other.position.x)*push;
      position.z += (position.z-other.position.z)*push;
      this.game.level.collision.resolve(position, enemy.radius);
    }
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

  retireWave() {
    // Character joints reuse cached geometry. Release only actor-owned GPU
    // resources, including sentry tracks, before spawning the next group.
    const shared = new Set(Object.values(this.geometryCache).flat(2));
    const resources = new Set();
    for (const enemy of this.items) {
      enemy.mesh.traverse(part=>{
        if (part.material) resources.add(part.material);
        if (part.geometry && !shared.has(part.geometry)) resources.add(part.geometry);
        if (part.isInstancedMesh) resources.add(part);
      });
    }
    for (const resource of resources) resource.dispose();
    this.clear();
  }

  clear() {
    for (const enemy of this.items) enemy.mesh.parent?.remove(enemy.mesh);
    this.items.length = 0;
    this.reservations.clear();
    this.coordinationTimer = 0;
  }
}
