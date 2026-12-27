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

// Each mark is parented to its receiver so moving doors carry their marks.
// Reuse the oldest mark when the chapter's budget is exhausted.
export class Decals {
  constructor(game) {
    this.game=game;
    this.holes=[];
    this.burns=[];
  }

  place(parent, point, normal, size, scorch) {
    const pool=scorch ? this.burns : this.holes;
    let mark;
    if (pool.length >= (scorch ? 12 : 64)) mark=pool.shift();
    else {
      this.geometry ??= new THREE.PlaneGeometry();
      mark=new THREE.Mesh(this.geometry,pool[0]?.material ?? markMaterial(scorch));
      mark.matrixAutoUpdate=false;
    }
    pool.push(mark);
    parent.updateWorldMatrix(true,false);
    const pose=new THREE.Object3D();
    pose.position.copy(point).addScaledVector(normal,.006);
    pose.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    pose.rotateZ(Math.random()*Math.PI*2);
    pose.scale.setScalar(size);
    pose.updateMatrix();
    mark.matrix.copy(parent.matrixWorld).invert().multiply(pose.matrix);
    mark.matrixWorldNeedsUpdate=true;
    parent.add(mark);
  }

  impact(hit,energy) {
    const normal=hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
    this.place(hit.object,hit.point,normal,energy ? .55 : .18,energy);
  }

  scorch(origin) {
    const level=this.game.level;
    const group=level.zoneManager.groups.get(level.zoneManager.zoneIdAtPosition(origin));
    const point=origin.clone().setY(level.floorHeight(origin.x,origin.z));
    this.place(group,point,new THREE.Vector3(0,1,0),3.2,true);
  }
}
