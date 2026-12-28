import { turnDelta } from "./motion.js";

export function wantsAttack(enemy, distance) {
  if (enemy.lockedYaw != null) return true;
  const { attackRange, ranged } = enemy.config;
  // Ranged enemies hold their firing position near the edge of their range.
  const margin = ranged && enemy.state === "attack" ? .8 : 0;
  return distance <= attackRange + margin;
}

export function meleeHalfAngle(type) {
  return type === "heavy" ? .85 : .68;
}

export function meleeConnects(enemy, distance, bearing) {
  const arc = meleeHalfAngle(enemy.type);
  return distance <= enemy.config.attackRange &&
    Math.abs(turnDelta(enemy.lockedYaw, bearing)) <= arc;
}

// Lead only part of the travel time. A direction change can still dodge the shot.
export function leadTime(distance, speed, accuracy) {
  return Math.min(.38, distance / speed * .42 * accuracy);
}

// Resolve reactions before movement. Only a confirmed sighting permits combat.
export function nextState(enemy, visible, distance, reaction) {
  const { state, stateTime, alerted, lastKnown } = enemy;
  if (state === "hurt" && stateTime < .22) return "hurt";
  if (visible && !alerted) return "alert";
  if (state === "alert" && stateTime < .28 * reaction) return "alert";
  if (visible) return wantsAttack(enemy, distance) ? "attack" : "chase";
  if (state === "suspicious" && stateTime < .42 * reaction) return "suspicious";
  if (["chase","attack","hurt","alert","suspicious"].includes(state)) {
    return lastKnown ? "investigate" : "idle";
  }
  return state;
}

// In the firing band, trade forward speed for lateral movement. Damaged
// drones open a wider gap and leave a little room before their range limit.
export function droneSteering(distance, healthFraction, side) {
  const preferred = healthFraction < .4 ? 7.4 : 6;
  const forward = Math.max(-1, Math.min(.8, (distance-preferred)*.55));
  return { forward, lateral:side * (.72 - .36*Math.abs(forward)) };
}
