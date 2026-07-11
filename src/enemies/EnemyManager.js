import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";
import { distance2D,segmentSphere,cellCenter,worldToCell } from "../shared/math.js";
import { Enemy } from "./Enemy.js";

export class EnemyManager{
  constructor(game,spawns){
    this.game=game;
    this.items=[];
    this.soundEvents=[];
    this.nextSoundId=1;
    this.nextEnemyId=1;
    this.tacticalTimer=0;
    this.reservations=new Map();
    const countFactor=game.difficulty.count;
    spawns.forEach((s,i)=>{if(i<3||Math.random()<=countFactor)this.items.push(new Enemy(this,[s[0],s[1]],s[2]))});
  }

  update(dt,time){
    for(const sound of this.soundEvents)sound.life-=dt;
    this.soundEvents=this.soundEvents.filter(sound=>sound.life>0);
    this.tacticalTimer-=dt;
    if(this.tacticalTimer<=0){this.assignTactics();this.tacticalTimer=.9}
    for(const enemy of this.items)enemy.update(dt,time);
  }

  emitSound(position,radius,intensity=1,kind="generic"){
    this.soundEvents.push({id:this.nextSoundId++,position:position.clone(),radius,intensity,kind,life:.9});
    if(this.soundEvents.length>16)this.soundEvents.shift();
  }

  heardSound(enemy){
    let best=null,bestScore=0;
    for(const sound of this.soundEvents){
      if(sound.id<=enemy.lastSoundId)continue;
      const distance=distance2D(enemy.position,sound.position),occlusion=this.game.level.hasLineOfSight(enemy.position,sound.position)?1:.55,range=sound.radius*enemy.config.hearing*occlusion;
      if(distance>range)continue;
      const score=sound.intensity*(1-distance/Math.max(.1,range));
      if(score>bestScore){best= sound;bestScore=score}
    }
    return best;
  }

  reportContact(source,position){
    const range=11*this.game.difficulty.coordination;
    for(const ally of this.items){
      if(ally===source||!ally.alive||distance2D(ally.position,source.position)>range)continue;
      ally.receiveContact(position,source);
    }
  }

  assignTactics(){
    this.reservations.clear();
    const active=this.items.filter(enemy=>enemy.alive&&enemy.alerted);
    for(const enemy of active){
      const player=this.game.player,dist=distance2D(enemy.position,player.position),flankRoll=(enemy.id*.381966)%1;
      enemy.tactic="pressure";
      enemy.tacticalTarget=null;
      if(enemy.config.ranged&&(enemy.health/enemy.maxHealth<.32||dist<enemy.config.preferredRange*.55)){
        enemy.tactic="retreat";
        enemy.tacticalTarget=this.findCoverPosition(enemy,player.position)||this.findRetreatPosition(enemy,player.position);
      }else if(flankRoll<this.game.difficulty.flankChance){
        enemy.tactic="flank";
        enemy.tacticalTarget=this.findFlankPosition(enemy,player.position);
      }else if(enemy.config.ranged){
        enemy.tactic="suppress";
      }
      if(enemy.tacticalTarget)this.reserve(enemy,enemy.tacticalTarget);
    }
  }

  reserve(enemy,position){this.reservations.set(`${worldToCell(position.x)},${worldToCell(position.z)}`,enemy.id)}

  findFlankPosition(enemy,player){
    const away=new THREE.Vector3(enemy.position.x-player.x,0,enemy.position.z-player.z);
    if(away.lengthSq()<.01)away.set(1,0,0);
    away.normalize();
    const side=enemy.id%2?1:-1,perpendicular=new THREE.Vector3(-away.z*side,0,away.x*side),distance=Math.max(3.5,enemy.config.preferredRange*.75);
    return this.findOpenNear(player.clone().addScaledVector(perpendicular,distance).addScaledVector(away,2),enemy);
  }

  findRetreatPosition(enemy,player){
    const away=new THREE.Vector3(enemy.position.x-player.x,0,enemy.position.z-player.z);
    if(away.lengthSq()<.01)away.set(1,0,0);
    return this.findOpenNear(enemy.position.clone().addScaledVector(away.normalize(),5.5),enemy);
  }

  findCoverPosition(enemy,player){
    const cx=worldToCell(enemy.position.x),cz=worldToCell(enemy.position.z);
    let best=null,bestScore=Infinity;
    for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
      const x=cx+dx,z=cz+dz,key=`${x},${z}`;
      if(this.game.level.isSolidCell(x,z)||(this.reservations.has(key)&&this.reservations.get(key)!==enemy.id))continue;
      const point=new THREE.Vector3(cellCenter(x),enemy.position.y,cellCenter(z));
      if(this.game.level.hasLineOfSight(point,player))continue;
      const hasPeek=[[1,0],[-1,0],[0,1],[0,-1]].some(([ox,oz])=>!this.game.level.isSolidCell(x+ox,z+oz)&&this.game.level.hasLineOfSight(new THREE.Vector3(cellCenter(x+ox),enemy.position.y,cellCenter(z+oz)),player));
      if(!hasPeek)continue;
      const score=distance2D(enemy.position,point)+Math.abs(distance2D(point,player)-enemy.config.preferredRange)*.25;
      if(score<bestScore){best=point;bestScore=score}
    }
    return best;
  }

  findOpenNear(position,enemy){
    const cx=worldToCell(position.x),cz=worldToCell(position.z);
    for(let radius=0;radius<=3;radius++)for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      if(radius&&Math.abs(dx)!==radius&&Math.abs(dz)!==radius)continue;
      const x=cx+dx,z=cz+dz,key=`${x},${z}`;
      if(this.game.level.isSolidCell(x,z)||(this.reservations.has(key)&&this.reservations.get(key)!==enemy.id))continue;
      return new THREE.Vector3(cellCenter(x),enemy.position.y,cellCenter(z));
    }
    return enemy.position.clone();
  }

  raycast(origin,direction,maxDistance){
    let best=null;
    const test=(enemy,center,radius,hitZone,surface)=>{
      const distance=segmentSphere(origin,direction,center,radius,maxDistance);
      if(distance!=null&&(!best||distance<best.distance-.015||(hitZone==="weak"&&Math.abs(distance-best.distance)<.08)))best={enemy,distance,point:origin.clone().addScaledVector(direction,distance),hitZone,surface};
    };
    for(const enemy of this.items){
      if(!enemy.alive)continue;
      const surface=enemy.type==="drone"?"armor":"flesh",body=enemy.position.clone();
      if(enemy.type==="heavy")body.y+=.35;
      test(enemy,body,enemy.radius*(enemy.type==="heavy"?1.2:1),"body",surface);
      const weak=enemy.position.clone();
      if(enemy.type==="drone")weak.add(new THREE.Vector3(0,0,-.43).applyAxisAngle(new THREE.Vector3(0,1,0),enemy.mesh.rotation.y));
      else if(enemy.type==="crawler"){weak.y+=.12;weak.add(new THREE.Vector3(0,0,-.45).applyAxisAngle(new THREE.Vector3(0,1,0),enemy.mesh.rotation.y))}
      else weak.y+=.83;
      test(enemy,weak,enemy.type==="heavy"?.3:enemy.type==="drone"?.2:.24,"weak",surface);
    }
    return best;
  }

  separation(enemy){
    const result=new THREE.Vector3();
    for(const other of this.items){
      if(other===enemy||!other.alive)continue;
      const minimum=enemy.radius+other.radius+.48,d=distance2D(enemy.position,other.position);
      if(d>0&&d<minimum)result.add(new THREE.Vector3(enemy.position.x-other.position.x,0,enemy.position.z-other.position.z).normalize().multiplyScalar((1-d/minimum)*1.35));
    }
    return result;
  }

  findPath(start,target,enemy=null){
    const sx=worldToCell(start.x),sz=worldToCell(start.z),tx=worldToCell(target.x),tz=worldToCell(target.z),key=(x,z)=>`${x},${z}`,open=[{x:sx,z:sz,g:0,f:0}],came=new Map(),cost=new Map([[key(sx,sz),0]]),dirs=[[1,0],[-1,0],[0,1],[0,-1]],limit=350;
    let iterations=0,found=null;
    while(open.length&&iterations++<limit){
      open.sort((a,b)=>a.f-b.f);
      const current=open.shift();
      if(current.x===tx&&current.z===tz){found=current;break}
      for(const [dx,dz] of dirs){
        const x=current.x+dx,z=current.z+dz,k=key(x,z);
        if(this.game.level.isSolidCell(x,z))continue;
        const reservationPenalty=this.reservations.has(k)&&this.reservations.get(k)!==enemy?.id?4:0,g=current.g+1+reservationPenalty;
        if(g<(cost.get(k)??Infinity)){cost.set(k,g);came.set(k,current);open.push({x,z,g,f:g+Math.abs(tx-x)+Math.abs(tz-z)})}
      }
    }
    if(!found)return[target.clone()];
    const cells=[];
    let c=found;
    while(c&&!(c.x===sx&&c.z===sz)){cells.push(new THREE.Vector3(cellCenter(c.x),0,cellCenter(c.z)));c=came.get(key(c.x,c.z))}
    return cells.reverse().slice(0,18);
  }

  onEnemyKilled(enemy){if(this.game.level.powerOn&&this.game.level.finalWaveSpawned&&this.items.every(e=>!e.alive)){this.game.level.exitActive=true;this.game.hud.notify("CONTAINMENT CLEARED — EXTRACTION OPEN");this.game.setObjective("Reach the extraction elevator")}}

  spawnWave(){
    const wave=[[24,18,"crawler"],[27,18,"crawler"],[26,12,"drone"],[20,4,"heavy"]],spawned=[];
    for(const s of wave){const enemy=new Enemy(this,[s[0],s[1]],s[2]);this.items.push(enemy);spawned.push(enemy)}
    this.game.level.finalWaveSpawned=true;
    this.game.stats.totalEnemies=this.items.length;
    for(const enemy of spawned)enemy.receiveContact(this.game.player.position,null,true);
  }

  clear(){for(const enemy of this.items)this.game.level.group.remove(enemy.mesh);this.items.length=0;this.soundEvents.length=0;this.reservations.clear()}
}
