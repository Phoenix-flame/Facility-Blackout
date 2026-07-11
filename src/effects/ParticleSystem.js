import * as THREE from "three";
import { randomRange } from "../shared/math.js";
export class ParticleSystem{
  constructor(scene,max=160){this.scene=scene;this.pool=[];this.geometry=new THREE.BoxGeometry(.07,.07,.07);for(let i=0;i<max;i++){const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}),mesh=new THREE.Mesh(this.geometry,material);mesh.visible=false;scene.add(mesh);this.pool.push({mesh,velocity:new THREE.Vector3(),life:0,maxLife:0})}}
  burst(position,color=0xff5533,count=8,power=3,size=.08){let spawned=0;for(const p of this.pool){if(p.life>0)continue;p.life=p.maxLife=randomRange(.22,.7);p.mesh.visible=true;p.mesh.position.copy(position);p.mesh.scale.setScalar(size/.07*randomRange(.6,1.5));p.mesh.material.color.set(color);p.mesh.material.opacity=1;p.velocity.set(randomRange(-1,1),randomRange(.1,1.3),randomRange(-1,1)).normalize().multiplyScalar(randomRange(power*.45,power));spawned++;if(spawned>=count)break}}
  impact(position,surface="metal",direction=null){const presets={flesh:[0xc7352b,5,2.8,.085],armor:[0x76e9ff,6,4.2,.055],metal:[0xffcf72,5,4.5,.05],concrete:[0xa8a49a,5,2.1,.075],wood:[0xb7864c,5,2.7,.07],explosive:[0xff7138,7,4.8,.08]},preset=presets[surface]||presets.metal;this.burst(position,...preset);if(direction){const color=preset[0];this.burst(position.clone().addScaledVector(direction,-.025),color,2,5,.035)}}
  update(dt){for(const p of this.pool){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.mesh.visible=false;continue}p.velocity.y-=5.4*dt;p.mesh.position.addScaledVector(p.velocity,dt);p.mesh.material.opacity=p.life/p.maxLife}}
  get activeCount(){let n=0;for(const p of this.pool)if(p.life>0)n++;return n}
}
