import { weaponLight } from "./weaponLight.js";
import { WEAPONS } from "../data/weaponConfig.js";
import { PLAYER } from "../data/playerConfig.js";
import { drawViewWeapon } from "./drawViewWeapon.js";

const saturate = value => Math.max(0, Math.min(1, value));
const switchTime = .42;
const rifle = WEAPONS.find(weapon => weapon.id === "energy");

export class WeaponSystem {
  constructor(game, canvas) {
    this.game = game;
    this.ctx = canvas.getContext("2d");
    this.owned = WEAPONS.map((_, index) => index === 0);
    this.magazines = WEAPONS.map(weapon => weapon.magazine);
    this.reserve = { cells:72, shells:0, pulse:0, energy:0 };
    this.index = 0;
    this.heat = 0;
    this.overheated = false;
    this.autoReloadDelay = 0;
    this.resetHandling();
  }

  resetHandling() {
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.switchTimer = 0;
    this.triggerBuffer = 0;
    this.charge = 0;
    this.emptyLatch = false;
    this.shotAge = Infinity;
    this.shotPower = 0;
    this.burst = 0;
    this.focus = 0;
    this.brace = 0;
    this.swayX = this.swayY = 0;
    this.hitTimer = 0;
  }

  update(dt, input, time) {
    const { mouse } = input;
    if (this.current.shellTime && this.shotAge < .37 && this.shotAge + dt >= .37) {
      this.game.audio.tone("pump");
    }
    this.shotAge += dt;
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    this.switchTimer = Math.max(0, this.switchTimer - dt);
    this.triggerBuffer = Math.max(0, this.triggerBuffer - dt);
    this.burst = Math.max(0, this.burst - dt * 1.65);
    if (!mouse.left) this.emptyLatch = false;
    // Keep the fractional frame on continuous fire so frame rate doesn't set RPM.
    const carry = this.cooldown > 0 && mouse.left && !mouse.leftPressed && this.current.automatic
      ? Math.max(0, dt - this.cooldown) : 0;
    this.cooldown = Math.max(0, this.cooldown - dt);

    for (let i = 0; i < WEAPONS.length; i++) {
      if (input.consume(`Digit${i + 1}`)) this.switchTo(i);
    }
    if (mouse.wheel) this.cycle(Math.sign(mouse.wheel));
    if (this.reloadTimer > 0) this.advanceReload(dt);
    if (this.autoReloadDelay > 0) {
      this.autoReloadDelay = Math.max(0, this.autoReloadDelay - dt);
      if (!this.autoReloadDelay) this.reload();
    }
    if (input.consume("KeyR")) this.reload();
    const weapon = this.current;
    if (mouse.leftPressed && weapon.shellTime && this.magazines[this.index] > 0) {
      this.reloadTimer = 0;
    }

    this.updateAim(dt, mouse);
    const energy = weapon.id === "energy";
    if (!energy || !mouse.left || !this.canFire() || this.overheated || !this.magazines[this.index]) {
      this.heat = Math.max(0, this.heat - rifle.coolRate * (this.overheated ? 1.55 : 1) * dt);
      if (this.overheated && this.heat <= 35) {
        this.overheated = false;
        if (energy) this.game.hud.notify("ENERGY RIFLE COOLED");
      }
    }
    if (energy) {
      this.updateEnergyRifle(dt, mouse.left);
    } else {
      if (mouse.leftPressed) this.triggerBuffer = .105;
      if (this.canFire() && (this.triggerBuffer > 0 || (weapon.automatic && mouse.left))) {
        this.triggerBuffer = 0;
        if (this.magazines[this.index] > 0) this.fireStandard(carry);
        else this.handleEmpty();
      }
    }
    this.draw(time);
  }

  updateAim(dt, mouse) {
    const target = mouse.right && !this.reloadTimer && !this.switchTimer ? 1 : 0;
    const blend = 1 - Math.exp(-16 * dt);
    this.focus += (target - this.focus) * blend;
    const bracing = mouse.left || this.shotAge < .17;
    this.brace += ((bracing ? 1 : 0) - this.brace) * blend;
    if (Math.abs(this.focus - target) < .001) this.focus = target;
    const camera = this.game.camera;
    // Ease out from the previous zoom even if the new weapon has a different optic.
    const goal = target ? this.current.zoom : 1;
    const zoom = this.focus === target ? goal : camera.zoom + (goal - camera.zoom) * blend;
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    const sway = this.game.settings.bob ? (1 - .8 * this.focus) : 0;
    const lag = delta => -Math.max(-5, Math.min(5, delta * .004 / Math.max(dt, .001))) * sway;
    this.swayX += (lag(mouse.dx) - this.swayX) * blend;
    this.swayY += (lag(mouse.dy) - this.swayY) * blend;
  }

  get spread() {
    const speed = saturate(this.game.player.velocity.length() / PLAYER.sprintSpeed);
    return this.current.spread * (this.game.kit?.has("steady") ? .7 : 1) * (1 + .6 * speed + this.burst) * (1 - .55 * this.focus);
  }

  get flash() {
    return saturate(1 - this.shotAge / .075) * this.shotPower;
  }

  updateEnergyRifle(dt, held) {
    if (!this.canFire() || this.overheated) return;
    if (held) {
      if (!this.magazines[this.index]) return this.handleEmpty();
      if (!this.charge) this.game.audio.tone("charge");
      this.charge = Math.min(1, this.charge + dt / this.current.chargeTime);
      if (this.charge === 1) this.fireEnergy();
    } else if (this.charge >= this.current.minCharge) {
      this.fireEnergy();
    } else {
      this.charge = 0;
    }
  }

  beginShot(cost, power, carry = 0) {
    const weapon = this.current;
    this.magazines[this.index] -= cost;
    this.cooldown = weapon.fireDelay - carry;
    this.shotAge = 0;
    this.shotPower = power;
    this.shotHit = 0;
    this.hitTimer = 0;
    this.game.player.addRecoil(weapon.recoil * power * (1 - .35 * this.focus));
    this.game.audio.tone(weapon.id === "arc" ? "pistol" : weapon.id);
    const energy = weapon.id === "energy";
    this.game.emitSound(this.game.player.position, energy
      ? { radius:24, intensity:1.4, lifetime:1.1, kind:"energy-discharge" }
      : { radius:18, intensity:1, lifetime:.9, kind:"gunshot" });
    this.game.stats.shotsFired += weapon.pellets;
    if (!this.magazines[this.index] && this.reserve[weapon.ammo] > 0) {
      this.autoReloadDelay = weapon.shellTime ? .62 : .18;
    }
  }

  fireStandard(carry) {
    const weapon = this.current;
    this.beginShot(1, 1, carry);
    const origin = this.game.camera.position.clone();
    const spread = this.spread;
    const phase = this.game.random.range(0, Math.PI * 2);
    // Distribute pellets over a disk in camera space with a central pellet.
    // Rotate the pattern per shot without changing it as the player turns.
    for (let i = 0; i < weapon.pellets; i++) {
      const angle = phase + i * 2.399963;
      const radius = spread * Math.sqrt(weapon.pellets === 1 ? this.game.random.next() : i / (weapon.pellets - 1));
      const direction = origin.clone().set(Math.cos(angle) * radius, Math.sin(angle) * radius, -1)
        .normalize().applyQuaternion(this.game.camera.quaternion);
      this.traceShot(origin, direction, weapon.damage);
    }
    if (weapon.automatic) this.burst = Math.min(1, this.burst + .32);
  }

  fireEnergy() {
    const ratio = this.charge;
    const cost = Math.min(this.magazines[this.index], Math.ceil(7 + ratio * 13));
    this.beginShot(cost, .65 + ratio * .75);
    this.charge = 0;
    this.heat = Math.min(100, this.heat + rifle.heatPerShot + ratio * rifle.heatPerCharge);
    this.overheated = this.heat >= 100;
    const origin = this.game.camera.position.clone();
    const direction = origin.clone().set(0, 0, -1).applyQuaternion(this.game.camera.quaternion);
    this.traceShot(origin, direction, rifle.damage + ratio * 72, 7 + ratio * 10);
    if (this.overheated) this.game.hud.notify("ENERGY RIFLE OVERHEATED");
  }

  traceShot(origin, direction, damage, particlePower = 3) {
    if (this.game.kit?.has("power")) damage *= 1.15;
    const wall = this.game.level.raycast(origin, direction, 80);
    const wallDistance = wall?.distance ?? 80;
    const enemyHit = this.game.enemies.raycast(origin, direction, wallDistance);
    const scenery = this.game.level.scenery;
    if (scenery?.water?.visible && direction.y < 0) {
      const distance = (scenery.water.position.y - origin.y) / direction.y;
      if (distance > 0 && distance < (enemyHit?.distance ?? wallDistance)) {
        scenery.splash(origin.clone().addScaledVector(direction, distance), true);
      }
    }
    if (enemyHit) {
      const appliedDamage = damage * (enemyHit.weakPoint ? enemyHit.enemy.config.weakPointMultiplier || 2 : 1);
      const applied = this.game.damage.enemy(enemyHit.enemy, appliedDamage, {
        eventId:this.game.damage.createId("shot"), source:origin, direction,
        point:enemyHit.point, weakPoint:enemyHit.weakPoint, intensity:particlePower / 3
      });
      if (applied) {
        this.game.stats.shotsHit++;
        this.game.stats.damageDealt += appliedDamage;
        // Combine all pellets into one confirmation, retaining the strongest hit.
        if (this.shotHit === 0) this.game.audio.tone("confirm");
        this.shotHit = Math.max(this.shotHit, !enemyHit.enemy.alive ? 3 : enemyHit.weakPoint ? 2 : 1);
        this.hitTimer = .15;
      }
    } else if (wall) {
      const { barrel, lampIndex, crateIndex } = wall.object.userData;
      if (wall.object.userData.grille) {
        this.game.level.destruction.hit(wall.point, damage);
        this.game.impacts.emit("metal",wall.point,particlePower / 3);
        return;
      }
      if (lampIndex !== undefined) {
        this.game.level.setLampBroken(this.game.lowCostLights[lampIndex], true);
        this.game.impacts.emit("metal", wall.point, 1.6);
        this.game.particles.burst(wall.point, 0xc3eeff, 12, 3.2, .04);
        return;
      }
      if (crateIndex !== undefined) {
        const crate = this.game.level.crates[crateIndex];
        this.game.damage.crate(crate, damage, { source:origin, point:wall.point, intensity:particlePower / 3 });
        if (crate.active) this.game.impacts.decals.impact(wall, this.current.id === "energy");
        return;
      }
      if (!barrel) this.game.impacts.decals.impact(wall, this.current.id === "energy");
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
    const count = Math.min(weapon.magazine - this.magazines[this.index], this.reserve[weapon.ammo]);
    if (this.reloadTimer || this.switchTimer || count <= 0) return;
    this.charge = this.triggerBuffer = this.autoReloadDelay = 0;
    this.reloadCount = count;
    const scale = this.game.kit?.has("loader") ? .8 : 1;
    this.reloadShellTime = (weapon.shellTime || 0) * scale;
    this.reloadDuration = weapon.reload * scale - (weapon.magazine - count) * this.reloadShellTime;
    this.reloadTimer = this.reloadDuration;
    this.game.audio.tone("reload");
  }

  get reloadProgress() {
    return this.reloadTimer ? 1 - this.reloadTimer / this.reloadDuration : 0;
  }

  advanceReload(dt) {
    this.reloadTimer = Math.max(0, this.reloadTimer - dt);
    const { ammo, shellTime } = this.current;
    // A shell becomes usable as soon as the support hand seats it.
    while (this.reloadCount && this.reloadTimer <= (this.reloadCount - 1) * this.reloadShellTime) {
      const amount = shellTime ? 1 : this.reloadCount;
      this.magazines[this.index] += amount;
      this.reserve[ammo] -= amount;
      this.reloadCount -= amount;
      this.game.audio.tone(shellTime ? "shell" : "seat");
    }
  }

  unlock(index, ammo) {
    const wasOwned = this.owned[index];
    this.owned[index] = true;
    this.addAmmo(WEAPONS[index].ammo, ammo);
    if (!wasOwned) this.switchTo(index);
    return true;
  }

  addAmmo(type, amount) {
    if (this.game.kit?.has("salvage")) amount = Math.round(amount * 1.35);
    const weapon = WEAPONS.find(value => value.ammo === type);
    const max = weapon?.reserveMax ?? 200;
    if ((this.reserve[type] || 0) >= max) return false;
    this.reserve[type] = Math.min(max, (this.reserve[type] || 0) + amount);
    return true;
  }

  switchTo(index) {
    if (!this.owned[index] || index === this.index) return;
    this.previousIndex = this.displayIndex;
    this.index = index;
    this.switchTimer = switchTime;
    this.reloadTimer = this.autoReloadDelay = this.triggerBuffer = 0;
    this.charge = this.burst = this.shotPower = 0;
    this.shotAge = Infinity;
    this.emptyLatch = false;
    this.game.audio.tone("reload");
  }

  get displayIndex() {
    return this.switchTimer > switchTime / 2 ? this.previousIndex : this.index;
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

  draw(time) {
    const { player, settings } = this.game;
    const { phase, movement, run } = player.gait;
    const shellTime = this.current.shellTime;
    drawViewWeapon(this.ctx, WEAPONS[this.displayIndex], {
      lighting:weaponLight(this.game,this.flash,this.current.color),
      time, stride:phase, focus:this.focus,
      movement:settings.bob ? movement : 0, run:settings.bob ? run*(1-this.brace) : 0,
      breath:settings.bob ? Math.sin(time*1.95) * (1-movement) : 0,
      swayX:this.swayX, swayY:this.swayY,
      switching:this.switchTimer / switchTime, reload:this.reloadProgress,
      insert:this.reloadTimer && shellTime ? saturate(this.reloadCount - this.reloadTimer / this.reloadShellTime) : 0,
      shotAge:this.shotAge, power:this.shotPower, flash:this.flash,
      ammo:this.magazines[this.displayIndex],
      charge:this.charge, heat:this.heat, overheated:this.overheated
    });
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
    this.resetHandling();
  }

  get current() { return WEAPONS[this.index]; }
}
