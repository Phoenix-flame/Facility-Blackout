import * as THREE from "three";

function markMaterial(scorch) {
  const size=64, pixels=new Uint8Array(size*size*4);
  for (let i=0;i<size*size;i++) {
    const x=(i%size-31.5)/32, y=(Math.floor(i/size)-31.5)/32;
    const angle=Math.atan2(y,x);
    const r=Math.hypot(x,y)*(1+.12*Math.sin(angle*7)+.09*Math.cos(angle*13)+Math.random()*.14);
    const rim = !scorch && r>.31 && r<.46;
    const intensity = rim ? 76+Math.random()*90 : 12;
    pixels.set([intensity,intensity*.84,intensity*.71,255*Math.max(0,Math.min(1,(1-r)*(scorch?1.18:2)))],4*i);
  }
  const map=new THREE.DataTexture(pixels,size,size);
  map.colorSpace=THREE.SRGBColorSpace;
  map.needsUpdate=true;
  return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}

// A ragged pool, radial streaks and satellite drops share a single quad.
function stainMaterial(oil) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.translate(128,128);
  const gradient = ctx.createRadialGradient(0,0,4,0,0,118);
  gradient.addColorStop(0,oil ? "#111821" : "#631011");
  gradient.addColorStop(.46,oil ? "#263149" : "#991511");
  gradient.addColorStop(1,oil ? "#315358" : "#610505");
  ctx.fillStyle = gradient;
  for (let i=0;i<110;i++) {
    const angle = 2.4*i;
    const dist = i===0 ? 0 : 25 + Math.random()*88;
    const r = i===0 ? 39 : 2.5 + (1-dist/120)**3 * 38 * Math.random();
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle)*dist,Math.sin(angle)*dist,r*(oil ? 1 : 1.65),r,angle,0,2*Math.PI);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map,roughness:oil ? .17 : .37,metalness:oil ? .32 : .04,
    emissiveMap:map,emissive:0xffffff,emissiveIntensity:.13,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}

const limits = { hole:64, burn:12, blood:32, oil:24 };
const up = new THREE.Vector3(0,1,0);

// Each mark is parented to its receiver so moving doors carry their marks.
// Reuse the oldest mark when the chapter's budget is exhausted.
export class Decals {
  constructor(game) {
    this.game=game;
    this.marks = {hole:[],burn:[],blood:[],oil:[]};
    this.spreading = new Map();
    this.scale = new THREE.Vector3();
  }

  place(parent, point, normal, size, kind, angle = Math.random()*Math.PI*2, stretch = 1) {
    // Static walls are drawn as instances. Marks live in the same zone.
    if (parent.userData.wall) parent = this.game.level.zoneManager.groups.get(parent.userData.zoneId);
    const pool = this.marks[kind];
    let mark;
    if (pool.length >= limits[kind]) mark=pool.shift();
    else {
      this.geometry ??= new THREE.PlaneGeometry();
      const fluid = kind === "blood" || kind === "oil";
      const material = pool[0]?.material ?? (fluid ? stainMaterial(kind==="oil") : markMaterial(kind==="burn"));
      mark=new THREE.Mesh(this.geometry,material);
      mark.receiveShadow=fluid;
      mark.matrixAutoUpdate=false;
    }
    pool.push(mark);
    parent.updateWorldMatrix(true,false);
    const pose=new THREE.Object3D();
    pose.position.copy(point).addScaledVector(normal,.006);
    pose.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    pose.rotateZ(angle);
    pose.scale.set(size*stretch,size,size);
    pose.updateMatrix();
    mark.matrix.copy(parent.matrixWorld).invert().multiply(pose.matrix);
    mark.matrixWorldNeedsUpdate=true;
    parent.add(mark);
    this.spreading.delete(mark);
    return mark;
  }

  impact(hit,energy) {
    const normal=hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
    this.place(hit.object,hit.point,normal,energy ? .55 : .18,energy ? "burn" : "hole");
  }

  splatter(enemy, amount, hit) {
    const level = this.game.level;
    const point = hit.point ?? enemy.position;
    const kind = enemy.materialType === "armor" ? "oil" : "blood";
    const lethal = amount >= enemy.health;
    const size = lethal ? 1.85 : Math.min(1.05, .48 + amount*.012);
    const direction = hit.direction?.clone() ?? point.clone().sub(hit.source ?? enemy.position);
    direction.normalize();
    // Catch spray on nearby vertical surfaces, including moving doors.
    if (direction.lengthSq()) {
      const wall = level.raycast(point,direction,2.7);
      if (wall && (wall.object.userData.wall || level.doors.some(d=>d.mesh===wall.object))) {
        const normal = wall.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(wall.object.matrixWorld));
        if (Math.abs(normal.y)<.2) this.place(wall.object,wall.point,normal,size*.79,kind);
      }
    }
    const floor = point.clone().addScaledVector(direction,lethal ? .1 : .35);
    if (level.isSolidWorld(floor.x,floor.z)) floor.copy(enemy.position);
    floor.y = level.floorHeight(floor.x,floor.z);
    if (level.scenery?.water?.visible && level.scenery.water.position.y > floor.y) {
      level.scenery.splash(floor,true);
      return;
    }
    const group = level.zoneManager.groups.get(level.zoneManager.zoneIdAtPosition(floor));
    const yaw = Math.atan2(-direction.z,direction.x) + Math.random()*.55-.275;
    const mark = this.place(group,floor,up,size,kind,yaw,lethal ? 1.18 : 1.65);
    this.spreading.set(mark,{matrix:mark.matrix.clone(),age:0,duration:lethal ? 1.6 : .12});
    this.grow(mark,this.spreading.get(mark),0);
  }

  grow(mark,spread,dt) {
    spread.age += dt;
    const ratio = Math.min(1,spread.age/spread.duration);
    const width = 1 - .68*(1-ratio)**3;
    mark.matrix.copy(spread.matrix).scale(this.scale.set(width,width,1));
    mark.matrixWorldNeedsUpdate = true;
    if (ratio===1) this.spreading.delete(mark);
  }

  update(dt) {
    for (const [mark,spread] of this.spreading) this.grow(mark,spread,dt);
  }

  scorch(origin) {
    const level=this.game.level;
    const group=level.zoneManager.groups.get(level.zoneManager.zoneIdAtPosition(origin));
    const point=origin.clone().setY(level.floorHeight(origin.x,origin.z));
    this.place(group,point,up,3.2,"burn");
  }
}
