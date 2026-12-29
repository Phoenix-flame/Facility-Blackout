export const lampBudget = 5;
import * as THREE from "three";
import { TILE, WALL_HEIGHT } from "../data/worldConfig.js";

// Bake the distance to neighbouring walls once per floor. The texture uses the
// plane's unscaled UVs, independently of the repeating metal panels.
export function floorOcclusion(level, bounds) {
  const scale = 12;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = (bounds.max[0] - bounds.min[0] + 1) * scale;
  canvas.height = (bounds.max[1] - bounds.min[1] + 1) * scale;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.shadowBlur = 7;
  ctx.shadowColor = "#000";
  ctx.fillStyle = "#222";
  for (const [x, z] of level.data.walls) {
    ctx.fillRect((x - bounds.min[0]) * scale, (z - bounds.min[1]) * scale, scale, scale);
  }
  return new THREE.CanvasTexture(canvas);
}

// The floor's aoMap covers the whole zone. Also apply the repeating detail
// from the roughness sample that MeshStandardMaterial has already fetched.
export function applyTileOcclusion(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <aomap_fragment>",
    `#include <aomap_fragment>
    #if defined(USE_AOMAP) && defined(USE_ROUGHNESSMAP)
      reflectedLight.indirectDiffuse *= mix(1.0, texelRoughness.r, aoMapIntensity);
    #endif`
  );
}

function directionalLight(level, rooftop) {
  const light = rooftop
    ? new THREE.DirectionalLight(0xffba8b, 1.65)
    : new THREE.DirectionalLight(0xdce9ff, .5);
  const direction = rooftop ? new THREE.Vector3(-12, 16, -54) : new THREE.Vector3(-.65, 1, -.48);
  const { width, height } = level.data.size;
  // Include raised doors. Fit once in light space so moving the player never
  // shifts the shadow texel grid or clips shadows near a chapter boundary.
  const bounds = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(width * TILE, WALL_HEIGHT * 2 + 1, height * TILE));
  const center = bounds.getCenter(light.target.position);
  light.position.copy(center).add(direction.setLength(bounds.getSize(new THREE.Vector3()).length()));
  light.castShadow = level.game.settings.shadows;
  const { shadow } = light;
  const camera = shadow.camera;
  camera.position.copy(light.position);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  bounds.applyMatrix4(camera.matrixWorldInverse).expandByScalar(1);
  Object.assign(camera, {
    left:bounds.min.x, right:bounds.max.x, bottom:bounds.min.y, top:bounds.max.y,
    near:-bounds.max.z, far:-bounds.min.z
  });
  camera.updateProjectionMatrix();
  shadow.mapSize.set(1024, 1024);
  // PCF uses this radius in shadow texels, independently of the flashlight.
  shadow.radius = 2;
  shadow.normalBias = rooftop ? .06 : .04;
  shadow.bias = -.00035;
  return light;
}

export class Lighting {
  constructor(level) {
    this.level = level;
    this.time = 0;
    this.lamps = [];
    this.matrix = new THREE.Matrix4();
    this.shadowCamera = new THREE.Matrix4();
    this.lastShadow = -Infinity;
    const rooftop = level.data.id === "storm";
    this.directional = directionalLight(level, rooftop);
    const ambient = new THREE.HemisphereLight(0xb6c4ca, 0x857669, rooftop ? 1.35 : 1.05);
    // Keep the light in the scene between shots to avoid shader recompilation.
    this.muzzle = new THREE.PointLight(0xffffff, 0, 5);
    level.group.add(ambient, this.directional, this.directional.target, this.muzzle);

    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.contactCenter = new THREE.Vector3();
    this.contacts = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({
      map:level.glowMap, color:0x000008, opacity:.84, transparent:true, depthWrite:false
    }), 96);
    this.contacts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.contacts.count = 0;
    this.contacts.frustumCulled = false;
    level.group.add(this.contacts);

    if (!rooftop) {
      const motes = new Float32Array(360 * 3);
      for (let i = 0; i < motes.length; i += 3) {
        motes[i] = Math.random() * 22 - 11;
        motes[i + 1] = Math.random() * 3;
        motes[i + 2] = Math.random() * 22 - 11;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(motes, 3));
      this.dust = new THREE.Points(geometry, new THREE.PointsMaterial({
        size:.025, color:0xffe6bf, transparent:true, opacity:.34, depthWrite:false, blending:THREE.AdditiveBlending
      }));
      this.dust.frustumCulled = false;
      level.group.add(this.dust);
    }
  }

  budgetLights() {
    const { game, visibility } = this.level;
    const { camera, lowCostLights } = game;
    // Keep the number of shader lights stable within a zone. The range
    // sphere includes lamps outside the frame that still light the floor.
    const lamps = this.lamps;
    lamps.length = 0;
    for (const lamp of lowCostLights) {
      if (!lamp.visible) continue;
      const inRange = visibility.pointVisible(lamp.position,lamp.distance);
      const distance = lamp.position.distanceToSquared(camera.position);
      lamp.userData.priority = distance * (lamp.layers.test(camera.layers) ? .85 : 1)
        + (inRange ? 0 : 10000) + (lamp.userData.broken ? 20000 : 0);
      lamps.push(lamp);
    }
    lamps.sort((a,b)=>a.userData.priority-b.userData.priority);
    for (let i=0;i<lamps.length;i++) lamps[i].layers.set(i<lampBudget ? 0 : 1);
  }

  prepareShadows() {
    const { game, visibility } = this.level;
    const { flashlight, camera } = game;
    if (!game.settings.shadows) return;
    // Keep the spotlight locked to the camera. Animated casters refresh at
    // 30 Hz, with immediate updates for changes to the set of visible objects.
    const refresh = visibility.revision !== this.shadowRevision || this.time-this.lastShadow >= 1/30-1e-6;
    const sun = this.directional.shadow, beam = flashlight.shadow;
    sun.autoUpdate = beam.autoUpdate = false;
    if (refresh || !sun.map) {
      sun.needsUpdate = true;
      this.lastShadow = this.time;
      this.shadowRevision = visibility.revision;
    }
    if (flashlight.visible && (refresh || !this.beamVisible || !beam.map ||
        !this.shadowCamera.equals(camera.matrixWorld))) {
      beam.needsUpdate = true;
      this.shadowCamera.copy(camera.matrixWorld);
    }
    this.beamVisible = flashlight.visible;
  }

  contact(position, diameter) {
    if (this.contacts.count >= this.contacts.instanceMatrix.count) return;
    const y = Math.max(this.level.floorHeight(position.x, position.z), this.level.scenery?.water?.position.y || 0);
    this.contactCenter.set(position.x,y+.022,position.z);
    if (!this.level.visibility.pointVisible(this.contactCenter,diameter*.66)) return;
    this.matrix.makeScale(diameter, 1, diameter * .85);
    this.matrix.setPosition(this.contactCenter);
    this.contacts.setMatrixAt(this.contacts.count++, this.matrix);
  }

  prepareContacts() {
    const level = this.level;
    this.contacts.count = 0;
    for (const enemy of level.game.enemies.items) {
      if (enemy.alive && level.zoneManager.isPositionVisible(enemy.position)) this.contact(enemy.position, enemy.radius * 4.5);
    }
    for (const pickup of level.pickups) {
      if (pickup.active && level.zoneManager.isZoneVisible(pickup.mesh.userData.zoneId)) this.contact(pickup.mesh.position, 1.35);
    }
    for (const crate of level.crates) {
      if (crate.active && level.zoneManager.isZoneVisible(crate.mesh.userData.zoneId)) this.contact(crate.mesh.position, 3.9);
    }
    for (const barrel of level.barrels) if (barrel.active) this.contact(barrel.mesh.position, 2.15);
    for (const station of level.scenery?.stations || []) this.contact(station.group.position, 3);
    this.contacts.instanceMatrix.needsUpdate = true;
  }

  update(dt, player) {
    this.time += dt;
    const level = this.level;
    const point = player.position;
    const { camera, weapons } = level.game;
    this.muzzle.intensity = weapons.flash * weapons.current.recoil * 7;
    if (this.muzzle.intensity) {
      this.muzzle.color.set(weapons.current.color);
      this.muzzle.position.set(.1, -.14, -.35).applyQuaternion(camera.quaternion).add(camera.position);
    }
    if (this.dust) {
      // Wrap only distant motes so the nearby ones drift independently of the camera.
      const dust = this.dust.geometry.attributes.position;
      for (let i = 0; i < dust.count; i++) {
        const x = dust.getX(i) + dt * .12;
        const z = dust.getZ(i);
        dust.setX(i, x + 22 * Math.round((point.x - x) / 22));
        dust.setZ(i, z + 22 * Math.round((point.z - z) / 22));
      }
      dust.needsUpdate = true;
      this.dust.position.y = .1 + Math.sin(this.time * .7) * .1;
    }
  }
}
