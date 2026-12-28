import { TILE } from "../data/worldConfig.js";
import { horizontalDistance } from "../shared/spatial.js";

// Tile centres alone put a waypoint inside every crate. Include the edges
// between tiles so actors can pass a prop on either side.
const step = TILE / 2;
const directions = [[step,0],[-step,0],[0,step],[0,-step]];
export const waypointKey = ({x,z}) => Math.round(x/step) + "," + Math.round(z/step);

export function blocked(level, x, z, radius) {
  if (level.isSolidWorld(x,z,radius)) return true;
  return level.props.some(prop => {
    if (!prop.active || !prop.solid) return false;
    const center = prop.mesh.position;
    const extent = (prop.type === "crate" ? .85 : .52) + radius;
    return Math.abs(x-center.x) < extent && Math.abs(z-center.z) < extent;
  });
}

export function clearRoute(level, from, to, radius) {
  const count = Math.ceil(horizontalDistance(from,to)/.45);
  for (let i=1; i<=count; i++) {
    const x = from.x + (to.x-from.x)*i/count;
    const z = from.z + (to.z-from.z)*i/count;
    if (blocked(level,x,z,radius)) return false;
  }
  return true;
}

function nearestNode(level, point, radius) {
  const cx = Math.round(point.x/step)*step, cz = Math.round(point.z/step)*step;
  let nearest, best = Infinity;
  for (let z=cz-step; z<=cz+step; z+=step) {
    for (let x=cx-step; x<=cx+step; x+=step) {
      const distance = Math.hypot(x-point.x,z-point.z);
      if (distance < best && !blocked(level,x,z,radius) && clearRoute(level,point,{x,z},radius)) {
        nearest = {x,z};
        best = distance;
      }
    }
  }
  return nearest;
}

export function findRoute(level, enemy, target, reservations) {
  const { position, radius } = enemy;
  if (clearRoute(level,position,target,radius)) return [target];
  const start = nearestNode(level,position,radius);
  const end = nearestNode(level,target,radius);
  if (!start || !end) return [];
  const open = [{...start, g:0, f:0}];
  const cost = new Map([[waypointKey(start),0]]);
  const closed = new Set();
  while (open.length && closed.size < 600) {
    open.sort((a,b) => b.f-a.f || a.g-b.g);
    const current = open.pop();
    const key = waypointKey(current);
    if (closed.has(key)) continue;
    closed.add(key);
    if (current.x === end.x && current.z === end.z) {
      const path = [target];
      for (let n=current; n; n=n.parent) path.push({x:n.x,z:n.z});
      path.reverse();
      // Skip intermediate points only when the whole body fits.
      while (path.length>1 && clearRoute(level,position,path[1],radius)) path.shift();
      return path;
    }
    for (const [dx,dz] of directions) {
      const x = current.x+dx, z = current.z+dz;
      const next = waypointKey({x,z});
      if (closed.has(next)) continue;
      const owner = reservations.get(next);
      // A squad mate can slow a route through a doorway, never seal it.
      const g = current.g + step + (owner && owner !== enemy.id ? 3 : 0);
      if (g >= (cost.get(next) ?? Infinity) || blocked(level,x,z,radius)) continue;
      cost.set(next,g);
      open.push({x,z,g,f:g+Math.abs(x-end.x)+Math.abs(z-end.z),parent:current});
    }
  }
  return [];
}
