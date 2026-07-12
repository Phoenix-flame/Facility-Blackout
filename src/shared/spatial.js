export const PICKUP_COLLECTION_RADIUS = 1.8;
export const PICKUP_PROXIMITY_RADIUS = 3;

export function horizontalDistance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function isWithinPickupRange(pickupPosition, playerPosition) {
  return horizontalDistance(pickupPosition, playerPosition) <= PICKUP_COLLECTION_RADIUS;
}
