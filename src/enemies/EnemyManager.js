import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";
import { distance2D, segmentSphere, cellCenter, worldToCell } from "../shared/math.js";
import { Enemy } from "./Enemy.js";

export class EnemyManager {
  constructor(game, spawns = []) {
    this.game = game;
    this.items = [];
    const countFactor = game.difficulty.count;
    spawns.forEach((spawn, index) => {
      if (index < 3 || Math.random() <= countFactor) this.items.push(new Enemy(this, [spawn[0], spawn[1]], spawn[2]));
    });
  }

  update(dt, time) { for (const enemy of this.items) enemy.update(dt, time); }

  raycast(origin, direction, maxDistance) {
    let best = null;
    for (const enemy of this.items) {
      if (!enemy.alive) continue;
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
    for (const enemy of this.items) if (enemy.alive && distance2D(enemy.position, position) < radius) enemy.alert(position);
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

  findPath(start, target) {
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
    for (const spawn of spawns) this.items.push(new Enemy(this, [spawn[0], spawn[1]], spawn[2], encounterTag));
    this.game.stats.totalEnemies += spawns.length;
    this.alertNearby(this.game.player.position, 100);
  }

  countAliveByTag(tag) { return this.items.filter(enemy => enemy.alive && enemy.encounterTag === tag).length; }

  onEnemyKilled() { /* Objective systems query tagged survivors during their update. */ }

  serialize() { return this.items.filter(enemy => enemy.alive).map(enemy => enemy.serialize()); }

  restore(states = []) {
    this.clear();
    for (const state of states) {
      const [x, y, z] = state.position;
      const spawn = [(x - TILE / 2) / TILE, (z - TILE / 2) / TILE];
      const enemy = new Enemy(this, spawn, state.type, state.encounterTag || null);
      enemy.position.set(x, y, z);
      enemy.health = state.health;
      enemy.state = state.state || "idle";
      enemy.alerted = !!state.alerted;
      enemy.lastKnown = state.lastKnown ? new THREE.Vector3().fromArray(state.lastKnown) : null;
      enemy.mesh.position.copy(enemy.position);
      this.items.push(enemy);
    }
  }

  clear() {
    for (const enemy of this.items) this.game.level.group.remove(enemy.mesh);
    this.items.length = 0;
  }
}
