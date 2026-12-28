import { TILE } from "../data/worldConfig.js";

// EnemyManager.clearSight uses the full grid cell for a closed door, and
// the actual collision footprint for a crate. Barrels don't block vision.
export function sightBlockers(level) {
  const boxes = level.wallBoxes.slice();
  for (const door of level.doors) {
    if (door.passable) continue;
    const [x,z] = door.cell.map(v => v*TILE);
    boxes.push({min:{x,z}, max:{x:x+TILE,z:z+TILE}});
  }
  for (const crate of level.crates) if (crate.active) boxes.push(crate.box);
  return boxes;
}

// Intersect a horizontal ray with the x and z slabs of each nearby obstacle.
function trace(origin, angle, distance, boxes) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const inverseX = 1/(dx || 1e-12), inverseZ = 1/(dz || 1e-12);
  for (const {min,max} of boxes) {
    const x1 = (min.x-origin.x)*inverseX, x2 = (max.x-origin.x)*inverseX;
    const z1 = (min.z-origin.z)*inverseZ, z2 = (max.z-origin.z)*inverseZ;
    const entry = Math.max(0, Math.min(x1,x2), Math.min(z1,z2));
    const exit = Math.min(Math.max(x1,x2), Math.max(z1,z2));
    if (entry <= exit && entry < distance) distance = entry;
  }
  return {x:origin.x+dx*distance, z:origin.z+dz*distance};
}

// Vision is omnidirectional. Sample both sides of obstacle corners as well
// as the range circle to preserve narrow doorways and sharp shadows.
export function sightPolygon(origin, range, blockers) {
  const nearby = [];
  const angles = [];
  for (let i=-32; i<32; i++) angles.push(i*Math.PI/32);
  for (const box of blockers) {
    const {min,max} = box;
    if (min.x > origin.x+range || max.x < origin.x-range ||
        min.z > origin.z+range || max.z < origin.z-range) continue;
    nearby.push(box);
    for (const x of [min.x,max.x]) for (const z of [min.z,max.z]) {
      if ((x-origin.x)**2 + (z-origin.z)**2 > range*range) continue;
      const angle = Math.atan2(z-origin.z,x-origin.x);
      angles.push(angle-.0001, angle+.0001);
    }
  }
  angles.sort((a,b) => a-b);
  return angles.map(angle => trace(origin,angle,range,nearby));
}
