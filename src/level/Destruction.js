import { DetailBatch } from "./DetailBatch.js";
import * as THREE from "three";
import { blockedByCover } from "../combat/blast.js";
import { grilleLayout, fracture, splitStrip } from "./fracture.js";
import { DeterministicRandom } from "../core/DeterministicRandom.js";
import { randomRange } from "../shared/math.js";

// The shell remains structural. Each grille has a separate, removable skin
// over pipes and a backing plate in the static scenery batch.
export class Destruction {
  constructor(level) {
    this.level = level;
    this.panels = [];
    this.batches = [];
  }

  grille(zone, x, z, dx, dz, box, cable) {
    const normal = new THREE.Vector3(-dx,0,-dz);
    const tangent = new THREE.Vector3(-dz,0,dx);
    const yaw = Math.atan2(-dx,-dz);
    const center = new THREE.Vector3(x,1.52,z).addScaledVector(normal,.17);
    const seed = Math.round(x*193 + z*823);
    const panel = {center,normal,tangent,zoneId:zone.id,parts:grilleLayout(seed)};
    this.panels.push(panel);
    box(x,center.y,z,2.52,1.78,.08,0x10171c,yaw);
    for (const side of [-1,1]) {
      const rail = center.clone().addScaledVector(tangent,1.18*side);
      box(rail.x,center.y,rail.z,.12,1.67,.11,0x505c5d,yaw);
      box(center.x,center.y+side*.8,center.z,2.48,.11,.11,zone.palette.accent,yaw);
    }
    for (let i=-3;i<=3;i++) {
      const base = center.clone().addScaledVector(normal,-.09).addScaledVector(tangent,i*.295);
      const color = i%2 ? 0x965130 : 0x527073;
      cable(base.clone().setY(.75),base.clone().setY(2.28),.056,color);
      cable(base.clone().setY(1.63),base.clone().setY(1.76),.08,0xacb9b6);
    }
    for (const part of panel.parts) {
      part.position = center.clone().addScaledVector(tangent,part.x);
      part.position.y += part.y;
      part.color = part.y===0 ? 0xc07b2a : 0x617174;
      const body = new THREE.Object3D();
      body.position.copy(part.position);
      body.rotation.set(-.28,yaw,0,"YXZ");
      body.scale.set(part.width-.012,part.height,.075);
      body.updateMatrix();
      part.matrix = body.matrix;
    }
  }

  build() {
    for (const zone of this.level.data.zones) {
      const panels = this.panels.filter(p=>p.zoneId===zone.id);
      if (!panels.length) continue;
      const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(),
        new THREE.MeshStandardMaterial({roughness:.48,metalness:.37}),
        panels.reduce((sum,p)=>sum+p.parts.length,0));
      // Keep an independent CPU raycast proxy for shots from any direction.
      batch.userData.zoneId = zone.id;
      batch.userData.grille = true;
      const { group, batches } = this.level.details.get(zone.id);
      batches.push(new DetailBatch(group,batch.geometry,batch.material,panels.flatMap(p=>p.parts)));
      this.batches.push(batch);
      for (const panel of panels) panel.batch = batch;
      this.rebuild(batch);
    }
  }

  rebuild(batch) {
    // Rebuild hit surfaces only when fragments break or a save is loaded.
    batch.count = 0;
    for (const panel of this.panels) {
      if (panel.batch !== batch) continue;
      for (const part of panel.parts) {
        if (part.broken) continue;
        batch.setMatrixAt(batch.count++,part.matrix);
      }
    }
    batch.boundingSphere = null;
  }

  hit(point,damage) {
    for (const panel of this.panels) {
      if (point.distanceToSquared(panel.center)>2.4) continue;
      const delta = point.clone().sub(panel.center);
      if (Math.abs(delta.dot(panel.normal))>.39) continue;
      const radius = Math.min(.95,.055+damage*.006);
      if (this.breakApart(panel,delta.dot(panel.tangent),delta.y,radius)) return true;
    }
    return false;
  }

  explode(origin,boxes) {
    for (const panel of this.panels) {
      const toBlast = origin.clone().sub(panel.center);
      const distance = toBlast.length();
      if (distance>5 || toBlast.dot(panel.normal)<=0 || blockedByCover(origin,panel.center,boxes)) continue;
      this.breakApart(panel,THREE.MathUtils.clamp(toBlast.dot(panel.tangent),-.9,.9),
        THREE.MathUtils.clamp(toBlast.y,-.5,.5),.3+(5-distance)*.49);
    }
  }

  breakApart(panel,x,y,radius) {
    const parts = fracture(panel.parts,x,y,radius);
    if (!parts.length) return false;
    const { smokeAndDebris, particles } = this.level.game;
    for (const part of parts) {
      const v = panel.normal.clone().multiplyScalar(randomRange(.75,3.8));
      v.addScaledVector(panel.tangent,randomRange(-1.4,1.4));
      v.y = randomRange(.15,2.4);
      smokeAndDebris.fragment(part.position,part.width,.075,part.height,part.color,v);
    }
    this.rebuild(panel.batch);
    const point = panel.center.clone().addScaledVector(panel.tangent,x);
    point.y += y;
    particles.burst(point,0xffbb55,8,2.4,.046);
    smokeAndDebris.plume(point,3,.85,2.6,true);
    return true;
  }

  shatterCrate(crate,source) {
    const center = crate.mesh.position;
    const random = new DeterministicRandom(541+crate.mesh.userData.crateIndex);
    const push = source ? center.clone().sub(source).setY(0).setLength(1.3) : new THREE.Vector3();
    const fx = this.level.game.smokeAndDebris;
    // Break the four sides into boards and kick them away from the hit.
    for (let side=0;side<4;side++) {
      const angle = side*Math.PI/2;
      const normal = new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
      const tangent = new THREE.Vector3(-normal.z,0,normal.x);
      for (let row=-1;row<=1;row++) {
        for (const strip of splitStrip(1.7,2,random)) {
          const point = center.clone().addScaledVector(normal,.77).addScaledVector(tangent,strip.offset);
          point.y += row*.5;
          const v = push.clone().addScaledVector(normal,random.range(.75,3)).addScaledVector(tangent,random.range(-1,1));
          v.y = random.range(1,4.7);
          fx.fragment(point,strip.width,.055,random.range(.12,.31),row ? 0x785330 : 0x514735,v);
        }
      }
    }
  }

  serialize() {
    return this.panels.map(panel=>panel.parts.reduce((mask,p,i)=>p.broken ? mask | (1<<i) : mask,0));
  }

  restore(masks = []) {
    this.panels.forEach((panel,index)=>panel.parts.forEach((part,i)=>{
      part.broken = !!(masks[index] & (1<<i));
    }));
    for (const batch of this.batches) this.rebuild(batch);
  }
}
