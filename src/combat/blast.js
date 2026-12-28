const radius = 6;
const chainRadius = 4.5;
const distance = (a,b) => Math.hypot(a.x - b.x, a.z - b.z);

// Clip the horizontal segment against the same solid footprints used for movement.
// Exclude barrels so the target barrel can't shield itself from ignition.
export function blockedByCover(origin, target, boxes) {
  return boxes.some(({ min, max }) => {
    let enter = 0, exit = 1;
    for (const axis of ["x", "z"]) {
      const delta = target[axis] - origin[axis];
      if (!delta) {
        if (origin[axis] < min[axis] || origin[axis] > max[axis]) return false;
        continue;
      }
      const a = (min[axis] - origin[axis]) / delta;
      const b = (max[axis] - origin[axis]) / delta;
      enter = Math.max(enter, Math.min(a,b));
      exit = Math.min(exit, Math.max(a,b));
      if (enter > exit) return false;
    }
    return true;
  });
}

export function detonate(level, barrel) {
  if (!barrel.active) return;
  barrel.active = barrel.solid = barrel.mesh.visible = false;
  barrel.fuse = 0;
  const { game } = level;
  const { player, damage } = game;
  const origin = barrel.mesh.position;
  const boxes = level.getCollisionBoxes({ ignoreBarrels:true });
  const id = damage.createId("explosion");
  game.explosions.spawn(origin);
  game.emitSound(origin, { kind:"explosion", radius:30, intensity:2, lifetime:1.4 });

  for (const enemy of game.enemies.items) {
    if (!enemy.alive) continue;
    const strength = 1 - distance(origin, enemy.position) / radius;
    if (strength <= 0 || blockedByCover(origin, enemy.position, boxes)) continue;
    damage.enemy(enemy, 80 * strength, {
      eventId:`${id}:enemy:${enemy.id}`, source:origin, point:enemy.position,
      intensity:1.5, knockback:strength
    });
  }

  const d = distance(origin, player.position);
  if (!player.dead && d < 12 && !blockedByCover(origin, player.position, boxes)) {
    if (game.settings.shake) player.shake = Math.max(player.shake, 1.6 * (1 - d / 12));
    if (d < radius) {
      const strength = 1 - d / radius;
      const protectedByShield = player.shield.remaining > 0;
      const hit = damage.player(60 * strength, {
        eventId:`${id}:player`, source:origin, point:player.position, intensity:1.5
      });
      if (hit && !protectedByShield && d > 0) {
        player.velocity.x += (player.position.x - origin.x) / d * 6 * strength;
        player.velocity.z += (player.position.z - origin.z) / d * 6 * strength;
      }
    }
  }

  for (const other of level.barrels) {
    if (!other.active || other.fuse || distance(origin, other.mesh.position) >= chainRadius) continue;
    if (!blockedByCover(origin, other.mesh.position, boxes)) other.fuse = .18;
  }

  level.destruction?.explode(origin,boxes);

  // Resolve cover against the pre-blast snapshot, even for crates that shatter.
  for (const crate of level.crates) {
    if (!crate.active) continue;
    const strength = 1 - distance(origin, crate.mesh.position) / radius;
    if (strength <= 0 || blockedByCover(origin, crate.mesh.position, boxes.filter(box => box !== crate.box))) continue;
    damage.crate(crate, 180 * strength, {source:origin});
  }
}

// Use game time, and advance existing fuses before starting the next wave.
export function updateFuses(level, dt) {
  let ready;
  for (const barrel of level.barrels) {
    if (!barrel.active || !barrel.fuse) continue;
    barrel.fuse = Math.max(0, barrel.fuse - dt);
    barrel.mesh.material.emissive.setHex(0xff6611);
    barrel.mesh.material.emissiveIntensity = 1.25 - 5 * barrel.fuse;
    if (!barrel.fuse) (ready ??= []).push(barrel);
  }
  if (ready) for (const barrel of ready) detonate(level, barrel);
}
