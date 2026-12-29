import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";

// One draw per material and zone, but only submit parts from visible cells.
// Group bounds include the full extent of pipes and cables crossing cell edges.
export class DetailBatch {
  constructor(parent,geometry,material,parts) {
    const mesh = this.mesh = new THREE.InstancedMesh(geometry,material,parts.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0,new THREE.Color());
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.receiveShadow = true;
    parent.add(mesh);

    geometry.computeBoundingBox();
    const cells = new Map(), box = new THREE.Box3();
    for (const part of parts) {
      const e = part.matrix.elements;
      const key = Math.floor(e[12]/TILE)+","+Math.floor(e[14]/TILE);
      if (!cells.has(key)) cells.set(key,{bounds:new THREE.Box3(),parts:[]});
      const cell = cells.get(key);
      cell.bounds.union(box.copy(geometry.boundingBox).applyMatrix4(part.matrix));
      cell.parts.push(part);
    }
    const bounds = new THREE.Box3();
    this.cells = [];
    for (const cell of cells.values()) {
      bounds.union(cell.bounds);
      this.cells.push({sphere:cell.bounds.getBoundingSphere(new THREE.Sphere()),parts:cell.parts});
    }
    mesh.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    this.submitted = [];
    this.color = new THREE.Color();
  }

  prepare(visibility) {
    const {mesh,submitted} = this;
    let count = 0, changed = false;
    for (const {sphere,parts} of this.cells) {
      if (!visibility.pointVisible(sphere.center,sphere.radius)) continue;
      for (const part of parts) {
        if (part.broken || (part.crate && !part.crate.active)) continue;
        if (submitted[count] !== part) {
          submitted[count] = part;
          mesh.setMatrixAt(count,part.matrix);
          mesh.setColorAt(count,this.color.setHex(part.color));
          changed = true;
        }
        count++;
      }
    }
    mesh.count = count;
    if (changed) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
}
