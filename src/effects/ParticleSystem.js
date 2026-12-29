import * as THREE from "three";
import { randomRange } from "../shared/math.js";

// Keep one geometry, material and dynamic instance buffer for every burst.
export class ParticleSystem {
  constructor(scene, game, max = 160) {
    this.game = game;
    this.pool = Array.from({length:max},()=>({
      position:new THREE.Vector3(), velocity:new THREE.Vector3(), color:new THREE.Color(),
      size:0, life:0, maxLife:0, zoneId:null
    }));
    const geometry = new THREE.BoxGeometry();
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(max),1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("instanceOpacity",this.alpha);
    const material = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false});
    material.onBeforeCompile = shader => {
      shader.vertexShader = "attribute float instanceOpacity; varying float fade;\n" +
        shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n fade = instanceOpacity;");
      shader.fragmentShader = "varying float fade;\n" +
        shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n diffuseColor.a *= fade;");
    };
    this.matrix = new THREE.Matrix4();
    this.batch = new THREE.InstancedMesh(geometry,material,max);
    this.batch.frustumCulled = false; // Each instance is tested before upload.
    this.batch.count = 0;
    this.batch.setColorAt(0,this.pool[0].color);
    this.batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.batch.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.batch);
  }

  burst(position, color = 0xff5533, count = 8, power = 3, size = .08) {
    const zones = this.game.level.zoneManager;
    const zoneId = zones.zoneIdAtPosition(position);
    if (!zones.isZoneActive(zoneId)) return;
    const distance = this.game.camera.position.distanceTo(position);
    const budget = Math.ceil(count * (distance > 25 ? .25 : distance > 14 ? .6 : 1));
    let spawned = 0;
    for (const particle of this.pool) {
      if (particle.life > 0) continue;
      particle.life = particle.maxLife = randomRange(.22,.7);
      particle.zoneId = zoneId;
      particle.position.copy(position);
      particle.size = size * randomRange(.6,1.5);
      particle.color.set(color);
      particle.velocity.set(randomRange(-1,1),randomRange(.1,1.3),randomRange(-1,1))
        .normalize().multiplyScalar(randomRange(power*.45,power));
      if (++spawned >= budget) break;
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (p.life<=0) continue;
      p.life -= dt;
      p.velocity.y -= 5.4*dt;
      p.position.addScaledVector(p.velocity,dt);
    }
  }

  prepare(visibility) {
    const {batch,alpha,matrix} = this;
    batch.count = 0;
    for (const p of this.pool) {
      if (p.life<=0 || !this.game.level.zoneManager.isZoneActive(p.zoneId) ||
          !visibility.pointVisible(p.position,p.size)) continue;
      matrix.makeScale(p.size,p.size,p.size).setPosition(p.position);
      batch.setMatrixAt(batch.count,matrix);
      batch.setColorAt(batch.count,p.color);
      alpha.setX(batch.count++,p.life/p.maxLife);
    }
    batch.visible = batch.count > 0;
    if (batch.count) batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = alpha.needsUpdate = true;
  }

  get activeCount() { return this.batch.count; }
}
