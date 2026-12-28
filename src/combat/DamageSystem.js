import { setCrateHealth } from "./crates.js";

export class DamageSystem {
  constructor(game) {
    this.game = game;
    this.counter = 0;
    this.processed = new Set();
    this.order = [];
  }

  createId(prefix = "damage") { return `${prefix}:${++this.counter}`; }

  claim(eventId) {
    const id = eventId || this.createId();
    if (this.processed.has(id)) return false;
    this.processed.add(id);
    this.order.push(id);
    if (this.order.length > 512) this.processed.delete(this.order.shift());
    return true;
  }

  enemy(enemy, amount, context = {}) {
    if (!enemy?.alive || amount <= 0 || !this.claim(context.eventId)) return false;
    const material = context.weakPoint ? "energy" : enemy.materialType;
    this.game.impacts.emit(material, context.point || enemy.position, context.intensity || 1);
    this.game.impacts.decals?.splatter(enemy, amount, context);
    enemy.receiveDamage(amount, context.source, context.direction, context);
    return true;
  }

  player(amount, context = {}) {
    if (!this.game.player || this.game.player.dead || this.game.player.damageCooldown > 0 || amount <= 0 || !this.claim(context.eventId)) return false;
    if (this.game.player.shield.remaining > 0) {
      this.game.audio.tone("deflect");
      this.game.player.damageCooldown = .12;
      return true;
    }
    const material = this.game.player.armor > 0 ? "armor" : "flesh";
    this.game.impacts.emit(material, context.point || this.game.player.position, context.intensity || 1);
    this.game.player.receiveDamage(amount, context.source);
    return true;
  }

  crate(crate, amount, context = {}) {
    if (!crate?.active || amount <= 0 || !this.claim(context.eventId)) return false;
    setCrateHealth(crate, crate.health - amount);
    this.game.impacts.emit("concrete", context.point || crate.mesh.position, context.intensity || 1);
    if (!crate.active) {
      this.game.level.destruction?.shatterCrate(crate,context.source);
      this.game.smokeAndDebris?.plume(crate.mesh.position,7,1.6,3,true);
      this.game.particles.burst(crate.mesh.position, 0x947142, 22, 4.5, .15);
      this.game.particles.burst(crate.mesh.position, 0x564f3c, 10, 3.2, .22);
    }
    return true;
  }

  barrel(barrel, amount, context = {}) {
    if (!barrel?.active || amount <= 0 || !this.claim(context.eventId)) return false;
    this.game.impacts.emit("metal", context.point || barrel.mesh.position, context.intensity || 1);
    barrel.health -= amount;
    if (barrel.health <= 0) this.game.level.explodeBarrel(barrel);
    return true;
  }

  serialize() { return { counter:this.counter }; }

  restore(state = {}) {
    this.counter = state.counter || 0;
    this.processed.clear();
    this.order.length = 0;
  }
}
