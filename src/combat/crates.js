export const crateHealth = 54;

export function setCrateHealth(crate, health) {
  crate.health = Math.max(0, health);
  crate.active = crate.solid = crate.mesh.visible = crate.health > 0;
  crate.setCaseVisible?.(crate.active);
}
