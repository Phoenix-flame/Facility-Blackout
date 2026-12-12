import * as THREE from "three";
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

function marker(text, color) {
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
    if (this.level.data.id === "flood") {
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
    const { width, height } = this.level.data.size;
    const ripples = surface(128, 128, c => {
      c.fillStyle = "#165782";
      c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 75; i++) {
        c.fillStyle = i % 4 ? "#307294" : "#71cbd9";
        c.fillRect(i * 83 % 128, (i * 43 + i * i) % 128, 3 + i % 16, 1);
      }
    });
    ripples.repeat.set(width, height);
    this.water = place(this.root, new THREE.PlaneGeometry(width * TILE, height * TILE),
      new THREE.MeshBasicMaterial({ map:ripples, transparent:true, opacity:.56, depthWrite:false }),
      width * TILE / 2, .38, height * TILE / 2);
    this.water.rotation.x = -Math.PI / 2;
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
    const chimes = this.stations.map(station => new THREE.MeshBasicMaterial({ color:station.color }));
    for (const x of [5, 8, 12, 15]) {
      for (let i = 0; i < 15; i++) {
        const length = .28 + .66 * Math.abs(Math.sin(i * .49));
        const chime = place(this.root, prism, chimes[i % 3], cellCenter(x), WALL_HEIGHT - length / 2, 23 + i * 2);
        chime.scale.y = length;
      }
    }
  }

  rooftop() {
    const scene = this.level.scene;
    const size = this.level.data.size;
    const cx = size.width * TILE / 2, cz = size.height * TILE / 2;
    const sky = surface(16, 256, c => {
      const gradient = c.createLinearGradient(0, 0, 0, 256);
      gradient.addColorStop(0, "#09132b");
      gradient.addColorStop(.38, "#655483");
      gradient.addColorStop(.49, "#ff9363");
      gradient.addColorStop(1, "#372e55");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 16, 256);
    });
    const dome = place(this.root, new THREE.SphereGeometry(110, 32, 24),
      new THREE.MeshBasicMaterial({ map:sky, side:THREE.BackSide, fog:false }), cx, 0, cz);
    dome.renderOrder = -1;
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
      tower.updateMatrix();
      buildings.setMatrixAt(i, tower.matrix);
    }
    this.root.add(buildings);
    const light = new THREE.DirectionalLight(0xffbea4, 1.45);
    light.position.set(-5, 4, -2);
    this.root.add(light);
    const rain = new THREE.BufferGeometry();
    const drops = new Float32Array(1000 * 6);
    for (let i = 0; i < drops.length; i += 6) {
      const x = Math.random() * 36 - 18, y = Math.random() * 10, z = Math.random() * 36 - 18;
      drops.set([x,y,z, x - .13,y + .48,z], i);
    }
    rain.setAttribute("position", new THREE.BufferAttribute(drops, 3));
    this.rain = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({ color:0xb4e9ff, opacity:.35, transparent:true, depthWrite:false }));
    this.root.add(this.rain);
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
      station.spin.visible = !(active && mission.spec.type === "relay");
    }
    this.exitRing.material.color.setHex(mission.ready ? 0x7affb5 : 0xe66348);
    this.level.exitMesh.material.emissive.setHex(mission.ready ? 0x2cb975 : 0x351b21);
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
        station.spin.rotation.y += dt * 1.35;
        station.spin.position.y = 1.4 + Math.sin(this.time * 2.3) * .13;
      }
    }
    if (this.water) {
      this.water.position.y += (this.level.mission.water * .38 - .04 - this.water.position.y) * Math.min(1, dt * 2);
      this.water.material.map.offset.set(this.time * .08, Math.sin(this.time * .65) * .11);
    }
    if (this.rain) {
      this.rain.position.set(player.position.x, 0, player.position.z);
      const points = this.rain.geometry.attributes.position;
      for (let i = 0; i < points.count; i += 2) {
        const y = (points.getY(i) + 10 - dt * 14) % 10;
        points.setY(i, y);
        points.setY(i + 1, y + .48);
      }
      points.needsUpdate = true;
    }
  }
}
