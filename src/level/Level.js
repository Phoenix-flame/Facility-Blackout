import { Survival } from "../objectives/Survival.js";
import { RescueSite } from "./RescueSite.js";
import { Visibility } from "./Visibility.js";
import { batchWalls } from "./WallBatches.js";
import { Destruction } from "./Destruction.js";
import { advanceWaves } from "../combat/reinforcements.js";
import { FINDS } from "../data/collectibles.js";
import { applyParallax } from "../effects/Parallax.js";
import * as THREE from "three";
import { dressLevel } from "./SetDressing.js";
import { TILE, WALL_HEIGHT } from "../data/worldConfig.js";
import { cellCenter, distance2D, worldToCell } from "../shared/math.js";
import { createMaterials, createZoneMaterials } from "./TextureFactory.js";
import { BreakerStation } from "./BreakerStation.js";
import { crateHealth, setCrateHealth } from "../combat/crates.js";
import { detonate, updateFuses } from "../combat/blast.js";
import { Door } from "./Door.js";
import { Pickup } from "./Pickup.js";
import { CollisionSystem } from "../physics/CollisionSystem.js";
import { ChapterMission } from "../objectives/ChapterMission.js";
import { Lighting, floorOcclusion, applyTileOcclusion } from "../effects/Lighting.js";
import { PostProcessing } from "../effects/PostProcessing.js";
import { ChapterScenery } from "./ChapterScenery.js";
import { ZoneManager } from "./ZoneManager.js";

function repeatSurfaceMaps({ map, normalMap, roughnessMap }, width, depth) {
  for (const texture of [map, normalMap, roughnessMap]) texture.repeat.set(width, depth);
}

export class Level {
  constructor(scene, data, game) {
    if (!data?.walls || !data?.size || !data?.zones) throw new Error("Invalid level data: walls, size, and zones are required.");
    this.scene = scene;
    this.data = data;
    this.game = game;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.materials = createMaterials();
    this.zoneMaterials = createZoneMaterials(data.zones);
    this.zoneManager = new ZoneManager(this, data.zones);
    for (const zone of data.zones) {
      const group = new THREE.Group();
      group.name = `zone:${zone.id}`;
      this.group.add(group);
      this.zoneManager.registerGroup(zone.id, group);
    }
    this.wallSet = new Set(data.walls.map(([x, z]) => `${x},${z}`));
    this.wallMeshes = [];
    this.surfaces = [];
    this.doors = [];
    this.pickups = [];
    this.barrels = [];
    this.crates = [];
    this.props = [];
    this.landmarks = [];
    this.breakers = [];
    this.powerOn = false;
    this.extractionUnlocked = false;
    this.secretFound = false;
    this.mission = data.mission?.type === "survival" ? new Survival(data.mission) :
      data.mission ? new ChapterMission(data.mission, game.random) : null;
    this.build();
    if (this.mission) this.scenery = new ChapterScenery(this);
    const textured = new Set();
    this.group.traverse(object => {
      if (!object.isMesh || !object.material.isMeshStandardMaterial) return;
      object.receiveShadow = true;
      if (object.material.roughnessMap && object.material.normalMap) textured.add(object.material);
      object.castShadow = object.geometry.type !== "PlaneGeometry";
    });
    for (const material of textured) applyParallax(material, game.settings);
    this.destruction = new Destruction(this);
    this.wallBatches = batchWalls(this.wallMeshes);
    this.details = dressLevel(this);
    this.destruction.build();
    if (game.run?.mode !== "survival") this.rescue = new RescueSite(this);
    this.lighting = new Lighting(this);
    this.visibility = new Visibility(this);
    this.effects = new PostProcessing(this);
    this.wallBoxes = this.wallMeshes.map(mesh => new THREE.Box3().setFromObject(mesh));
    this.collision = new CollisionSystem(this);
    this.zoneManager.activateByCell(data.player[0], data.player[1], false);
  }

  addToZone(object, cell) {
    // Enemies and restored pickups can enter after the initial scene scan.
    this.effects?.bloom.register(object);
    return this.zoneManager.addObject(object, cell);
  }

  materialsAt(cell) {
    const zone = this.zoneManager.zoneAtCell(cell[0], cell[1]);
    return this.zoneMaterials[zone.id];
  }

  build() {
    this.makeZoneSurfaces();
    const geometry = new THREE.BoxGeometry(TILE, WALL_HEIGHT, TILE);
    for (const [x, z] of this.data.walls) {
      const materials = this.materialsAt([x, z]);
      const concrete = (x + z) % 7 === 0;
      const mesh = new THREE.Mesh(geometry, concrete ? this.materials.concrete : materials.wall);
      mesh.position.set(cellCenter(x), WALL_HEIGHT / 2, cellCenter(z));
      if (this.data.id === "storm" && (x === 0 || z === 0 || x === this.data.size.width - 1 || z === this.data.size.height - 1)) {
        mesh.scale.y = .28;
        mesh.position.y = WALL_HEIGHT * .14;
      }
      mesh.userData.wall = true;
      mesh.userData.materialType = concrete ? "concrete" : "metal";
      this.addToZone(mesh, [x, z]);
      this.wallMeshes.push(mesh);
    }
    for (const data of this.data.doors) {
      const door = new Door(data, this, this.materialsAt(data.cell).door);
      door.mesh.userData.materialType = "metal";
      this.doors.push(door);
    }
    for (const pickup of this.data.pickups) this.pickups.push(new Pickup([pickup[0], pickup[1]], pickup[2], this));
    for (const item of FINDS) {
      if (item.chapter === this.data.id) this.pickups.push(new Pickup(item.cell, item.id, this));
    }
    for (const cell of this.data.crates) this.makeCrate(cell);
    for (const cell of this.data.barrels) this.makeBarrel(cell);
    this.breakers = (this.data.breakers || []).map(spec => new BreakerStation(this, spec));
    if (this.data.switch) this.makeSwitch();
    this.makeExit();
    this.makeLights();
    this.makeRamps();
    this.makeLandmarks();
  }

  makeZoneSurfaces() {
    for (const zone of this.data.zones) {
      const widthCells = zone.bounds.max[0] - zone.bounds.min[0] + 1;
      const depthCells = zone.bounds.max[1] - zone.bounds.min[1] + 1;
      const width = widthCells * TILE, depth = depthCells * TILE;
      const centerX = (zone.bounds.min[0] + widthCells / 2) * TILE;
      const centerZ = (zone.bounds.min[1] + depthCells / 2) * TILE;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), this.zoneMaterials[zone.id].floor.clone());
      repeatSurfaceMaps(floor.material, widthCells, depthCells);
      floor.material.aoMap = floorOcclusion(this, zone.bounds);
      floor.material.onBeforeCompile = applyTileOcclusion;
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(centerX, 0, centerZ);
      floor.userData.materialType = "metal";
      this.addToZone(floor, zone.bounds.min);
      this.surfaces.push(floor);
      if (this.data.id === "storm") continue;
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), this.zoneMaterials[zone.id].ceiling);
      repeatSurfaceMaps(ceiling.material, widthCells, depthCells);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(centerX, WALL_HEIGHT, centerZ);
      ceiling.userData.materialType = "concrete";
      this.addToZone(ceiling, zone.bounds.min);
      this.surfaces.push(ceiling);
    }
  }

  makeCrate(cell) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), this.materials.crate);
    mesh.position.set(cellCenter(cell[0]), .85, cellCenter(cell[1]));
    mesh.userData.materialType = "concrete";
    this.addToZone(mesh, cell);
    // Keep decals and decorative children out of the collision footprint.
    const box = new THREE.Box3().setFromObject(mesh);
    const crate = { mesh, box, radius:1.05, solid:true, active:true, health:crateHealth, type:"crate" };
    mesh.userData.crateIndex = this.crates.length;
    this.crates.push(crate);
    this.props.push(crate);
  }

  makeBarrel(cell) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(.48, .52, 1.35, 8), this.materials.barrel.clone());
    mesh.position.set(cellCenter(cell[0]), .68, cellCenter(cell[1]));
    mesh.userData.materialType = "metal";
    this.addToZone(mesh, cell);
    const barrel = { mesh, box:new THREE.Box3().setFromObject(mesh), health:42, fuse:0, active:true, radius:.58, type:"barrel", solid:true };
    mesh.userData.barrel = barrel;
    this.barrels.push(barrel);
    this.props.push(barrel);
  }

  makeSwitch() {
    const [x, z] = this.data.switch.cell;
    const material = new THREE.MeshStandardMaterial({ color:0x264739, emissive:0x4a140c, emissiveIntensity:1 });
    this.switchMesh = new THREE.Mesh(new THREE.BoxGeometry(.55, 1.1, .18), material);
    this.switchMesh.position.set(cellCenter(x), 1.25, cellCenter(z) - TILE * .38);
    this.addToZone(this.switchMesh, [x, z]);
  }

  makeExit() {
    const [x, z] = this.data.exit.cell;
    const material = new THREE.MeshStandardMaterial({ color:0x17372a, emissive:0x146440, emissiveIntensity:1.4 });
    this.exitMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .12, 16), material);
    this.exitMesh.position.set(cellCenter(x), this.floorHeight(cellCenter(x), cellCenter(z)) + .06, cellCenter(z));
    this.addToZone(this.exitMesh, [x, z]);
    this.exitActive = false;
  }

  makeLights() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d");
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(.4, "#ffffff65");
    glow.addColorStop(1, "#ffffff00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    this.glowMap = new THREE.CanvasTexture(canvas);
    this.poolGeometry = new THREE.PlaneGeometry(5.5, 4);
    for (const [x, z, type] of this.data.lights) {
      const zone = this.zoneManager.zoneAtCell(x, z);
      const color = type === "red" ? 0xff3026 : type === "green" ? 0x55ff96 : zone.palette.accent;
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.7, .12, .25), new THREE.MeshBasicMaterial({ color }));
      bulb.position.set(cellCenter(x), WALL_HEIGHT - .18, cellCenter(z));
      bulb.userData.baseColor = color;
      bulb.userData.lampIndex = this.game.lowCostLights.length;
      bulb.userData.materialType = "metal";
      if (this.data.id === "storm") {
        bulb.position.y = .19;
        bulb.position.z += 1.65;
      }
      this.addToZone(bulb, [x, z]);
      const spill = new THREE.MeshBasicMaterial({
        map:this.glowMap, color, transparent:true, opacity:.09, depthWrite:false, blending:THREE.AdditiveBlending
      });
      const pool = new THREE.Mesh(this.poolGeometry, spill);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(bulb.position.x, this.floorHeight(bulb.position.x, bulb.position.z) + .015, bulb.position.z);
      this.addToZone(pool, [x, z]);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map:this.glowMap, color, transparent:true, opacity:.45, depthWrite:false, blending:THREE.AdditiveBlending
      }));
      halo.scale.set(4.5, 1.5, 1);
      halo.position.copy(bulb.position);
      halo.position.y -= .09;
      this.addToZone(halo, [x, z]);
      const light = new THREE.PointLight(color, type === "red" ? 2.3 : 1.65, 10, 2);
      light.position.copy(bulb.position);
      light.position.y += this.data.id === "storm" ? .75 : -.3;
      light.userData.zoneId = zone.id;
      light.userData.behavior = zone.lighting;
      light.userData.bulb = bulb;
      light.userData.spill = spill;
      light.userData.halo = halo;
      this.zoneManager.groups.get(zone.id).add(light);
      this.game.lowCostLights.push(light);
    }
  }

  makeRamps() {
    for (const ramp of this.data.ramps) {
      const width = (ramp.max[0] - ramp.min[0]) * TILE;
      const depth = (ramp.max[1] - ramp.min[1]) * TILE;
      const material = this.materialsAt(ramp.min).floor;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, .18, depth), material);
      mesh.position.set((ramp.min[0] + ramp.max[0]) * TILE / 2, ramp.height - .09, (ramp.min[1] + ramp.max[1]) * TILE / 2);
      this.addToZone(mesh, ramp.min);
      for (let index = 0; index < 3; index++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(TILE, .24 + index * .24, TILE * .55), material);
        step.position.set(ramp.min[0] * TILE - .3, .12 + index * .12, (ramp.min[1] + 3) * TILE + index * .75);
        this.addToZone(step, ramp.min);
      }
    }
  }

  makeLandmarks() {
    for (const zone of this.data.zones) {
      if (!zone.landmark) continue;
      const [x, z] = zone.landmark.cell;
      const group = new THREE.Group();
      const accent = new THREE.MeshStandardMaterial({ color:zone.palette.accent, emissive:zone.palette.accent, emissiveIntensity:.45, roughness:.4 });
      const dark = new THREE.MeshStandardMaterial({ color:zone.palette.wall, metalness:.65, roughness:.4 });
      if (zone.landmark.type === "turbine") {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, .18, 8, 16), dark);
        ring.rotation.y = Math.PI / 2;
        const rotor = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 2.1, 8), accent);
        rotor.rotation.z = Math.PI / 2;
        group.add(ring, rotor);
        const blade = new THREE.BoxGeometry(.13, .76, .23);
        for (let i = 0; i < 6; i++) {
          const fin = new THREE.Mesh(blade, i === 0 ? accent : dark);
          const angle = Math.PI * i / 3;
          fin.position.set(0, .56 * Math.cos(angle), .56 * Math.sin(angle));
          fin.rotation.set(angle, .53, 0);
          group.add(fin);
        }
      } else if (zone.landmark.type === "containment") {
        for (const offset of [-.75, .75]) {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 2.35, 10), accent.clone());
          tank.material.transparent = true;
          tank.material.opacity = .42;
          tank.position.x = offset;
          group.add(tank);
        }
      } else if (zone.landmark.type === "command") {
        for (const offset of [-.65, 0, .65]) {
          const screen = new THREE.Mesh(new THREE.BoxGeometry(.52, .38, .08), accent);
          screen.position.set(offset, .85, 0);
          group.add(screen);
        }
      } else {
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.18, .55, 2.6, 8), accent);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(.8, .08, 6, 16), accent);
        halo.position.y = 1.1;
        halo.rotation.x = Math.PI / 2;
        group.add(beacon, halo);
      }
      group.position.set(cellCenter(x), zone.landmark.type === "command" ? 1.25 : 1.35, cellCenter(z));
      this.addToZone(group, [x, z]);
      this.landmarks.push({ group, zoneId:zone.id, type:zone.landmark.type });
    }
  }

  update(dt, time, player) {
    this.zoneManager.update(player);
    this.rescue?.update(dt,player);
    for (const station of this.breakers) if (station.travel < 1) station.update(dt);
    for (const door of this.doors) if (this.zoneManager.isZoneVisible(door.mesh.userData.zoneId)) door.update(dt);
    for (const pickup of this.pickups) if (this.zoneManager.isZoneActive(pickup.mesh.userData.zoneId)) pickup.update(dt, time, player);
    for (const light of this.game.lowCostLights) {
      if (light.userData.broken || !this.zoneManager.isZoneActive(light.userData.zoneId)) continue;
      const phase = time * 4 + light.position.x;
      if (light.userData.powered) light.intensity = 11;
      else if (light.userData.behavior === "flicker") light.intensity = 1.2 + Math.sin(time * 19 + light.position.x) * .55 + (Math.random() > .96 ? 1 : 0);
      else if (light.userData.behavior === "pulse") light.intensity = 1.3 + Math.sin(phase) * .35;
      else if (light.userData.behavior === "alert") light.intensity = Math.sin(time * 7) > 0 ? 2.4 : .45;
      else light.intensity = 1.15 + Math.sin(time * 1.4 + light.position.z * .1) * .3;
      if (!light.userData.powered) light.intensity *= 3;
      light.userData.halo.material.opacity = .18 + .045 * light.intensity;
    }
    for (const landmark of this.landmarks) {
      if (!this.zoneManager.isZoneActive(landmark.zoneId)) continue;
      if (landmark.type === "turbine") {
        const target = this.isSectorPowered(landmark.zoneId) ? 4.5 : .55;
        landmark.speed = THREE.MathUtils.damp(landmark.speed ?? .55, target, 1.4, dt);
        landmark.group.rotation.x += dt * landmark.speed;
      }
      else if (landmark.type === "containment") landmark.group.position.y = 1.35 + Math.sin(time * 1.8) * .08;
      else if (landmark.type === "command") landmark.group.rotation.y = Math.sin(time * .8) * .08;
      else landmark.group.rotation.y += dt * .45;
    }
    if (this.mission) {
      this.scenery.update(dt, player);
      if (this.mission.upload && !this.mission.ready) this.updateTransmission(dt, player);
      const seconds = Math.ceil(this.mission.remaining);
      if (this.mission.tick(dt,this.game)) {
        this.game.audio.tone("locked");
        this.game.hud.notify("CORE DISCHARGED — COLLECT A NEW ONE");
        this.syncMission();
      }
      if (this.mission.remaining > 0) {
        this.game.hud.setObjectiveProgress(...this.mission.progress);
        if (seconds <= 6 && seconds !== Math.ceil(this.mission.remaining)) this.game.audio.tone("ui");
      }
      if (this.mission.phrase && this.game.input.consume("KeyT")) this.playPhrase();
    }
    this.lighting.update(dt, player);
    if (this.exitActive) {
      this.exitMesh.rotation.y += dt;
      this.exitMesh.material.emissiveIntensity = 1.2 + Math.sin(time * 5) * .6;
      if (distance2D(player.position, this.exitMesh.position) < 1.5) this.game.finishChapter();
    }
  }

  getCollisionBoxes({ ignoreBarrels = false } = {}) {
    const boxes = this.wallBoxes.slice();
    for (const door of this.doors) if (!door.passable) boxes.push(door.box);
    for (const prop of this.props) {
      if (!prop.solid || prop.active === false || (ignoreBarrels && prop.type === "barrel")) continue;
      boxes.push(prop.box ?? new THREE.Box3().setFromObject(prop.mesh));
    }
    return boxes;
  }

  isDoorObstructed(door) {
    if (distance2D(this.game.player.position, door.mesh.position) < 1.2) return true;
    return this.game.enemies.items.some(enemy => enemy.alive && distance2D(enemy.position, door.mesh.position) < 1.1);
  }

  isSolidCell(x, z) {
    if (x < 0 || z < 0 || x >= this.data.size.width || z >= this.data.size.height) return true;
    if (this.wallSet.has(`${x},${z}`)) return true;
    const door = this.doors.find(value => value.cell[0] === x && value.cell[1] === z);
    return !!door && !door.passable;
  }

  isCellReachable(start, targetCell) {
    const startX = worldToCell(start.x), startZ = worldToCell(start.z), targetX = targetCell[0], targetZ = targetCell[1];
    if (this.isSolidCell(targetX, targetZ)) return false;
    const key = (x, z) => `${x},${z}`;
    const queue = [[startX, startZ]], visited = new Set([key(startX, startZ)]), directions = [[1,0],[-1,0],[0,1],[0,-1]];
    let iterations = 0;
    while (queue.length && iterations++ < this.data.size.width * this.data.size.height) {
      const [x, z] = queue.shift();
      if (x === targetX && z === targetZ) return true;
      for (const [dx, dz] of directions) {
        const nextX = x + dx, nextZ = z + dz, nextKey = key(nextX, nextZ);
        if (visited.has(nextKey) || this.isSolidCell(nextX, nextZ)) continue;
        visited.add(nextKey);
        queue.push([nextX, nextZ]);
      }
    }
    return false;
  }

  isSolidWorld(x, z, radius = 0) {
    const cellX = worldToCell(x), cellZ = worldToCell(z);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const targetX = cellX + dx, targetZ = cellZ + dz;
      if (!this.isSolidCell(targetX, targetZ)) continue;
      const minX = targetX * TILE, minZ = targetZ * TILE, maxX = minX + TILE, maxZ = minZ + TILE;
      if (x + radius > minX && x - radius < maxX && z + radius > minZ && z - radius < maxZ) return true;
    }
    return false;
  }

  hasLineOfSight(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz), steps = Math.ceil(length / .55);
    for (let index = 1; index < steps; index++) {
      const amount = index / steps;
      if (this.isSolidWorld(a.x + dx * amount, a.z + dz * amount, .05)) return false;
    }
    return true;
  }

  raycast(origin, direction, max = 80) {
    const ray = new THREE.Raycaster(origin, direction, 0, max);
    const visible = object => this.zoneManager.isZoneVisible(object.userData.zoneId);
    const targets = [
      ...this.wallMeshes.filter(visible),
      ...this.destruction.batches.filter(visible),
      ...this.surfaces.filter(visible),
      ...this.game.lowCostLights.filter(light => !light.userData.broken && visible(light)).map(light => light.userData.bulb),
      ...this.doors.filter(door => !door.passable && visible(door.mesh)).map(door => door.mesh),
      ...this.props.filter(prop => prop.active !== false && prop.solid && visible(prop.mesh)).map(prop => prop.mesh)
    ];
    return ray.intersectObjects(targets, false)[0] || null;
  }

  isSectorPowered(zoneId) {
    return this.breakers.some(station => station.zoneId === zoneId && station.online);
  }

  setLampBroken(light, broken) {
    const { bulb, spill, halo } = light.userData;
    light.userData.broken = broken;
    halo.visible = spill.visible = !broken;
    if (broken) {
      light.intensity = 0;
      bulb.material.color.setHex(0x28272a);
    }
  }

  syncCircuitLights() {
    for (const light of this.game.lowCostLights) {
      if (light.userData.broken) continue;
      const { bulb, spill, zoneId } = light.userData;
      const powered = this.isSectorPowered(zoneId);
      light.userData.powered = powered;
      light.color.setHex(powered ? 0xb9ffe0 : bulb.userData.baseColor);
      bulb.material.color.copy(light.color);
      spill.color.copy(light.color);
      light.userData.halo.material.color.copy(light.color);
      spill.opacity = powered ? .18 : .09;
    }
  }

  stationInReach(player) {
    return this.breakers.find(station => distance2D(player.position, station.group.position) < 2.2
      && this.zoneManager.zoneIdAtPosition(player.position) === station.zoneId
      && this.hasLineOfSight(player.position, station.group.position));
  }

  restoreCircuit(station, player) {
    if (station.online) return;
    station.setOnline(true, true);
    player.shield.charges++;
    this.syncCircuitLights();
    this.zoneManager.syncAmbience();
    this.game.audio.tone("breaker", station.group.position);
    this.game.particles.burst(station.group.position, 0x81ffda, 15, 2.1, .055);
    const count = this.breakers.filter(item => item.online).length;
    this.game.hud.notify(`GRID ${count}/${this.breakers.length} — SHIELD CHARGED [Q]`);
    if (count === this.breakers.length) this.game.completeOptionalObjective("auxiliaryGrid");
  }

  nearbyInstrument(player) {
    return this.scenery.stations.find(s => distance2D(player.position, s.group.position) < 2.45
      && this.hasLineOfSight(player.position, s.group.position));
  }

  playPhrase() {
    if (this.game.stats.time < (this.nextReplay || 0)) return;
    this.nextReplay = this.game.stats.time + 1.6;
    [...this.mission.phrase].forEach((id, index) => {
      const instrument = this.scenery.stations.find(s => s.item.id === id);
      this.game.scheduleGameplay(index * .48, () => {
        this.scenery.strike(instrument);
        this.game.audio.chime(instrument.item.note);
        this.game.particles.burst(instrument.spin.getWorldPosition(new THREE.Vector3()), instrument.color, 8, 1.6);
      });
    });
  }

  syncMission() {
    this.exitActive = this.mission.ready;
    this.scenery.sync();
    if (this.mission.spec.type === "drain") {
      const room = this.data.zones[0].ambience;
      this.game.audio.setZoneAmbience({ ...room, noise:room.noise * this.mission.water }, this.mission.ready);
    }
    this.game.setObjective(this.mission.objective);
    this.game.hud.setObjectiveProgress(...this.mission.progress);
  }

  updateTransmission(dt, player) {
    const { mission, game } = this;
    const inside = distance2D(player.position, this.scenery.transmitter.position) <= mission.spec.radius;
    const event = mission.transmit(dt, inside);
    if (inside && dt > 0) advanceWaves(game, "broadcast", mission.spec.waves, mission.upload, mission.upload.seconds, dt);
    game.hud.setObjectiveProgress(...mission.progress);
    if (event === "sent") {
      this.syncMission();
      game.radio();
      game.audio.tone("breaker");
      game.checkpoints.capture("lift", "MANIFEST RECEIVED • LIFT ONLINE");
    }
  }

  useInstrument(player) {
    const station = this.nearbyInstrument(player);
    if (!station) return;
    const { item, group, spin } = station;
    const result = this.mission.use(item.id);
    if (result === "inactive") return;
    if (result === "offline") return this.game.hud.notify("ALIGN ALL RELAYS FIRST");
    if (result === "empty") return this.game.hud.notify("TAKE A TANK FROM O FIRST");
    this.syncMission();
    if (result === "wrong") {
      this.game.audio.tone("locked");
      this.game.hud.notify("OUT OF TUNE — REPEAT THE PHRASE");
      this.playPhrase();
      return;
    }
    const point = spin.getWorldPosition(new THREE.Vector3());
    this.game.particles.burst(point, station.lamp.color.getHex(), 15, 2);
    if (item.note) {
      this.scenery.strike(station);
      this.game.audio.chime(item.note);
    }
    else this.game.audio.tone(this.mission.remaining ? "charge" : "breaker", group.position);
    if (result === "ready") this.game.radio();
    if (result === "transmitting") {
      advanceWaves(this.game, "broadcast", this.mission.spec.waves, this.mission.upload, 0);
      this.game.hud.notify("LINK LIVE • HOLD THE RING");
      return;
    }
    if (this.mission.aligned) {
      this.game.checkpoints.capture("aerials", "AERIALS ALIGNED");
    }
    if (result === "loaded") return this.game.hud.notify("OXYGEN LOADED • ONE TANK PER SHELTER");
    if (this.mission.spec.type === "rescue" && result === "progress") {
      this.game.checkpoints.capture("shelter", "SIX SAFE • RETURN TO O");
    }
    if (this.mission.remaining) this.game.hud.notify("CORE LIVE — HOLD SHIFT TO SPRINT");
    else if (result === "ready") {
      this.game.checkpoints.capture("lift", "NORTH LIFT ONLINE");
    } else if (this.mission.spec.type === "drain") {
      this.game.hud.notify("WATER LEVEL FALLING — MOVEMENT SPEED UP");
    }
  }

  interact(player) {
    if (this.rescue?.status !== "guard" && this.rescue?.prompt(player)) return this.rescue.interact();
    if (this.mission) return this.useInstrument(player);
    const station = this.stationInReach(player);
    if (station) return this.restoreCircuit(station, player);
    const candidates = [];
    for (const door of this.doors) candidates.push({ distance:distance2D(player.position, door.mesh.position), action:() => door.interact(player) });
    const terminalAction = this.powerOn ? () => this.game.startTerminalDefense() : () => this.activatePower();
    candidates.push({ distance:distance2D(player.position, this.switchMesh.position), action:terminalAction });
    if (!this.secretFound) candidates.push({ distance:distance2D(player.position, { x:cellCenter(this.data.secret.cell[0]), z:cellCenter(this.data.secret.cell[1]) }), action:() => this.revealSecret() });
    const candidate = candidates.filter(value => value.distance < 2.2).sort((a, b) => a.distance - b.distance)[0];
    candidate?.action();
  }

  interactionLabel(player) {
    const rescue = this.rescue?.prompt(player);
    if (rescue) return rescue;
    if (this.mission) {
      const station = this.nearbyInstrument(player);
      if (!station) return "";
      const { id, name } = station.item;
      if (this.mission.completed.includes(id)) return this.mission.remaining ? "CORE IN TRANSIT" : name + " • ONLINE";
      if (this.mission.spec.type === "upload") {
        if (id !== "T") return "[E] ALIGN " + name.toUpperCase();
        if (this.mission.upload) return "";
        return this.mission.aligned ? "[E] SEND MANIFEST" : "OFFLINE • ALIGN ALL RELAYS";
      }
      if (this.mission.spec.type === "rescue") {
        if (id === "O") return this.mission.carrying ? "TANK LOADED" : this.mission.ready ? "BOTH SHELTERS ONLINE" : "[E] TAKE OXYGEN";
        return this.mission.carrying ? "[E] CONNECT OXYGEN • " + id : "TANK REQUIRED • DEPOT O";
      }
      const verb = { drain:"Open", chord:"Tune", relay:"Take" }[this.mission.spec.type];
      return `[E] ${verb} ${name} · ${id}`;
    }
    const station = this.stationInReach(player);
    if (station) return station.online ? `${station.label} // CIRCUIT ONLINE` : "[E] RESET BREAKER · STORE SHIELD CHARGE";
    const options = [];
    for (const door of this.doors) {
      const distance = distance2D(player.position, door.mesh.position);
      if (distance < 2.2) options.push([distance, door.interactionLabel(player)]);
    }
    const switchDistance = distance2D(player.position, this.switchMesh.position);
    if (switchDistance < 2.2) {
      const label = !this.powerOn ? "[SPACE] RESTORE ELEVATOR POWER" : this.game.terminal?.stage === "preparation" ? "[SPACE] START SECURITY OVERRIDE" : this.game.terminal?.stage === "defense" ? "SECURITY OVERRIDE IN PROGRESS" : "SECURITY OVERRIDE COMPLETE";
      options.push([switchDistance, label]);
    }
    if (!this.secretFound) {
      const distance = distance2D(player.position, { x:cellCenter(this.data.secret.cell[0]), z:cellCenter(this.data.secret.cell[1]) });
      if (distance < 2.1) options.push([distance, "[SPACE] INSPECT PANEL"]);
    }
    return options.sort((a, b) => a[0] - b[0])[0]?.[1] || "";
  }

  activatePower() {
    if (this.powerOn) return;
    this.powerOn = true;
    this.switchMesh.material.emissive.set(0x2eff85);
    this.switchMesh.material.color.set(0x327250);
    this.game.audio.tone("switch");
    this.game.hud.notify("TERMINAL POWER RESTORED");
    this.game.onPowerActivated();
  }

  unlockExtraction() {
    this.game.radio();
    this.extractionUnlocked = true;
    this.exitActive = true;
    const elevator = this.doors.find(door => door.requiresPower);
    if (elevator) { elevator.state = "closed"; elevator.openAmount = 0; }
    this.exitMesh.material.emissive.set(0x34ff91);
  }

  revealSecret() {
    this.secretFound = true;
    this.game.stats.secretsFound++;
    this.game.stats.score += 1000;
    this.game.hud.notify("SECRET FOUND +1000");
    const [x, z] = this.data.secret.rewardCell;
    for (const [index, type] of ["health-large", "armor-full", "pulse"].entries()) this.pickups.push(new Pickup([x + index, z], type, this));
    this.game.audio.tone("win");
  }

  damageBarrel(barrel, damage, eventId = null) {
    return this.game.damage.barrel(barrel, damage, { eventId:eventId || this.game.damage.createId("barrel"), point:barrel.mesh.position });
  }

  explodeBarrel(barrel) {
    detonate(this, barrel);
  }

  updateFuses(dt) {
    updateFuses(this, dt);
  }

  floorHeight(x, z) {
    const ramp = this.data.ramps.find(({ min, max }) => x >= min[0] * TILE && x < max[0] * TILE && z >= min[1] * TILE && z < max[1] * TILE);
    return ramp?.height || 0;
  }

  serialize() {
    return {
      powerOn:this.powerOn, extractionUnlocked:this.extractionUnlocked, exitActive:this.exitActive, secretFound:this.secretFound,
      currentZone:this.zoneManager.currentId,
      mission:this.mission?.serialize(), rescue:this.rescue?.serialize(),
      grilles:this.destruction.serialize(),
      crateHealth:this.crates.map(crate => crate.health),
      brokenLamps:this.game.lowCostLights.map(light => !!light.userData.broken),
      onlineBreakers:this.breakers.filter(station => station.online).map(station => station.id),
      doors:this.doors.map(door => ({ id:door.id, state:door.state, openAmount:door.openAmount, timer:door.timer, unlocked:door.unlocked })),
      pickups:this.pickups.map(pickup => pickup.serialize()),
      barrels:this.barrels.map(barrel => ({ health:barrel.health, active:barrel.active, fuse:barrel.fuse }))
    };
  }

  restore(state = {}) {
    this.rescue?.restore(state.rescue);
    this.rescue?.sync();
    if (state.mission) this.mission.restore(state.mission);
    this.powerOn = !!state.powerOn;
    this.extractionUnlocked = !!state.extractionUnlocked;
    this.exitActive = !!state.exitActive;
    this.secretFound = !!state.secretFound;
    this.switchMesh?.material.emissive.set(this.powerOn ? 0x2eff85 : 0x4a140c);
    this.switchMesh?.material.color.set(this.powerOn ? 0x327250 : 0x264739);
    for (const saved of state.doors || []) {
      const door = this.doors.find(value => value.id === saved.id);
      if (!door) continue;
      door.state = saved.state;
      door.openAmount = saved.openAmount || 0;
      door.timer = saved.timer || 0;
      door.unlocked = saved.unlocked ?? door.unlocked;
      door.syncPosition();
    }
    for (const pickup of this.pickups) pickup.mesh.parent?.remove(pickup.mesh);
    this.pickups = [];
    for (const saved of state.pickups || []) {
      const pickup = new Pickup(saved.cell, saved.type, this);
      pickup.active = !!saved.active;
      pickup.mesh.visible = pickup.active;
      this.pickups.push(pickup);
    }
    for (let index = 0; index < this.barrels.length; index++) {
      const saved = state.barrels?.[index];
      if (!saved) continue;
      const barrel = this.barrels[index];
      barrel.health = saved.health;
      barrel.fuse = saved.fuse || 0;
      barrel.active = !!saved.active;
      barrel.solid = barrel.active;
      barrel.mesh.visible = barrel.active;
    }
    this.destruction.restore(state.grilles);
    this.crates.forEach((crate, i) => setCrateHealth(crate, state.crateHealth?.[i] ?? crateHealth));
    this.game.lowCostLights.forEach((light, i) => this.setLampBroken(light, !!state.brokenLamps?.[i]));
    for (const station of this.breakers) station.setOnline(!!state.onlineBreakers?.includes(station.id));
    this.syncCircuitLights();
    if (state.currentZone) this.zoneManager.activate(state.currentZone, false);
    this.zoneManager.syncAmbience();
  }

  dispose() {
    this.effects.dispose();
    this.scene.remove(this.group);
  }
}
