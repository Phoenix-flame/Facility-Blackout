import * as THREE from "three";
import { TILE, WALL_HEIGHT } from "../data/worldConfig.js";

export class Door {
  constructor(data, level, material) {
    this.data = data;
    this.level = level;
    this.id = data.id;
    this.key = data.key || null;
    this.requiresPower = !!data.requiresPower;
    this.oneWay = !!data.oneWay;
    this.unlockFrom = data.unlockFrom || null;
    this.vent = !!data.vent;
    this.unlocked = !this.oneWay;
    this.cell = data.cell;
    this.state = this.key || this.requiresPower || this.oneWay ? "locked" : "closed";
    this.openAmount = 0;
    this.timer = 0;
    this.height = this.vent ? 1.15 : WALL_HEIGHT;
    const [x, z] = this.cell;
    const geometry = new THREE.BoxGeometry(data.axis === "x" ? .42 : TILE * .88, this.height, data.axis === "z" ? .42 : TILE * .88);
    this.mesh = new THREE.Mesh(geometry, material.clone());
    this.mesh.material.emissive = new THREE.Color(this.key ? 0x54100c : this.requiresPower ? 0x4c3600 : this.oneWay ? 0x143b44 : 0x10251b);
    this.mesh.position.set(x * TILE + TILE / 2, this.vent ? .72 : WALL_HEIGHT / 2, z * TILE + TILE / 2);
    this.closedY = this.mesh.position.y;
    this.mesh.userData.door = this;
    level.addToZone(this.mesh, this.cell);
  }

  interact(player) {
    if (this.state === "locked") {
      if (this.oneWay) {
        const playerZone = this.level.zoneManager.zoneIdAtPosition(player.position);
        if (playerZone === this.unlockFrom) {
          this.unlocked = true;
          this.state = "opening";
          this.level.game.audio.tone("door", this.mesh.position);
          this.level.game.hud.notify(`${this.vent ? "VENT" : "SHORTCUT"} UNLOCKED — RETURN ROUTE OPEN`);
        } else {
          this.level.game.audio.tone("locked", this.mesh.position);
          this.level.game.hud.notify(this.vent ? "VENT SEALED FROM OTHER SIDE" : "SHORTCUT LOCKED FROM OTHER SIDE");
        }
      } else if (this.key && player.keys.has(this.key)) {
        this.state = "opening";
        this.level.game.audio.tone("door", this.mesh.position);
        this.level.game.hud.notify("RED ACCESS ACCEPTED");
        this.level.game.setObjective("Restore power at terminal T in Security");
      } else if (this.requiresPower && this.level.extractionUnlocked) {
        this.state = "opening";
        this.level.game.audio.tone("door", this.mesh.position);
      } else {
        this.level.game.audio.tone("locked", this.mesh.position);
        this.level.game.hud.notify(this.key ? "RED ACCESS KEY REQUIRED" : this.level.powerOn ? "SECURITY OVERRIDE INCOMPLETE" : "ELEVATOR POWER OFFLINE");
      }
      return;
    }
    if (this.state === "closed" || this.state === "closing") {
      this.state = "opening";
      this.level.game.audio.tone("door", this.mesh.position);
    } else if (this.state === "open") this.state = "closing";
  }

  interactionLabel(player) {
    if (this.state !== "locked") return `[SPACE] ${this.vent ? "CRAWL THROUGH VENT" : "OPERATE DOOR"}`;
    if (this.oneWay) {
      const allowed = this.level.zoneManager.zoneIdAtPosition(player.position) === this.unlockFrom;
      return allowed ? `[SPACE] UNLOCK ${this.vent ? "VENT" : "SHORTCUT"}` : `[SPACE] ${this.vent ? "VENT" : "SHORTCUT"} SEALED`;
    }
    if (this.key) return player.keys.has(this.key) ? "[E] UNLOCK CONTROL ROOM" : "RED KEY REQUIRED";
    if (this.requiresPower) return this.level.extractionUnlocked ? "[SPACE] OPERATE ELEVATOR" : "[SPACE] SECURITY OVERRIDE REQUIRED";
    return "[SPACE] OPERATE DOOR";
  }

  update(dt) {
    if (this.state === "opening") {
      this.openAmount = Math.min(1, this.openAmount + dt * (this.vent ? 2.2 : 1.65));
      if (this.openAmount >= 1) { this.state = "open"; this.timer = this.vent ? 7 : 4.5; }
    } else if (this.state === "open") {
      this.timer -= dt;
      if (this.timer <= 0 && !this.level.isDoorObstructed(this)) this.state = "closing";
    } else if (this.state === "closing") {
      if (this.level.isDoorObstructed(this)) this.state = "opening";
      else {
        this.openAmount = Math.max(0, this.openAmount - dt * (this.vent ? 1.9 : 1.4));
        if (this.openAmount <= 0) this.state = "closed";
      }
    }
    this.syncPosition();
  }

  syncPosition() { this.mesh.position.y = this.closedY + this.openAmount * (this.height + .18); }

  get passable() { return this.openAmount > .84; }

  get box() {
    const center = this.mesh.position;
    return new THREE.Box3(
      new THREE.Vector3(center.x - (this.data.axis === "x" ? .25 : TILE * .46), 0, center.z - (this.data.axis === "z" ? .25 : TILE * .46)),
      new THREE.Vector3(center.x + (this.data.axis === "x" ? .25 : TILE * .46), this.height, center.z + (this.data.axis === "z" ? .25 : TILE * .46))
    );
  }
}
