import * as THREE from "three";
import { behindWall } from "./occlusion.js";
import { TILE, WALL_HEIGHT } from "../data/worldConfig.js";

// Broad phase for whole groups before Three culls individual meshes.
// Never change simulation, map contacts, collision boxes or hit tests.
export class Visibility {
  constructor(level) {
    this.level = level;
    this.matrix = new THREE.Matrix4();
    this.frustum = new THREE.Frustum();
    this.sphere = new THREE.Sphere();
    this.walls = new Set();
    this.revision = 0;
  }

  update() {
    const { game, zoneManager, data, scenery, wallMeshes, pickups, crates, barrels } = this.level;
    const { camera, settings } = game;
    if (this.zone !== zoneManager.currentId) {
      this.zone = zoneManager.currentId;
      this.revision++;
      this.walls.clear();
      for (const mesh of wallMeshes) {
        if (mesh.scale.y < 1 || !zoneManager.isZoneVisible(mesh.userData.zoneId)) continue;
        this.walls.add(Math.floor(mesh.position.x/TILE)+","+Math.floor(mesh.position.z/TILE));
      }
    }
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    this.eye = camera.position;
    this.mirror = !settings.reflections ? null : data.id === "storm" ? .005 :
      scenery?.water?.visible ? scenery.water.position.y : null;
    // Keep an extra border for shadows reaching into the view. Low rooftop
    // sun casts much longer shadows than the indoor directional light.
    this.shadowBorder = settings.shadows ? (data.id === "storm" ? 9 : 2.5) : 0;
    for (const {batch,walls,submitted} of this.level.wallBatches) {
      if (!batch.parent.visible) continue;
      let count = 0, changed = false;
      for (const wall of walls) {
        if (!this.inView(wall,3.3)) continue;
        if (submitted[count] !== wall) {
          batch.setMatrixAt(count,wall.matrix);
          submitted[count] = wall;
          changed = true;
        }
        count++;
      }
      if (changed || count !== batch.count) this.revision++;
      batch.count = count;
      if (changed) batch.instanceMatrix.needsUpdate = true;
    }
    for (const {group,batches,signs} of this.level.details.values()) {
      if (!group.parent.visible) continue;
      for (const batch of batches) batch.prepare(this);
      for (const sign of signs) sign.visible = this.pointVisible(sign.position,1.15);
    }
    for (const enemy of game.enemies.items) {
      this.show(enemy.mesh, (enemy.alive || enemy.stateTime < 2.4) && this.inView(enemy.mesh,2.4));
      if (!enemy.mesh.visible) continue;
      // Hysteresis prevents detail flicker. Aiming extends the near range.
      const distance = this.eye.distanceTo(enemy.position)/camera.zoom;
      const distant = distance > (enemy.distant ? 23 : 27);
      if (distant !== enemy.distant) {
        enemy.rig.setDetail(distant);
        enemy.distant = distant;
      }
    }
    for (const item of pickups) this.show(item.mesh,item.active && this.inView(item.mesh,.9));
    for (const crate of crates) this.show(crate.mesh,crate.active && this.inView(crate.mesh,1.65));
    for (const barrel of barrels) this.show(barrel.mesh,barrel.active && this.inView(barrel.mesh,1));
  }

  show(mesh, visible) {
    // Collection and destruction also change mesh.visible outside this pass.
    if (mesh.userData.submitted !== visible) this.revision++;
    mesh.userData.submitted = visible;
    mesh.visible = visible;
  }

  inView(mesh,radius) {
    return this.level.zoneManager.isZoneVisible(mesh.userData.zoneId) &&
      this.pointVisible(mesh.position,radius+this.shadowBorder);
  }

  pointVisible(position,radius) {
    this.sphere.center.copy(position);
    this.sphere.radius = radius;
    if (!this.frustum.intersectsSphere(this.sphere)) {
      if (this.mirror == null) return false;
      this.sphere.center.y = 2*this.mirror - position.y;
      if (!this.frustum.intersectsSphere(this.sphere)) return false;
    }
    if (this.eye.y >= WALL_HEIGHT || position.y >= WALL_HEIGHT) return true;
    return !behindWall(this.walls,this.eye,position,this.sphere.radius);
  }
}
