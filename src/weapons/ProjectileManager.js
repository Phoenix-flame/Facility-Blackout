import * as THREE from "three";
export class ProjectileManager{
  constructor(scene,game){this.scene=scene;this.game=game;this.items=[];this.geometry=new THREE.SphereGeometry(.14,6,4);this.material=new THREE.MeshBasicMaterial({color:0x66e6ff})}
  spawn(position,velocity,damage,owner="enemy",eventId=null){const mesh=new THREE.Mesh(this.geometry,this.material);mesh.position.copy(position);this.scene.add(mesh);this.items.push({mesh,velocity:velocity.clone(),damage,owner,life:5,radius:.18,eventId:eventId||this.game.damage.createId("projectile")});this.game.audio.tone("projectile")}
  update(dt){for(let i=this.items.length-1;i>=0;i--){const p=this.items[i],distance=p.velocity.length()*dt,steps=Math.max(1,Math.ceil(distance/.35)),step=dt/steps;let hit=false;for(let s=0;s<steps&&!hit;s++){p.mesh.position.addScaledVector(p.velocity,step);if(this.game.level.isSolidWorld(p.mesh.position.x,p.mesh.position.z,.12)){this.game.impacts.emit("concrete",p.mesh.position,.8);hit=true;break}if(p.owner==="enemy"&&p.mesh.position.distanceTo(this.game.player.position)<this.game.player.radius+p.radius){this.game.damage.player(p.damage,{eventId:p.eventId,source:p.mesh.position,point:this.game.player.position,intensity:.9});hit=true;break}}p.life-=dt;if(hit||p.life<=0){if(!hit)this.game.particles.burst(p.mesh.position,0x66eaff,7,2.2);this.scene.remove(p.mesh);this.items.splice(i,1)}}}
  clear(){for(const p of this.items)this.scene.remove(p.mesh);this.items.length=0}
  get activeCount(){return this.items.length}
}
