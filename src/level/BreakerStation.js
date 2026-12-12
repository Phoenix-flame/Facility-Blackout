import * as THREE from "three";
import { cellCenter } from "../shared/math.js";
import { TILE } from "../data/worldConfig.js";

const AMBER = 0xffac41;
const CYAN = 0x70ffe0;

// One small texture per cabinet. Redraw it only when its circuit changes state.
function drawFace(canvas, label, online) {
  const c = canvas.getContext("2d");
  const accent = online ? "#70ffe0" : "#ffac41";
  c.fillStyle = "#182527";
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = accent;
  c.fillRect(0, 0, 128, 34);
  c.fillStyle = "#102128";
  c.font = "bold 28px monospace";
  c.fillText(label, 9, 27);
  c.fillStyle = "#071215";
  c.fillRect(7, 42, 114, 43);
  c.fillStyle = accent;
  c.font = "bold 18px monospace";
  c.fillText(online ? "ONLINE" : "STANDBY", 12, 63);
  for (let x = 12; x < (online ? 114 : 38); x += 8) c.fillRect(x, 70, 5, 6);
  c.fillStyle = "#849387";
  c.font = "bold 12px monospace";
  c.fillText("AUX CIRCUIT", 9, 111);
  for (const x of [3, 121]) for (const y of [37, 120]) c.fillRect(x, y, 3, 3);
}

export class BreakerStation {
  constructor(level, { id, cell, yaw, label, sector }) {
    this.id = id;
    this.cell = cell;
    this.label = label;
    this.group = new THREE.Group();
    this.group.rotation.y = yaw;
    const inset = TILE / 2 - .22;
    this.group.position.set(cellCenter(cell[0]) - Math.sin(yaw) * inset, 1.45, cellCenter(cell[1]) - Math.cos(yaw) * inset);
    this.zoneId = level.addToZone(this.group, cell);
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = 128;
    this.face = new THREE.CanvasTexture(this.canvas);
    this.face.colorSpace = THREE.SRGBColorSpace;
    this.face.magFilter = THREE.NearestFilter;
    const shell = new THREE.MeshStandardMaterial({ color:0x516366, roughness:.64 });
    const casing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.45, .4), shell);
    casing.userData.zoneId = this.zoneId;
    casing.userData.materialType = "metal";
    level.props.push({ mesh:casing, solid:true, type:"breaker" });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.52), new THREE.MeshBasicMaterial({ map:this.face }));
    screen.position.set(0, .34, .21);
    this.lamp = new THREE.MeshBasicMaterial();
    this.lever = new THREE.Group();
    this.lever.position.set(0, -.68, .21);
    for (const x of [-.35, .35]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(.09, .12, .32), shell);
      arm.position.set(x, 0, .15);
      this.lever.add(arm);
    }
    const grip = new THREE.Mesh(new THREE.BoxGeometry(.84, .16, .15), this.lamp);
    grip.position.z = .31;
    this.lever.add(grip);
    this.group.add(casing, screen, this.lever);
    this.addServiceBay(sector, label.slice(-2));
    this.setOnline(false);
  }

  addServiceBay(sector, number) {
    // All cabinets face local +Z, with one service bay extending along their wall.
    const pipe = new THREE.MeshStandardMaterial({ color:0x9d8c6b, metalness:.24, roughness:.64 });
    const bracket = new THREE.MeshStandardMaterial({ color:0x899793, roughness:.86 });
    const pipeGeometry = new THREE.CylinderGeometry(.085, .085, 4.6, 8);
    const collarGeometry = new THREE.CylinderGeometry(.12, .12, .16, 8);
    for (const y of [-.88, -.52]) {
      const tube = new THREE.Mesh(pipeGeometry, pipe);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(3.13, y, .06);
      this.group.add(tube);
      for (const x of [1.1, 3.4, 5.32]) {
        const collar = new THREE.Mesh(collarGeometry, bracket);
        collar.rotation.z = Math.PI / 2;
        collar.position.set(x, y, .06);
        this.group.add(collar);
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 96;
    const c = canvas.getContext("2d");
    c.fillStyle = "#344343";
    c.fillRect(0, 0, 256, 96);
    c.fillStyle = "#bbc9af";
    c.fillRect(2, 2, 252, 92);
    c.fillStyle = "#15272a";
    c.fillRect(6, 6, 244, 84);
    c.fillStyle = "#acc4b7";
    c.font = "bold 61px monospace";
    c.fillText(number, 10, 70);
    c.fillStyle = "#63978b";
    c.fillRect(93, 18, 3, 60);
    c.font = "bold 14px monospace";
    c.fillText("R-07 / SECTOR", 106, 34);
    c.fillStyle = "#d3d9b8";
    c.font = "bold 25px monospace";
    c.fillText(sector, 105, 66);
    this.signMap = new THREE.CanvasTexture(canvas);
    this.signMap.colorSpace = THREE.SRGBColorSpace;
    this.signMap.magFilter = THREE.NearestFilter;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.42), new THREE.MeshBasicMaterial({ map:this.signMap }));
    sign.position.set(3.1, .52, -.15);
    this.group.add(sign);
  }

  setOnline(online) {
    this.online = online;
    this.lever.rotation.x = online ? -.85 : .85;
    this.lamp.color.setHex(online ? CYAN : AMBER);
    drawFace(this.canvas, this.label, online);
    this.face.needsUpdate = true;
  }

  dispose() {
    this.face.dispose();
    this.signMap.dispose();
    const materials = new Set(), geometries = new Set();
    this.group.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) materials.add(object.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }
}
