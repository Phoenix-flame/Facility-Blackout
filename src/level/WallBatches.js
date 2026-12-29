import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";

// Keep batches small enough to cull off-camera sections, and never cross a
// visibility zone. The original boxes remain world-space raycast proxies.
export function batchWalls(walls) {
  const groups = new Map();
  const batches = [];
  const span = TILE * 6;
  for (const wall of walls) {
    const {x,z} = wall.position;
    const key = [wall.parent.id,wall.material.id,Math.floor(x/span),Math.floor(z/span)].join("/");
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(wall);
  }
  for (const group of groups.values()) {
    const first = group[0];
    const parent = first.parent;
    const batch = new THREE.InstancedMesh(first.geometry,first.material,group.length);
    batch.name = "Wall panels";
    batch.castShadow = batch.receiveShadow = true;
    group.forEach((wall,index)=>{
      wall.updateWorldMatrix(true,false);
      batch.setMatrixAt(index,wall.matrix);
      parent.remove(wall);
      wall.matrixAutoUpdate = false;
    });
    // Keep the conservative full bound when compacting the visible subset.
    batch.computeBoundingSphere();
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batches.push({batch, walls:group, submitted:group.slice()});
    parent.add(batch);
  }
  return batches;
}
