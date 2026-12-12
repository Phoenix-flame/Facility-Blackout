import * as THREE from "three";
import { ENEMY_TYPES } from "../data/enemyConfig.js";
import { TILE } from "../data/worldConfig.js";
import { damp, distance2D } from "../shared/math.js";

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
    if (this.type === "crawler") {
      const body = new THREE.Mesh(new THREE.SphereGeometry(.5, 7, 5), material);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.28, 6, 4), material);
      body.scale.set(1.2, .55, 1.4);
      head.position.set(0, .12, -.5);
      group.add(body, head);
      for (const x of [-.42, .42]) for (const z of [-.25, .3]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(.09, .08, .62), material);
        leg.position.set(x, -.12, z);
        leg.rotation.y = x * z > 0 ? .45 : -.45;
        group.add(leg);
      }
    } else if (this.type === "drone") {
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(.52, 0), material);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(.42, .13, .08), new THREE.MeshBasicMaterial({ color:0x80ffff }));
      eye.position.z = -.48;
      group.add(body, eye);
      for (const x of [-.62, .62]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(.45, .08, .22), material);
        fin.position.x = x;
        group.add(fin);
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
      const body = new THREE.Mesh(new THREE.BoxGeometry(.92, 1.25, .64), material);
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(.38, 0), material);
      head.position.set(0, .86, -.06);
      group.add(body, head);
      for (const x of [-.58, .58]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(.28, 1.15, .3), material);
        arm.position.set(x, .08, 0);
        group.add(arm);
      }
    }
    this.mesh = group;
    this.baseColor = new THREE.Color(cfg.color);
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
        if (object.material?.emissive) object.material.emissive.copy(this.baseColor).multiplyScalar(.08);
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
    this.animate(time);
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
    this.mesh.rotation.z = Math.min(Math.PI / 2, this.stateTime * 2.5);
    this.mesh.position.y = Math.max(.12, this.position.y - this.stateTime * .55);
    this.mesh.scale.multiplyScalar(Math.max(.96, 1 - dt * .3));
  }

  animate(time) {
    const moving = ["chase", "search"].includes(this.state);
    const pulse = this.state === "attack" ? Math.sin(this.stateTime * 14) * .12 : 0;
    this.mesh.scale.y = 1 + (moving ? Math.sin(time * 10 + this.position.x) * .08 : Math.sin(time * 2) * .025) + pulse;
    if (this.type === "drone") this.position.y = 1.35 + Math.sin(time * 3 + this.position.x) * .18;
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
