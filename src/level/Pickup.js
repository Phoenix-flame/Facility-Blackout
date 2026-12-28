import { findByType } from "../data/collectibles.js";
import * as THREE from "three";
import { fresnelRim } from "../effects/FresnelRim.js";
import { TILE } from "../data/worldConfig.js";
import { horizontalDistance, isWithinPickupRange, PICKUP_PROXIMITY_RADIUS } from "../shared/spatial.js";
const COLORS={"health-small":0x62e36b,"health-large":0x37ff59,"armor-shard":0x55dbe5,"armor-full":0x2ba8ff,cells:0xa7f5ce,shells:0xffbd55,pulse:0x829cff,energy:0x65fff2,"weapon-scatter":0xff9e3d,"weapon-pulse":0x7b8dff,"weapon-energy":0x65fff2,"red-key":0xff3027};
function pickupModel(type, color) {
  const group = new THREE.Group();
  const panel = new THREE.MeshStandardMaterial({ color:0x344354, roughness:.5, metalness:.18 });
  const lamp = new THREE.MeshBasicMaterial({ color });
  const shell = new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:.15, roughness:.5 });
  panel.onBeforeCompile = shell.onBeforeCompile = fresnelRim;
  function add(shape, material, x, y, z) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = material.isMeshStandardMaterial === true;
    group.add(mesh);
    return mesh;
  }
  if (type.startsWith("tape-")) {
    add(new THREE.BoxGeometry(.83,.56,.18), panel,0,0,0);
    for (const x of [-.19,.19]) add(new THREE.TorusGeometry(.098,.034,5,12),lamp,x,.03,.095);
    add(new THREE.BoxGeometry(.62,.06,.2),shell,0,-.17,0);
    add(new THREE.BoxGeometry(.65,.12,.02),lamp,0,.03,-.095);
  } else if (type.startsWith("module-")) {
    add(new THREE.BoxGeometry(.53,.53,.2),panel,0,0,0);
    add(new THREE.BoxGeometry(.33,.33,.23),lamp,0,0,0);
    const pin = new THREE.BoxGeometry(.05,.75,.07);
    for (const x of [-.18,0,.18]) {
      add(pin,shell,x,0,0);
      add(pin,shell,0,x,0).rotation.z = Math.PI/2;
    }
  } else if (type.startsWith("health")) {
    add(new THREE.BoxGeometry(.78, .54, .38), panel, 0, 0, 0);
    add(new THREE.BoxGeometry(.82, .09, .4), shell, 0, .23, 0);
    add(new THREE.BoxGeometry(.1, .32, .41), lamp, 0, -.02, 0);
    add(new THREE.BoxGeometry(.32, .1, .41), lamp, 0, -.02, 0);
    add(new THREE.BoxGeometry(.42, .11, .13), panel, 0, .305, 0);
  } else if (type === "red-key") {
    add(new THREE.OctahedronGeometry(.32), shell, 0, 0, 0);
    add(new THREE.TorusGeometry(.44, .025, 5, 6), lamp, 0, 0, 0);
  } else if (type.startsWith("armor")) {
    const badge = add(new THREE.CylinderGeometry(.41, .41, .19, 6), panel, 0, 0, 0);
    badge.rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(.32, .045, 4, 6), lamp, 0, 0, 0).rotation.z = Math.PI / 6;
    add(new THREE.OctahedronGeometry(.24), shell, 0, 0, 0);
  } else {
    const width = type.startsWith("weapon") ? .94 : .56;
    add(new THREE.BoxGeometry(width, .44, .38), panel, 0, 0, 0);
    add(new THREE.BoxGeometry(width + .05, .09, .42), shell, 0, .22, 0);
    const strip = new THREE.BoxGeometry(.07, .19, .4);
    for (const x of [-.13,0,.13]) add(strip, lamp, x, 0, 0);
  }
  return group;
}

export class Pickup {
  constructor(cell, type, level) {
    this.cell = [...cell];
    this.type = type;
    this.level = level;
    this.active = true;
    this.find = findByType.get(type);
    const color = this.find ? (this.find.module ? 0xffcb43 : 0xec8bff) : COLORS[type];
    this.mesh = pickupModel(type, color || 0xffffff);
    const x = (cell[0] + .5) * TILE, z = (cell[1] + .5) * TILE;
    this.baseY = level.floorHeight(x, z) + .73;
    this.mesh.position.set(x, this.baseY, z);
    level.addToZone(this.mesh, cell);
  }

  update(dt, time, player) {
    if (!this.active) return;
    const distance = horizontalDistance(this.mesh.position,player.position);
    const proximity = Math.max(0, 1 - distance / PICKUP_PROXIMITY_RADIUS);
    const phase = time * 2.4 + this.mesh.position.x;
    this.mesh.rotation.y += dt * (.85 + proximity * 2);
    this.mesh.rotation.z = .08 * Math.sin(phase * .5);
    this.mesh.position.y = this.baseY + Math.sin(phase) * .1;
    this.mesh.scale.setScalar(1 + proximity * .18);
    if (isWithinPickupRange(this.mesh.position,player.position)) this.collect(player);
  }

  collect(player) {
    const { game } = player;
    let message;
    if (this.find) {
      if (!game.kit.collect(this.type)) return;
      if (this.find.module) message = "SUIT MODULE • +1 SKILL POINT [J]";
      else {
        game.stats.score += 250;
        game.archive.add(this.type);
        localStorage.setItem("facility-blackout-tapes", JSON.stringify([...game.archive]));
        message = this.find.name.toUpperCase() + " • SHIFT TAPE +250 [J]";
      }
      game.hud.updateKit();
    } else if (this.type.startsWith("health")) {
      const before = player.health;
      if (!player.heal(this.type === "health-small" ? 20 : 50)) return;
      message = "HEALTH +" + Math.round(player.health - before);
    } else if (this.type.startsWith("armor")) {
      const before = player.armor;
      if (!player.addArmor(this.type === "armor-shard" ? 15 : 75)) return;
      message = "ARMOR +" + Math.round(player.armor - before);
    } else if (this.type === "red-key") {
      player.keys.add("red");
      message = "RED ACCESS KEY ACQUIRED";
    } else if (this.type.startsWith("weapon-")) {
      const [index, ammo, name] = {
        "weapon-scatter":[1,12,"SCATTER CANNON"], "weapon-pulse":[2,60,"PULSE CARBINE"],
        "weapon-energy":[3,140,"EXPERIMENTAL ENERGY RIFLE"]
      }[this.type];
      game.weapons.unlock(index, ammo);
      message = name + " ACQUIRED";
    } else {
      const ammo = { shells:8, pulse:45, energy:70, cells:30 };
      if (!game.weapons.addAmmo(this.type, ammo[this.type])) return;
      message = this.type.toUpperCase() + " AMMO";
    }
    this.active = this.mesh.visible = false;
    game.audio.tone("pickup");
    game.hud.notify(message);
    game.onPickup(this.type);
  }

  serialize(){return{cell:[...this.cell],type:this.type,active:this.active}}
}
