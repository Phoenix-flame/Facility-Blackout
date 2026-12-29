import { TILE } from "../data/worldConfig.js";

// Project the entire footprint onto intervening tile-centre planes. Cull
// only if one plane is solid across the full interval, including both ends.
// A single centre ray would wrongly hide actors peeking through a doorway.
export function behindWall(walls, eye, point, radius) {
  const horizontal = Math.abs(point.x-eye.x) > Math.abs(point.z-eye.z);
  const a = horizontal ? "x" : "z", b = horizontal ? "z" : "x";
  const length = Math.abs(point[a]-eye[a]);
  const delta = point[b]-eye[b];
  if (!Number.isFinite(length+radius+delta) || length <= radius + TILE) return false;
  const sign = Math.sign(point[a]-eye[a]);
  const near = length-radius, far = length+radius;
  const left = (delta-radius) / (delta<radius ? near : far);
  const right = (delta+radius) / (delta>-radius ? near : far);
  for (let tile=Math.floor(eye[a]/TILE)+sign; ; tile+=sign) {
    const distance = ((tile+.5)*TILE-eye[a])*sign;
    if (distance >= near) return false;
    const min = Math.floor((eye[b]+distance*left-.01)/TILE);
    const max = Math.floor((eye[b]+distance*right+.01)/TILE);
    let solid = true;
    for (let i=min;i<=max;i++) {
      if (!walls.has(horizontal ? tile+","+i : i+","+tile)) { solid=false; break; }
    }
    if (solid) return true;
  }
}
