import * as THREE from "three";
import { randomRange } from "../shared/math.js";

export class ParticleSystem {
  constructor(scene, game, max = 160) {
    this.scene = scene;
    this.game = game;
    this.pool = [];
    this.geometry = new THREE.BoxGeometry(.07, .07, .07);
    for (let index = 0; index < max; index++) {
      const material = new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, depthWrite:false });
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, velocity:new THREE.Vector3(), life:0, maxLife:0, zoneId:null });
    }
  }

  burst(position, color = 0xff5533, count = 8, power = 3, size = .08) {
    let spawned = 0;
    const zoneId = this.game.level.zoneManager.zoneIdAtPosition(position);
    for (const particle of this.pool) {
      if (particle.life > 0) continue;
      particle.life = particle.maxLife = randomRange(.22, .7);
      particle.zoneId = zoneId;
      particle.mesh.visible = this.game.level.zoneManager.isZoneActive(zoneId);
      particle.mesh.position.copy(position);
      particle.mesh.scale.setScalar(size / .07 * randomRange(.6, 1.5));
      particle.mesh.material.color.set(color);
      particle.mesh.material.opacity = 1;
      particle.velocity.set(randomRange(-1, 1), randomRange(.1, 1.3), randomRange(-1, 1)).normalize().multiplyScalar(randomRange(power * .45, power));
      if (++spawned >= count) break;
    }
  }

  update(dt) {
    for (const particle of this.pool) {
      if (particle.life <= 0) continue;
      const active = this.game.level.zoneManager.isZoneActive(particle.zoneId);
      particle.mesh.visible = active;
      if (!active) continue;
      particle.life -= dt;
      if (particle.life <= 0) { particle.mesh.visible = false; continue; }
      particle.velocity.y -= 5.4 * dt;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      particle.mesh.material.opacity = particle.life / particle.maxLife;
    }
  }

  get activeCount() { return this.pool.filter(particle => particle.life > 0 && this.game.level.zoneManager.isZoneActive(particle.zoneId)).length; }
}
