import { WALL_HEIGHT } from "../data/worldConfig.js";

// Cosmetic fragments only query the level. Sleeping pieces stay out of the
// movement, targeting and navigation lists.
export function stepDebris(piece, dt, level) {
  if (piece.settled || dt <= 0) return;
  const { x, z, thickness } = piece;
  const half = thickness / 2;
  const blocked = (x,z) => level.isSolidWorld(x,z) || level.props.some(prop => {
    if (!prop.solid || !prop.box) return false;
    const {min,max} = prop.box;
    return piece.y < max.y && x > min.x && x < max.x && z > min.z && z < max.z;
  });
  const nextX = x + dt * piece.vx;
  if (blocked(nextX,z)) piece.vx *= -.38;
  else piece.x = nextX;
  const nextZ = z + dt * piece.vz;
  if (blocked(piece.x,nextZ)) piece.vz *= -.38;
  else piece.z = nextZ;
  piece.vy -= 13 * dt;
  piece.y += piece.vy * dt;
  piece.tilt += dt * piece.spin;
  piece.yaw += dt * piece.spin * .68;
  if (level.data.id !== "storm" && piece.y + half > WALL_HEIGHT) {
    piece.y = WALL_HEIGHT - half;
    piece.vy = -Math.abs(piece.vy)*.35;
  }
  const floor = level.floorHeight(piece.x,piece.z) + half + .006;
  if (piece.y > floor) return;
  piece.y = floor;
  piece.vx *= .56;
  piece.vz *= .56;
  piece.vy = Math.abs(piece.vy)*.32;
  piece.spin *= .55;
  if (piece.vy < .55) {
    piece.settled = true;
    piece.tilt = 0;
  }
}
