// Run with the game's Three.js import map. No game state or saves are used.
import * as THREE from "three";
import { Visibility } from "../src/level/Visibility.js";
import { batchWalls } from "../src/level/WallBatches.js";
import { DetailBatch } from "../src/level/DetailBatch.js";

export function runRenderVisibility() {
  const check = (condition,message) => { if (!condition) throw new Error(message); };
  const camera = new THREE.PerspectiveCamera(60,16/9,.05,130);
  camera.position.set(2,1.6,2);
  const zone = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(4,3.2,4),new THREE.MeshBasicMaterial());
  wall.position.set(2,1.6,10);
  zone.add(wall);
  const wallBatches = batchWalls([wall]);
  const pickup = {active:true,mesh:new THREE.Group()};
  pickup.mesh.position.set(2,1,18);
  const crate = {active:true,mesh:new THREE.Group()};
  crate.mesh.position.set(2,1,6);
  const part = {matrix:new THREE.Matrix4().makeTranslation(2,2,6),color:0xffffff,crate};
  const rear = {matrix:new THREE.Matrix4().makeTranslation(2,1,-6),color:0x00ff00};
  const group = new THREE.Group();
  zone.add(group);
  const batch = new DetailBatch(group,new THREE.BoxGeometry(),wall.material,[part,rear]);
  const settings = {shadows:false,reflections:false};
  const visibility = new Visibility({
    game:{camera,settings,enemies:{items:[]}},
    zoneManager:{currentId:"room",isZoneVisible:()=>true},
    wallMeshes:[wall],wallBatches,pickups:[pickup],crates:[crate],barrels:[],
    details:new Map([["room",{group,batches:[batch],signs:[]}]]),
    data:{id:"storm"}
  });
  const matrix = new THREE.Matrix4();
  function turn(yaw,expected) {
    camera.rotation.y = yaw;
    visibility.update();
    check(wallBatches[0].batch.count===expected,"wall count");
    check(pickup.active && !pickup.mesh.visible,"pickup behind wall");
    check(batch.mesh.count===1,"cell compaction");
    batch.mesh.getMatrixAt(0,matrix);
    check(matrix.equals(expected ? part.matrix : rear.matrix),"instance selection");
  }
  turn(Math.PI,1);
  turn(0,0);
  const ray = new THREE.Raycaster(camera.position,new THREE.Vector3(0,0,1));
  check(ray.intersectObject(wall).length>0,"hidden wall still blocks shots");
  turn(Math.PI,1);
  crate.active = false;
  visibility.update();
  check(!batch.mesh.count && !crate.mesh.visible,"removed crate");
  crate.active = true;
  turn(Math.PI,1);

  camera.rotation.set(-Math.PI/4,0,0);
  const high = new THREE.Vector3(2,3,-2);
  visibility.update();
  check(!visibility.pointVisible(high,.1),"outside main view");
  settings.reflections = true;
  visibility.update();
  check(visibility.pointVisible(high,.1),"inside mirrored view");
  return "Render visibility passed";
}
