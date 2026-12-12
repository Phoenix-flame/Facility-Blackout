import { worldToCell } from "../shared/math.js";
import { zoneAtCell } from "../data/zoneConfig.js";

export class ZoneManager {
  constructor(level, zones) {
    this.level = level;
    this.game = level.game;
    this.zones = zones;
    this.groups = new Map();
    this.currentId = null;
    this.visibleIds = new Set();
  }

  registerGroup(zoneId, group) { this.groups.set(zoneId, group); }

  zoneAtCell(x, z) { return zoneAtCell(x, z, this.zones); }

  zoneAtPosition(position) { return this.zoneAtCell(worldToCell(position.x), worldToCell(position.z)); }

  zoneIdAtPosition(position) { return this.zoneAtPosition(position)?.id || this.zones[0].id; }

  activateByCell(x, z, announce = true) {
    const zone = this.zoneAtCell(x, z);
    if (zone) this.activate(zone.id, announce);
  }

  activate(zoneId, announce = true) {
    if (this.currentId === zoneId) return;
    const zone = this.zones.find(item => item.id === zoneId) || this.zones[0];
    this.currentId = zone.id;
    this.visibleIds = new Set([zone.id, ...zone.connections]);
    for (const [id, group] of this.groups) group.visible = this.visibleIds.has(id);
    for (const light of this.game.lowCostLights) light.visible = light.userData.zoneId === zone.id;
    this.syncAmbience();
    this.level.scene.fog.color.set(zone.palette.fog);
    if (announce && this.game.state === "playing") this.game.hud.notify(`ENTERING — ${zone.name}`);
  }

  syncAmbience() {
    const zone = this.zones.find(item => item.id === this.currentId);
    if (zone) this.game.audio.setZoneAmbience(zone.ambience, this.level.isSectorPowered(zone.id));
  }

  update(player) {
    const zoneId = this.zoneIdAtPosition(player.position);
    if (zoneId !== this.currentId) this.activate(zoneId, true);
  }

  isZoneActive(zoneId) { return zoneId === this.currentId; }

  isZoneVisible(zoneId) { return this.visibleIds.has(zoneId); }

  isPositionActive(position) { return this.isZoneActive(this.zoneIdAtPosition(position)); }

  isPositionVisible(position) { return this.isZoneVisible(this.zoneIdAtPosition(position)); }

  addObject(object, cell) {
    const zone = this.zoneAtCell(cell[0], cell[1]);
    object.userData.zoneId = zone.id;
    (this.groups.get(zone.id) || this.level.group).add(object);
    return zone.id;
  }

  updateActor(actor) {
    const zoneId = this.zoneIdAtPosition(actor.position);
    if (actor.mesh.userData.zoneId !== zoneId) {
      actor.mesh.userData.zoneId = zoneId;
      this.groups.get(zoneId)?.add(actor.mesh);
    }
    return zoneId;
  }
}
