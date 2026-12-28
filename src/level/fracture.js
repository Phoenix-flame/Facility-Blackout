import { DeterministicRandom } from "../core/DeterministicRandom.js";

// Split a strip at irregular seams. Preserve its total length and give each
// piece enough width to remain legible at the lowest render resolution.
export function splitStrip(length, count, random) {
  const segments = [];
  let start = -length/2;
  for (let i=1;i<=count;i++) {
    const end = i === count ? length/2 : length*((i+random.range(-.31,.31))/count-.5);
    segments.push({offset:(start+end)/2,width:end-start});
    start = end;
  }
  return segments;
}

export function grilleLayout(seed) {
  const random = new DeterministicRandom(seed);
  const parts = [];
  for (let row=0; row<7; row++) {
    for (const {offset,width} of splitStrip(2.24,3,random)) {
      parts.push({x:offset,y:(row-3)*.21,width,height:.17});
    }
  }
  return parts;
}

// Local distance to the nearest point of each strip, so shots close to a
// seam can shear both sides. A broken piece can never be released twice.
export function fracture(parts, x, y, radius) {
  const broken = [];
  for (const part of parts) {
    if (part.broken) continue;
    const dx = Math.max(0,Math.abs(part.x-x)-part.width/2);
    const dy = Math.max(0,Math.abs(part.y-y)-part.height/2);
    if (dx*dx + dy*dy <= radius*radius) {
      part.broken = true;
      broken.push(part);
    }
  }
  return broken;
}
