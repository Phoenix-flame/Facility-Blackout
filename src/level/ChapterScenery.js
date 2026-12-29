import { makeLightning, updateStorm } from "../effects/Storm.js";
import * as THREE from "three";
import { makeWater, makeWetRoof } from "../effects/Water.js";
import { cellCenter } from "../shared/math.js";
import { TILE, WALL_HEIGHT } from "../data/worldConfig.js";

function surface(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function marker(text, color) {
  const map = surface(128, 48, c => {
    c.fillStyle = "#071422";
    c.fillRect(0, 0, 128, 48);
    c.strokeStyle = c.fillStyle = new THREE.Color(color).getStyle();
    c.lineWidth = 3;
    c.strokeRect(2, 2, 124, 44);
    c.textAlign = "center";
    c.font = "bold 28px monospace";
    c.fillText(text, 64, 34);
  });
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map }));
  sign.scale.set(1.8, .675, 1);
  sign.position.y = 2.53;
  return sign;
}

function place(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export class ChapterScenery {
  constructor(level) {
    this.level = level;
    this.root = new THREE.Group();
    level.group.add(this.root);
    this.time = 0;
    this.steel = new THREE.MeshStandardMaterial({ color:0x51637b, roughness:.58 });
    this.stations = level.mission.spec.stations.map(item => this.station(item));
    const { type } = level.mission.spec;
    if (type === "drain") this.pumpHall();
    if (type === "chord") this.vault();
    if (type === "relay") this.rooftop();
    const exit = level.exitMesh;
    const sign = marker(type === "relay" ? "PAD" : "LIFT", 0x7affb5);
    sign.position.x = exit.position.x;
    sign.position.z = exit.position.z;
    this.root.add(sign);
    this.exitRing = place(this.root, new THREE.TorusGeometry(1.66, .065, 6, 32),
      new THREE.MeshBasicMaterial(), exit.position.x, .14, exit.position.z);
    this.exitRing.rotation.x = Math.PI / 2;
    this.sync();
  }

  station(item) {
    const group = new THREE.Group();
    group.position.set(cellCenter(item.cell[0]), 0, cellCenter(item.cell[1]));
    this.root.add(group);
    const color = item.color || 0xffb33e;
    const lamp = new THREE.MeshBasicMaterial({ color });
    const spin = new THREE.Group();
    spin.position.y = 1.42;
    group.add(spin, marker(item.id === "K" ? "CORE" : item.id, color));
    place(group, new THREE.CylinderGeometry(.52, .78, .44, 8), this.steel, 0, .22, 0);
    place(group, new THREE.CylinderGeometry(.57, .57, .07, 8), lamp, 0, .46, 0);
    if (this.level.data.id === "signal") {
      if (item.id === "T") {
        this.transmitter = group;
        const radius = this.level.mission.spec.radius;
        const ring = place(group, new THREE.RingGeometry(radius-.18, radius, 64), lamp, 0,.025,0);
        ring.rotation.x = -Math.PI/2;
        for (let i=0;i<3;i++) {
          const hoop = place(spin, new THREE.TorusGeometry(.35+i*.17,.045,5,24), lamp, 0,.32*i-.32,0);
          hoop.rotation.x = Math.PI/2;
        }
      } else {
        place(spin,new THREE.CylinderGeometry(.055,.085,1.76,8),this.steel,0,0,0);
        for (let i=0;i<5;i++) place(spin,new THREE.BoxGeometry(1.48-i*.21,.07,.08),lamp,0,i*.26-.42,0);
      }
    } else if (this.level.data.id === "ward") {
      if (item.id === "O") {
        place(spin, new THREE.CylinderGeometry(.31,.31,1.3,12), this.steel, 0,0,0);
        for (const y of [-.54,.54]) place(spin, new THREE.CylinderGeometry(.33,.33,.13,12), lamp, 0,y,0);
        place(spin, new THREE.BoxGeometry(.37,.2,.17), lamp, 0,.72,0);
      } else {
        const bank = new THREE.Group();
        bank.rotation.y = item.id === "A" ? Math.PI/2 : -Math.PI/2;
        group.add(bank);
        // Six status lights on each bulkhead, one for each bunk behind it.
        place(bank, new THREE.BoxGeometry(3,2.8,.26), this.steel, 0,1.4,-5.84);
        for (let i=0;i<6;i++) place(bank, new THREE.BoxGeometry(.24,.12,.12), lamp, (i-2.5)*.4,2.18,-5.66);
        for (const [w,h] of [[.98,.26],[.26,.98]]) place(spin,new THREE.BoxGeometry(w,h,.26),lamp,0,0,0);
      }
    } else if (this.level.data.id === "flood") {
      place(group, new THREE.CylinderGeometry(.26, .26, 1, 8), this.steel, 0, .94, 0);
      place(spin, new THREE.TorusGeometry(.61, .095, 6, 16), lamp, 0, 0, .3);
      for (let i = 0; i < 3; i++) {
        const spoke = place(spin, new THREE.BoxGeometry(1.2, .08, .08), lamp, 0, 0, .3);
        spoke.rotation.z = Math.PI * i / 3;
      }
    } else {
      place(spin, new THREE.OctahedronGeometry(.42), lamp, 0, 0, 0);
      for (const direction of [-1, 1]) {
        const ring = place(spin, new THREE.TorusGeometry(.65, .035, 5, 24), lamp, 0, 0, 0);
        ring.rotation.x = direction * .73;
      }
    }
    return { item, group, spin, lamp, color };
  }

  pumpHall() {
    const { height } = this.level.data.size;
    this.nextDisturbance = 0;
    this.lastStep = 0;
    this.water = makeWater(this.level);
    this.root.add(this.water);
    const pipe = new THREE.CylinderGeometry(.22, .22, (height - 2) * TILE, 10);
    const band = new THREE.CylinderGeometry(.29, .29, .2, 10);
    const trim = new THREE.MeshBasicMaterial({ color:0x4995a1 });
    for (const x of [3, 9, 11, 17]) {
      place(this.root, pipe, this.steel, cellCenter(x), WALL_HEIGHT - .32, height * TILE / 2).rotation.x = Math.PI / 2;
      for (let z = 2; z < height - 1; z += 3) {
        place(this.root, band, trim, cellCenter(x), WALL_HEIGHT - .32, cellCenter(z)).rotation.x = Math.PI / 2;
      }
    }
  }

  vault() {
    // Suspended glass chimes flank the atrium and repeat the three resonator colours.
    const prism = new THREE.CylinderGeometry(.09, .09, 1, 6);
    this.chimes = [];
    const chimes = this.stations.map(station => new THREE.MeshBasicMaterial({ color:station.color }));
    for (const x of [5, 8, 12, 15]) {
      for (let i = 0; i < 15; i++) {
        const length = .28 + .66 * Math.abs(Math.sin(i * .49));
        const chime = place(this.root, prism, chimes[i % 3], cellCenter(x), WALL_HEIGHT - length / 2, 23 + i * 2);
        chime.scale.y = length;
        this.chimes.push({ chime, mount:chime.position.x, length, offset:i * .56 + x, station:this.stations[i % 3] });
      }
    }
  }

  rooftop() {
    const scene = this.level.scene;
    const size = this.level.data.size;
    const cx = size.width * TILE / 2, cz = size.height * TILE / 2;
    const sky = surface(1024, 256, c => {
      const gradient = c.createLinearGradient(0, 0, 0, 256);
      gradient.addColorStop(0, "#09132b");
      gradient.addColorStop(.38, "#655483");
      gradient.addColorStop(.49, "#ff9363");
      gradient.addColorStop(1, "#372e55");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 1024, 256);
      // A low sun and long banks of cloud above the northern skyline.
      const sun = c.createRadialGradient(803, 107, 0, 803, 107, 58);
      sun.addColorStop(0, "#ffe8b7");
      sun.addColorStop(.14, "#ffda8f");
      sun.addColorStop(.15, "#ff965e9c");
      sun.addColorStop(1, "#fa5e5000");
      c.fillStyle = sun;
      c.fillRect(742, 46, 122, 122);
      for (let i = 0; i < 80; i++) {
        const x = i * 139 % 1024, y = 55 + (i*37) % 66;
        c.fillStyle = y < 91 ? "#322f538a" : "#6c536f60";
        for (let j = 0; j < 5; j++) {
          const width = 8 + (i * 13 + j * 7) % 44;
          c.fillRect(x - width, y + j, width * 2, 1);
          if (x < width) c.fillRect(1024 + x - width, y + j, width, 1);
          if (x + width > 1024) c.fillRect(x - 1024, y + j, width, 1);
        }
      }
    });
    const dome = place(this.root, new THREE.SphereGeometry(110, 32, 24),
      new THREE.MeshBasicMaterial({ map:sky, side:THREE.BackSide, fog:false }), cx, 0, cz);
    dome.renderOrder = -1;
    this.sky = dome;
    this.bolt = makeLightning();
    dome.add(this.bolt);
    this.flash = 0;
    this.nextStrike = 6;
    scene.fog.density = .012;
    const windows = surface(64, 128, c => {
      c.fillStyle = "#101934";
      c.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 160; i++) {
        c.fillStyle = i * 17 % 13 < 4 ? "#efae7b" : "#344064";
        c.fillRect(2 + i % 8 * 8, 2 + Math.floor(i / 8) * 6, 4, 2);
      }
    });
    const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ map:windows, fog:false }), 64);
    const tower = new THREE.Object3D();
    for (let i = 0; i < buildings.count; i++) {
      const angle = i * Math.PI / 32;
      const distance = 55 + i * 13 % 16;
      const height = 10 + i * 23 % 29;
      tower.position.set(cx + Math.sin(angle) * distance, height / 2 - 7, cz + Math.cos(angle) * distance);
      tower.scale.set(3 + i % 5, height, 5);
      buildings.setColorAt(i, new THREE.Color().setScalar(.46 + (i * 17 % 13) / 18));
      tower.updateMatrix();
      buildings.setMatrixAt(i, tower.matrix);
    }
    this.root.add(buildings, makeWetRoof(this.level));
    const rain = new THREE.BufferGeometry();
    const drops = new Float32Array(1000 * 6);
    for (let i = 0; i < drops.length; i += 6) {
      const x = Math.random() * 36 - 18, y = Math.random() * 10, z = Math.random() * 36 - 18;
      drops.set([x,y,z, x - .13,y + .48,z], i);
    }
    rain.setAttribute("position", new THREE.BufferAttribute(drops, 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({ color:0xb4e9ff, opacity:.35, transparent:true, depthWrite:false }));
    this.rain.frustumCulled = false;
    this.root.add(this.rain);
    const splashes = new THREE.InstancedMesh(new THREE.RingGeometry(.8, 1, 10),
      new THREE.MeshBasicMaterial({ color:0x9fcdec, transparent:true, opacity:.28, depthWrite:false }), 60);
    splashes.geometry.rotateX(-Math.PI / 2);
    splashes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    splashes.frustumCulled = false;
    this.splashes = splashes;
    this.ripples = Array.from({ length:splashes.count }, () => ({ age:1, x:0, z:0 }));
    this.nextRipple = 0;
    this.rippleMatrix = new THREE.Matrix4();
    this.root.add(splashes);
    const white = new THREE.MeshBasicMaterial({ color:0xfff1bb });
    const pad = this.level.exitMesh.position;
    for (const x of [-.6,.6]) place(this.root, new THREE.BoxGeometry(.24,.02,1.8), white, pad.x + x,.14,pad.z);
    place(this.root, new THREE.BoxGeometry(1.2,.02,.24), white, pad.x,.14,pad.z);
  }

  strike(station) {
    station.pulse = .4;
  }

  sync() {
    const mission = this.level.mission;
    for (const station of this.stations) {
      const active = mission.completed.includes(station.item.id);
      station.lamp.color.setHex(active ? 0x65ff99 : station.color);
      if (station.item.id === "T" && mission.upload && !active) station.lamp.color.setHex(0xffda56);
      if (mission.spec.type === "rescue" && station.item.id === "O") {
        station.spin.visible = !mission.carrying && !mission.ready;
        continue;
      }
      station.spin.visible = !(active && mission.spec.type === "relay");
    }
    this.exitRing.material.color.setHex(mission.ready ? 0x7affb5 : 0xe66348);
    this.level.exitMesh.material.emissive.setHex(mission.ready ? 0x2cb975 : 0x351b21);
  }

  splash(point, shot) {
    if (!this.water?.visible || this.level.floorHeight(point.x, point.z) >= this.water.position.y) return;
    const rings = this.water.material.uniforms.disturbances.value;
    rings[this.nextDisturbance].set(point.x, point.z, this.time, shot ? 1 : .58);
    this.nextDisturbance = (this.nextDisturbance + 1) % rings.length;
    this.level.game.particles.burst(point.clone().setY(this.water.position.y), 0x9de8ff, shot ? 9 : 3, shot ? 2.8 : 1.4, .035);
  }

  update(dt, player) {
    this.time += dt;
    for (const station of this.stations) {
      if (this.water) {
        station.spin.rotation.y = Math.atan2(player.position.x - station.group.position.x, player.position.z - station.group.position.z);
        if (this.level.mission.completed.includes(station.item.id)) station.spin.rotation.z += dt * 1.5;
      } else {
        if (station.pulse > 0) {
          station.pulse = Math.max(0, station.pulse - dt);
          station.spin.scale.setScalar(1 + station.pulse);
        }
        if (this.level.data.id !== "ward") station.spin.rotation.y += dt * 1.35;
        station.spin.position.y = 1.4 + Math.sin(this.time * 2.3) * .13;
      }
    }
    if (this.water) {
      this.water.position.y += (this.level.mission.water * .38 - .04 - this.water.position.y) * Math.min(1, dt * 2);
      this.water.material.uniforms.elapsed.value = this.time;
      this.water.visible = this.water.position.y > 0;
      if (this.lastStep !== player.lastStep) {
        this.lastStep = player.lastStep;
        this.splash(player.position, false);
      }
    }
    if (this.chimes) {
      for (const { chime, mount, length, offset, station } of this.chimes) {
        const pulse = station.pulse || 0;
        const swing = Math.sin(offset + this.time * 2) * (.08 + pulse * .85);
        chime.rotation.z = swing;
        chime.scale.y = length + pulse;
        chime.position.x = mount + (length + pulse) * .5 * Math.sin(swing);
        chime.position.y = WALL_HEIGHT - (length + pulse) * .5 * Math.cos(swing);
      }
    }
    if (this.rain) {
      this.sky.position.copy(player.position);
      updateStorm(this, dt);
      this.updateRain(dt, player.position);
    }
  }

  updateRain(dt, point) {
    // Wrap at the outer edge so nearby rain stays in world space when strafing.
    const gust = .5 + .5 * Math.sin(this.time * 1.35 + Math.sin(this.time * .61));
    const wind = 2.1 + 5.2 * gust * gust;
    this.rain.material.opacity = .27 + gust * .13;
    const points = this.rain.geometry.attributes.position;
    for (let i = 0; i < points.count; i += 2) {
      let x = points.getX(i) + dt * wind;
      let y = points.getY(i) - dt * 14;
      let z = points.getZ(i);
      x += 36 * Math.round((point.x - x) / 36);
      z += 36 * Math.round((point.z - z) / 36);
      if (y < 0) {
        if (Math.abs(x - point.x) < 7 && Math.abs(z - point.z) < 7) {
          const ripple = this.ripples[this.nextRipple];
          this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
          ripple.x = x + y * wind / 14;
          ripple.z = z;
          ripple.age = 0;
        }
        y += 10;
      }
      points.setXYZ(i, x, y, z);
      points.setXYZ(i + 1, x - wind * .48 / 14, y + .48, z);
    }
    points.needsUpdate = true;
    this.splashes.count = 0;
    for (const ripple of this.ripples) {
      if (ripple.age >= 1) continue;
      const scale = .035 + .16 * ripple.age;
      this.rippleMatrix.makeScale(scale, 1, scale);
      this.rippleMatrix.setPosition(ripple.x, .024, ripple.z);
      this.splashes.setMatrixAt(this.splashes.count++, this.rippleMatrix);
      ripple.age += dt / .26;
    }
    this.splashes.instanceMatrix.needsUpdate = true;
  }
}
