import * as THREE from "three";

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
  for (const [x, z] of level.data.crates) {
    ctx.fillRect((x - bounds.min[0]) * scale + 3, (z - bounds.min[1]) * scale + 3, 6, 6);
  }
  return new THREE.CanvasTexture(canvas);
}

function shaftTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < canvas.height; y++) {
    const t = y / canvas.height;
    const width = 8 + t * 24;
    const row = ctx.createLinearGradient(32-width, 0, 32+width, 0);
    row.addColorStop(0, "#ffffff00");
    row.addColorStop(.21, "#ffffffaa");
    row.addColorStop(.5, "#ffffffff");
    row.addColorStop(.79, "#ffffffaa");
    row.addColorStop(1, "#ffffff00");
    ctx.globalAlpha = (1-t) ** 1.65;
    ctx.fillStyle = row;
    ctx.fillRect(0, y, 64, 1);
  }
  return new THREE.CanvasTexture(canvas);
}

export class Lighting {
  constructor(level) {
    this.level = level;
    this.time = 0;
    this.matrix = new THREE.Matrix4();
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.contacts = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({
      map:level.glowMap, color:0x000008, opacity:.84, transparent:true, depthWrite:false
    }), 96);
    this.contacts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.contacts.count = 0;
    this.contacts.frustumCulled = false;
    level.group.add(this.contacts);

    this.shafts = [];
    if (level.data.id !== "storm") {
      const map = shaftTexture();
      const plane = new THREE.PlaneGeometry(6.5, 2.98);
      for (const light of level.game.lowCostLights) {
        const shaft = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
          map, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
        }));
        shaft.position.copy(light.position);
        shaft.position.y = light.userData.bulb.position.y - 1.49;
        light.parent.add(shaft);
        this.shafts.push({ light, shaft });
      }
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

  contact(position, diameter) {
    if (this.contacts.count >= this.contacts.instanceMatrix.count) return;
    const y = Math.max(this.level.floorHeight(position.x, position.z), this.level.scenery?.water?.position.y || 0);
    this.matrix.makeScale(diameter, 1, diameter * .85);
    this.matrix.setPosition(position.x, y + .022, position.z);
    this.contacts.setMatrixAt(this.contacts.count++, this.matrix);
  }

  update(dt, player) {
    this.time += dt;
    const level = this.level;
    const point = player.position;
    this.contacts.count = 0;
    for (const enemy of level.game.enemies.items) {
      if (enemy.alive && level.zoneManager.isPositionVisible(enemy.position)) this.contact(enemy.position, enemy.radius * 4.5);
    }
    for (const pickup of level.pickups) {
      if (pickup.active && level.zoneManager.isZoneVisible(pickup.mesh.userData.zoneId)) this.contact(pickup.mesh.position, 1.35);
    }
    for (const barrel of level.barrels) if (barrel.active) this.contact(barrel.mesh.position, 2.15);
    for (const station of level.scenery?.stations || []) this.contact(station.group.position, 3);
    this.contacts.instanceMatrix.needsUpdate = true;

    for (const { light, shaft } of this.shafts) {
      const dx = point.x - shaft.position.x, dz = point.z - shaft.position.z;
      const distance = Math.hypot(dx, dz);
      shaft.visible = light.visible && distance > .5 && distance < 35;
      if (!shaft.visible) continue;
      shaft.rotation.y = Math.atan2(dx, dz);
      shaft.material.color.copy(light.color);
      shaft.material.opacity = Math.min(1, (distance - .5) / 3) * (.095 + .012 * light.intensity);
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
