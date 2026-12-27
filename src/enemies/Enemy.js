import * as THREE from "three";
import { ENEMY_TYPES } from "../data/enemyConfig.js";
import { TILE } from "../data/worldConfig.js";
import { fresnelRim } from "../effects/FresnelRim.js";
import { subsurfaceScattering } from "../effects/SubsurfaceScattering.js";
import { damp, distance2D } from "../shared/math.js";

function shadeTissue(shader) {
  subsurfaceScattering(shader);
  fresnelRim(shader);
}

export class Enemy {
  constructor(manager, spawn, type, encounterTag = null) {
    this.manager = manager;
    this.game = manager.game;
    this.id = manager.nextEnemyId();
    this.type = type;
    this.encounterTag = encounterTag;
    this.config = { ...ENEMY_TYPES[type] };
    const difficulty = this.game.difficulty;
    this.maxHealth = this.config.health * difficulty.health;
    this.health = this.maxHealth;
    const height = type === "drone" ? 1.35 : type === "sentry" ? 1.05 : .65;
    this.radius = this.config.radius;
    this.position = new THREE.Vector3(spawn[0] * TILE + TILE / 2, height, spawn[1] * TILE + TILE / 2);
    this.velocity = new THREE.Vector3();
    this.state = "idle";
    this.stateTime = 0;
    this.attackCooldown = this.game.random.next();
    this.burstShots = 0;
    this.burstTimer = 0;
    this.path = [];
    this.pathTimer = 0;
    this.lastKnown = null;
    this.alive = true;
    this.alerted = false;
    this.hitFlashTimer = 0;
    this.role = type === "sentry" ? "suppressor" : "assault";
    this.flankTarget = null;
    this.reservedCell = null;
    this.materialType = ["drone", "sentry"].includes(type) ? "armor" : "flesh";
    this.makeMesh();
    this.mesh.position.copy(this.position);
    this.game.level.addToZone(this.mesh, [Math.floor(spawn[0]), Math.floor(spawn[1])]);
  }

  makeMesh() {
    const cfg = this.config;
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: .75,
      emissive: new THREE.Color(cfg.color).multiplyScalar(.08)
    });
    this.joints = [];
    const dark = new THREE.MeshStandardMaterial({ color:0x263346, roughness:.58, metalness:.18 });
    const eye = new THREE.MeshBasicMaterial({ color:this.type === "drone" ? 0x87ffff : 0xff914a });
    const part = (parent, geometry, surface, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, surface);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    if (this.type === "crawler") {
      const body = part(group, new THREE.IcosahedronGeometry(.5, 1), material, 0, -.08, -.1);
      body.scale.set(1, .68, 1.28);
      part(group, new THREE.DodecahedronGeometry(.32, 0), dark, 0, -.04, .42);
      const upper = new THREE.BoxGeometry(.46, .11, .13);
      const shin = new THREE.CylinderGeometry(.075, .027, .68, 5);
      const lens = new THREE.SphereGeometry(.067, 6, 4);
      for (const sign of [-1,1]) {
        part(group, lens, eye, sign * .135, .02, .67);
        for (const z of [-.35,0,.35]) {
          const pivot = new THREE.Group();
          pivot.position.set(sign * .3, -.07, z);
          group.add(pivot);
          part(pivot, upper, material, sign * .18, 0, 0).rotation.z = sign * .2;
          part(pivot, shin, dark, sign * .44, -.25, 0).rotation.z = sign * .31;
          this.joints.push({ pivot, sign, z });
        }
      }
    } else if (this.type === "drone") {
      const body = part(group, new THREE.IcosahedronGeometry(.5, 0), dark, 0, 0, 0);
      body.scale.y = .84;
      part(group, new THREE.BoxGeometry(.43, .105, .13), eye, 0, .04, .39);
      const rim = new THREE.TorusGeometry(.29, .05, 5, 12);
      const blade = new THREE.BoxGeometry(.5, .04, .094);
      for (const sign of [-1,1]) {
        part(group, rim, material, sign * .6, 0, 0).rotation.x = Math.PI / 2;
        const pivot = part(group, blade, eye, sign * .6, 0, 0);
        this.joints.push({ pivot, sign });
      }
    } else if (this.type === "sentry") {
      const armored = new THREE.MeshStandardMaterial({ color:0x39434a, roughness:.48, metalness:.7, emissive:0x081215 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.58, .72, .88, 8), armored);
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.45, .28, .7), armored);
      const gun = new THREE.Mesh(new THREE.BoxGeometry(.28, .28, 1.1), armored);
      const coreMaterial = new THREE.MeshBasicMaterial({ color:0xff493d });
      const core = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), coreMaterial);
      shoulder.position.y = .22;
      gun.position.set(0, .2, -.72);
      core.position.set(0, .08, -.62);
      core.userData.weakPoint = true;
      group.add(body, shoulder, gun, core);
      this.weakPoint = core;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.42, .58, .3, 8), material);
      base.position.y = -.58;
      group.add(base);
    } else {
      const torso = part(group, new THREE.DodecahedronGeometry(.7), material, 0, .4, 0);
      torso.scale.set(.94, 1, .73);
      part(group, new THREE.DodecahedronGeometry(.34), dark, 0, .92, .16);
      part(group, new THREE.BoxGeometry(.36,.09,.08), eye, 0, .97, .44);
      const arm = new THREE.CylinderGeometry(.19, .145, .93, 7);
      const leg = new THREE.BoxGeometry(.33, .63, .42);
      for (const sign of [-1,1]) {
        const pivot = new THREE.Group();
        pivot.position.set(sign * .59, .69, 0);
        group.add(pivot);
        part(pivot, arm, material, 0, -.39, 0);
        part(pivot, new THREE.DodecahedronGeometry(.24), dark, 0, -.83, .06);
        const foot = part(group, leg, dark, sign * .26, -.31, 0);
        this.joints.push({ pivot, sign, foot });
      }
    }
    group.traverse(object => {
      if (!object.material?.isMeshStandardMaterial) return;
      object.material.onBeforeCompile = object.material === material && this.materialType === "flesh"
        ? shadeTissue : fresnelRim;
      object.castShadow = object.receiveShadow = true;
      object.material.userData.restGlow = object.material.emissive.clone();
    });
    this.mesh = group;
    this.stride = this.id * 2.4;
  }

  setState(state) {
    if (this.state === state) return;
    this.state = state;
    this.stateTime = 0;
  }

  alert(position) {
    if (!this.alive) return;
    this.alerted = true;
    this.lastKnown = position.clone();
    if (["idle", "patrol", "search"].includes(this.state)) this.setState("alert");
  }

  hearSound(event) {
    if (!this.alive || this.game.level.hasLineOfSight(this.position, this.game.player.position)) return;
    const distance = distance2D(this.position, event.position);
    const uncertainty = Math.max(.7, distance / Math.max(2, event.intensity * 5));
    const angle = this.game.random.range(0, Math.PI * 2);
    this.lastKnown = event.position.clone().add(new THREE.Vector3(Math.cos(angle) * uncertainty, 0, Math.sin(angle) * uncertainty));
    this.alerted = true;
    this.setState("suspicious");
  }

  update(dt, time) {
    if (!this.alive) return this.updateDeath(dt);
    this.stateTime += dt;
    this.attackCooldown -= dt;
    this.burstTimer -= dt;
    this.pathTimer -= dt;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.hitFlashTimer === 0) this.mesh.traverse(object => {
        if (object.material?.emissive) object.material.emissive.copy(object.material.userData.restGlow);
      });
    }
    const player = this.game.player;
    const distance = distance2D(this.position, player.position);
    const visible = distance < this.config.detect && this.game.level.hasLineOfSight(this.position, player.position);
    if (visible) {
      this.lastKnown = player.position.clone();
      this.alerted = true;
      if (!['hurt', 'attack'].includes(this.state)) this.setState(distance <= this.config.attackRange ? "attack" : "chase");
    } else if (this.alerted && this.state === "chase") {
      if (this.lastKnown && distance2D(this.position, this.lastKnown) > 1) this.setState("search");
      else this.setState("search");
    }
    switch (this.state) {
      case "idle": this.idle(dt, time); break;
      case "alert": if (this.stateTime > this.game.difficulty.reaction * .35) this.setState("chase"); break;
      case "suspicious": if (this.stateTime > this.game.difficulty.reaction * .45) this.setState("investigate"); break;
      case "investigate":
        this.chase(dt, this.lastKnown, distance);
        if (this.lastKnown && distance2D(this.position, this.lastKnown) < .8) this.setState("search");
        break;
      case "chase": this.chase(dt, player.position, distance); break;
      case "search":
        this.chase(dt, this.lastKnown, distance);
        if (this.stateTime > 6) { this.alerted = false; this.setState("idle"); }
        break;
      case "attack": this.attack(distance, visible); break;
      case "hurt": if (this.stateTime > .22) this.setState(this.alerted ? "chase" : "idle"); break;
    }
    this.animate(dt, time);
    this.mesh.position.copy(this.position);
  }

  idle(dt, time) {
    this.mesh.rotation.y += Math.sin(time * .7 + this.position.x) * dt * .2;
    if (this.stateTime > 2.5 && this.game.random.next() < dt * .08) this.setState("patrol");
    if (this.state === "patrol") {
      this.lastKnown = this.position.clone().add(new THREE.Vector3(this.game.random.range(-3, 3), 0, this.game.random.range(-3, 3)));
      this.setState("search");
    }
  }

  chase(dt, target, distance) {
    if (!target) return;
    const tacticalTarget = this.manager.tacticalTarget(this, target);
    if (this.pathTimer <= 0 || !this.path.length) {
      this.path = this.manager.findPath(this.position, tacticalTarget, this);
      this.pathTimer = this.game.random.range(.65, 1);
    }
    let waypoint = this.path[0] || tacticalTarget;
    if (distance2D(this.position, waypoint) < .45) {
      this.path.shift();
      waypoint = this.path[0] || tacticalTarget;
    }
    this.manager.reserveWaypoint(this, waypoint);
    const direction = new THREE.Vector3(waypoint.x - this.position.x, 0, waypoint.z - this.position.z);
    if (direction.lengthSq() > .02) {
      direction.normalize();
      if (["drone", "sentry"].includes(this.type)) {
        direction.add(new THREE.Vector3(Math.sin(this.stateTime * 2.1) * .28, 0, Math.cos(this.stateTime * 2.1) * .28)).normalize();
      }
      direction.add(this.manager.separation(this).multiplyScalar(.7)).normalize();
      const speed = this.config.speed * (this.state === "search" ? .72 : 1);
      const desired = direction.multiplyScalar(speed);
      this.velocity.x = damp(this.velocity.x, desired.x, 7, dt);
      this.velocity.z = damp(this.velocity.z, desired.z, 7, dt);
      const next = this.game.level.collision.moveCircle(this.position, this.velocity.clone().multiplyScalar(dt), this.radius);
      this.position.x = next.x;
      this.position.z = next.z;
      this.mesh.rotation.y = Math.atan2(this.velocity.x, this.velocity.z);
    }
    if (distance <= this.config.attackRange && this.game.level.hasLineOfSight(this.position, this.game.player.position)) this.setState("attack");
  }

  attack(distance, visible) {
    const player = this.game.player;
    if (!visible || distance > this.config.attackRange * 1.3) { this.setState("chase"); return; }
    this.mesh.rotation.y = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
    if (this.type === "sentry") return this.suppress(player);
    if (this.attackCooldown > 0) return;
    this.attackCooldown = this.config.cooldown / this.game.difficulty.rate;
    if (this.config.ranged) this.fireProjectile(player, .08, 8.5);
    else this.game.damage.player(this.config.damage * this.game.difficulty.damage,{eventId:this.game.damage.createId(`melee-${this.id}`),source:this.position,point:player.position,intensity:1.2});
    this.game.audio.tone("enemy", this.position);
  }

  suppress(player) {
    if (this.attackCooldown <= 0 && this.burstShots <= 0) {
      this.burstShots = 6;
      this.burstTimer = 0;
      this.attackCooldown = this.config.cooldown / this.game.difficulty.rate;
    }
    if (this.burstShots > 0 && this.burstTimer <= 0) {
      this.fireProjectile(player, .13, 10.5);
      this.burstShots--;
      this.burstTimer = .13;
      this.game.audio.tone("sentry", this.position);
    }
  }

  fireProjectile(player, spread, speed) {
    const origin = this.position.clone();
    origin.y += this.type === "sentry" ? .12 : 0;
    const target = player.position.clone().addScaledVector(player.velocity, .08 * this.game.difficulty.accuracy);
    const direction = target.sub(origin).normalize();
    direction.x += this.game.random.range(-.5, .5) * spread / this.game.difficulty.accuracy;
    direction.z += this.game.random.range(-.5, .5) * spread / this.game.difficulty.accuracy;
    this.game.projectiles.spawn(origin, direction.normalize().multiplyScalar(speed), this.config.damage * this.game.difficulty.damage, "enemy", this.game.damage.createId(`projectile-${this.id}`));
  }

  takeDamage(amount, source, direction = null, hit = {}) {
    return this.game.damage.enemy(this,amount,{...hit,eventId:hit.eventId||this.game.damage.createId("enemy"),source,direction,point:hit.point||this.position});
  }

  receiveDamage(amount, source, direction = null, hit = {}) {
    if (!this.alive) return;
    this.health -= amount;
    this.alert(source);
    this.setState("hurt");
    if (direction) this.position.addScaledVector(direction, .12);
    this.mesh.traverse(object => { if (object.material?.emissive) object.material.emissive.set(0xffffff); });
    this.hitFlashTimer = .09;
    if (this.health <= 0) this.die(hit);
  }

  die(hit = {}) {
    if (!this.alive) return;
    this.alive = false;
    this.setState("dead");
    this.game.stats.enemiesDefeated++;
    this.game.stats.score += this.config.score;
    if (this.type === "sentry" && hit.weakPoint) this.game.completeOptionalObjective("sentryWeakPoint");
    this.game.audio.tone("enemy", this.position);
    this.game.particles.burst(this.position, ["drone", "sentry"].includes(this.type) ? 0x66eaff : 0xb83228, 14, 4);
    this.manager.onEnemyKilled(this);
  }

  updateDeath(dt) {
    this.stateTime += dt;
    if (this.stateTime >= 2.4) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.rotation.z = Math.min(Math.PI / 2, this.stateTime * 2.5);
    this.mesh.position.y = Math.max(.12, this.position.y - this.stateTime * .55);
    this.mesh.scale.setScalar(Math.max(0, 1 - this.stateTime / 2.4));
  }

  animate(dt, time) {
    const moving = ["chase", "search", "investigate"].includes(this.state);
    const pace = moving ? Math.min(1, this.velocity.length() / this.config.speed) : 0;
    const breath = Math.sin(time * 2 + this.id);
    this.stride += dt * pace * (this.type === "crawler" ? 16 : 7);
    this.mesh.scale.y = 1 + breath * .025 + Math.sin(this.stride * 2) * pace * .035;
    this.mesh.rotation.x = this.state === "hurt" ? -.15 * Math.max(0, 1 - this.stateTime / .22) : 0;
    if (this.type === "crawler") {
      for (const { pivot, sign, z } of this.joints) {
        const phase = this.stride + (z === 0 ? Math.PI : 0);
        pivot.rotation.y = -sign * z * .86 + Math.sin(phase) * pace * .48;
        pivot.rotation.z = sign * .03 + Math.cos(phase) * pace * .24;
      }
    } else if (this.type === "drone") {
      this.position.y = 1.35 + Math.sin(time * 3 + this.position.x) * .18;
      this.mesh.rotation.z = .13 * Math.sin(time * 2 + this.id);
      for (const { pivot, sign } of this.joints) pivot.rotation.y += dt * 19 * sign;
    } else if (this.type === "heavy") {
      for (const { pivot, sign, foot } of this.joints) {
        const swing = sign * Math.sin(this.stride) * pace;
        pivot.rotation.x = -.17 + swing * .52 + breath * .07;
        foot.rotation.x = -.36 * swing;
        foot.position.z = swing * .18;
        foot.position.y = -.31 + Math.max(0, sign * Math.cos(this.stride)) * pace * .15;
      }
    }
    if (this.weakPoint) this.weakPoint.material.color.setHex(this.burstShots > 0 ? 0xfff26a : 0xff493d);
  }

  serialize() {
    return {
      id:this.id, type: this.type, encounterTag: this.encounterTag,
      position: this.position.toArray(), health: this.health,
      state: this.state, stateTime:this.stateTime, alerted: this.alerted,
      lastKnown: this.lastKnown?.toArray() || null,
      attackCooldown:this.attackCooldown, burstShots:this.burstShots, burstTimer:this.burstTimer,
      pathTimer:this.pathTimer, role:this.role,
      flankTarget:this.flankTarget?.toArray() || null
    };
  }
}
