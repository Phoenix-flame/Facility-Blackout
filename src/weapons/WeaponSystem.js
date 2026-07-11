import * as THREE from "three";
import { WEAPONS } from "../data/weaponConfig.js";
import { clamp, randomRange } from "../shared/math.js";

export class WeaponSystem {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.owned = WEAPONS.map((_, index) => index === 0);
    this.magazines = WEAPONS.map(weapon => weapon.magazine);
    this.reserve = { cells:72, shells:0, pulse:0, energy:0 };
    this.index = 0;
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.switchTimer = 0;
    this.anim = 0;
    this.fireKick = 0;
    this.emptyLatch = false;
    this.charge = 0;
    this.heat = 0;
    this.overheated = false;
    this.wasTriggerDown = false;
    this.autoReloadDelay = 0;
  }

  update(dt, input, time) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.anim += dt;
    this.fireKick = Math.max(0, this.fireKick - dt * 6);
    if (this.autoReloadDelay > 0) {
      this.autoReloadDelay = Math.max(0, this.autoReloadDelay - dt);
      if (this.autoReloadDelay === 0) this.reload();
    }
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.finishReload();
    }
    if (this.switchTimer > 0) this.switchTimer -= dt;
    for (let i = 0; i < WEAPONS.length; i++) {
      if (input.consume(`Digit${i + 1}`)) this.switchTo(i);
    }
    if (input.mouse.wheel) this.cycle(input.mouse.wheel > 0 ? 1 : -1);
    if (input.consume("KeyR")) this.reload();

    const weapon = this.current;
    if (weapon.id === "energy") this.updateEnergyRifle(dt, input);
    else {
      this.charge = 0;
      this.coolHeat(dt);
      const wantsFire = weapon.automatic ? input.mouse.left : input.mouse.leftPressed;
      if (wantsFire) this.fireStandard(input.mouse.right);
    }
    this.draw(time, this.game.player.velocity.length());
  }

  updateEnergyRifle(dt, input) {
    this.coolHeat(dt, input.mouse.left);
    if (this.overheated && this.heat <= 35) {
      this.overheated = false;
      this.game.hud.notify("ENERGY RIFLE COOLED");
    }
    const blocked = this.cooldown > 0 || this.reloadTimer > 0 || this.switchTimer > 0 || this.overheated;
    if (input.mouse.left && !blocked && this.magazines[this.index] > 0) {
      if (this.charge === 0) this.game.audio.tone("charge");
      this.charge = Math.min(1, this.charge + dt / this.current.chargeTime);
      if (this.charge >= 1) this.fireEnergy(1);
    } else if (!input.mouse.left && this.wasTriggerDown && this.charge >= this.current.minCharge && !blocked) {
      this.fireEnergy(this.charge);
    } else if (!input.mouse.left && this.charge < this.current.minCharge) {
      this.charge = 0;
    }
    if (input.mouse.left && !blocked && this.magazines[this.index] <= 0) this.reload();
    this.wasTriggerDown = input.mouse.left;
  }

  coolHeat(dt, charging = false) {
    if (!charging || this.overheated) {
      const multiplier = this.overheated ? 1.55 : 1;
      const coolRate = this.current.coolRate || 20;
      this.heat = Math.max(0, this.heat - coolRate * multiplier * dt);
    }
  }

  fireStandard(focused = false) {
    const weapon = this.current;
    if (!this.canFire()) return;
    if (this.magazines[this.index] <= 0) return this.handleEmpty();
    this.magazines[this.index]--;
    this.cooldown = weapon.fireDelay;
    this.fireKick = 1;
    this.game.player.addRecoil(weapon.recoil);
    this.game.audio.tone(weapon.id === "arc" ? "pistol" : weapon.id === "scatter" ? "scatter" : "pulse");
    this.game.emitSound(this.game.player.position, { radius:18, intensity:1, lifetime:.9, kind:"gunshot" });
    const origin = this.game.camera.position.clone();
    const base = new THREE.Vector3(0, 0, -1).applyQuaternion(this.game.camera.quaternion);
    const spread = weapon.spread * (focused ? .45 : 1);
    for (let i = 0; i < weapon.pellets; i++) {
      const direction = base.clone().add(new THREE.Vector3(
        this.game.random.range(-spread, spread),
        this.game.random.range(-spread, spread),
        this.game.random.range(-spread, spread)
      )).normalize();
      this.traceShot(origin, direction, weapon.damage);
    }
    this.game.stats.shotsFired += weapon.pellets;
    if (this.magazines[this.index] === 0 && this.reserve[weapon.ammo] > 0) this.autoReloadDelay = .18;
  }

  fireEnergy(charge) {
    const weapon = this.current;
    if (!this.canFire() || this.overheated) return;
    const ratio = clamp(charge, weapon.minCharge, 1);
    const cost = Math.min(this.magazines[this.index], Math.ceil(7 + ratio * 13));
    if (cost <= 0) return this.handleEmpty();
    this.magazines[this.index] -= cost;
    this.cooldown = weapon.fireDelay;
    this.fireKick = 1;
    this.charge = 0;
    this.heat = Math.min(100, this.heat + weapon.heatPerShot + ratio * weapon.heatPerCharge);
    this.overheated = this.heat >= 100;
    this.game.player.addRecoil(weapon.recoil * (.65 + ratio * .75));
    this.game.audio.tone("energy");
    this.game.emitSound(this.game.player.position, { radius:24, intensity:1.4, lifetime:1.1, kind:"energy-discharge" });
    const origin = this.game.camera.position.clone();
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(this.game.camera.quaternion).normalize();
    this.traceShot(origin, direction, weapon.damage + ratio * 72, 7 + ratio * 10);
    this.game.stats.shotsFired++;
    if (this.overheated) this.game.hud.notify("ENERGY RIFLE OVERHEATED");
  }

  traceShot(origin, direction, damage, particlePower = 3) {
    const wall = this.game.level.raycast(origin, direction, 80);
    const wallDistance = wall?.distance ?? 80;
    const enemyHit = this.game.enemies.raycast(origin, direction, wallDistance);
    if (enemyHit) {
      const appliedDamage = damage * (enemyHit.weakPoint ? enemyHit.enemy.config.weakPointMultiplier || 2 : 1);
      const applied = this.game.damage.enemy(enemyHit.enemy, appliedDamage, {
        eventId:this.game.damage.createId("shot"), source:origin, direction,
        point:enemyHit.point, weakPoint:enemyHit.weakPoint, intensity:particlePower / 3
      });
      if (applied) {
        this.game.stats.shotsHit++;
        this.game.stats.damageDealt += appliedDamage;
        if (enemyHit.weakPoint) this.game.hud.notify("WEAK POINT HIT");
      }
    } else if (wall) {
      const barrel = wall.object.userData.barrel;
      if (barrel) this.game.damage.barrel(barrel, damage, { eventId:this.game.damage.createId("barrel-shot"), point:wall.point, intensity:particlePower / 3 });
      else this.game.impacts.emit(wall.object.userData.materialType || "concrete", wall.point, particlePower / 3);
    }
  }

  canFire() {
    return this.cooldown <= 0 && this.reloadTimer <= 0 && this.switchTimer <= 0;
  }

  handleEmpty() {
    if (!this.emptyLatch) {
      this.game.audio.tone("locked");
      this.emptyLatch = true;
    }
    this.reload();
  }

  reload() {
    const weapon = this.current;
    const need = weapon.magazine - this.magazines[this.index];
    if (this.reloadTimer > 0 || need <= 0 || this.reserve[weapon.ammo] <= 0 || this.switchTimer > 0) return;
    this.charge = 0;
    this.reloadTimer = weapon.reload;
    this.game.audio.tone("reload");
    this.game.hud.notify(`RELOADING ${weapon.name}`);
  }

  finishReload() {
    const weapon = this.current;
    const amount = Math.min(weapon.magazine - this.magazines[this.index], this.reserve[weapon.ammo]);
    this.magazines[this.index] += amount;
    this.reserve[weapon.ammo] -= amount;
  }

  unlock(index, ammo) {
    const wasOwned = this.owned[index];
    this.owned[index] = true;
    this.addAmmo(WEAPONS[index].ammo, ammo);
    if (!wasOwned) this.switchTo(index);
    return true;
  }

  addAmmo(type, amount) {
    const weapon = WEAPONS.find(value => value.ammo === type);
    const max = weapon?.reserveMax ?? 200;
    if ((this.reserve[type] || 0) >= max) return false;
    this.reserve[type] = Math.min(max, (this.reserve[type] || 0) + amount);
    return true;
  }

  switchTo(index) {
    if (!this.owned[index] || index === this.index) return;
    this.index = index;
    this.switchTimer = .48;
    this.reloadTimer = 0;
    this.charge = 0;
    this.wasTriggerDown = false;
    this.game.audio.tone("ui");
  }

  cycle(direction) {
    for (let i = 1; i <= WEAPONS.length; i++) {
      const next = (this.index + i * direction + WEAPONS.length * 2) % WEAPONS.length;
      if (this.owned[next]) {
        this.switchTo(next);
        break;
      }
    }
  }

  draw(time, speed) {
    const context = this.ctx;
    context.clearRect(0, 0, 320, 180);
    const weapon = this.current;
    const bobX = Math.sin(time * 7) * Math.min(5, speed);
    const bobY = Math.abs(Math.cos(time * 7)) * Math.min(4, speed);
    const switchDrop = Math.sin(Math.min(1, this.switchTimer / .48) * Math.PI) * 70;
    const reloadDrop = this.reloadTimer > 0 ? Math.sin((1 - this.reloadTimer / weapon.reload) * Math.PI) * 55 : 0;
    const kick = this.fireKick * 18;
    context.save();
    context.translate(160 + bobX, 176 + bobY + switchDrop + reloadDrop + kick);
    context.fillStyle = "#020403";
    context.fillRect(-45, -5, 90, 40);
    if (weapon.id === "arc") {
      context.fillStyle = "#213b35"; context.fillRect(-24, -72, 48, 70);
      context.fillStyle = "#86c9aa"; context.fillRect(-18, -65, 36, 9);
      context.fillStyle = "#101a17"; context.fillRect(-15, -31, 30, 52);
      context.fillStyle = weapon.color; context.fillRect(-8, -71, 16, 3);
    } else if (weapon.id === "scatter") {
      context.fillStyle = "#4a3823"; context.fillRect(-46, -55, 92, 54);
      context.fillStyle = "#242a27"; context.fillRect(-34, -84, 68, 36);
      context.fillStyle = "#84653c"; context.fillRect(-44, -45, 88, 9);
      context.fillStyle = weapon.color; context.fillRect(-22, -80, 44, 4);
    } else if (weapon.id === "energy") {
      context.fillStyle = "#163e43"; context.fillRect(-58, -50, 116, 50);
      context.fillStyle = "#2b6870"; context.fillRect(-42, -82, 84, 38);
      context.fillStyle = "#07191c"; context.fillRect(-31, -37, 62, 39);
      context.fillStyle = this.overheated ? "#ff493d" : weapon.color;
      context.fillRect(-35, -75, 70 * Math.max(.08, this.charge), 7);
      context.globalAlpha = .35 + this.charge * .65;
      context.beginPath(); context.arc(0, -63, 8 + this.charge * 5, 0, Math.PI * 2); context.fill();
      context.globalAlpha = 1;
    } else {
      context.fillStyle = "#20283e"; context.fillRect(-54, -48, 108, 48);
      context.fillStyle = "#35446b"; context.fillRect(-38, -78, 76, 35);
      context.fillStyle = "#0c1220"; context.fillRect(-27, -29, 54, 44);
      context.fillStyle = weapon.color; context.fillRect(-25, -73, 50, 5);
    }
    context.fillStyle = "#b1a28a";
    context.fillRect(-56, -4, 31, 42); context.fillRect(25, -4, 31, 42);
    if (this.fireKick > .45) {
      context.globalAlpha = this.fireKick;
      context.fillStyle = weapon.color;
      context.beginPath();
      context.moveTo(-22, -83); context.lineTo(0, -120 - randomRange(0, 10));
      context.lineTo(22, -83); context.lineTo(0, -94); context.fill();
    }
    context.restore();
  }

  serialize() {
    return {
      owned: [...this.owned], magazines: [...this.magazines], reserve: { ...this.reserve },
      index: this.index, heat: this.heat, overheated: this.overheated, autoReloadDelay:this.autoReloadDelay
    };
  }

  restore(state = {}) {
    if (Array.isArray(state.owned)) this.owned = [...state.owned];
    if (Array.isArray(state.magazines)) this.magazines = [...state.magazines];
    if (state.reserve) this.reserve = { ...this.reserve, ...state.reserve };
    this.index = Number.isFinite(state.index) ? state.index : 0;
    this.heat = state.heat || 0;
    this.overheated = !!state.overheated;
    this.autoReloadDelay = state.autoReloadDelay || 0;
    this.charge = 0;
  }

  get current() { return WEAPONS[this.index]; }
}
