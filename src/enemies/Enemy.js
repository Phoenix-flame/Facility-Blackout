import * as THREE from "three";
import { ENEMY_TYPES } from "../data/enemyConfig.js";
import { TILE } from "../data/worldConfig.js";
import { damp,distance2D } from "../shared/math.js";

export class Enemy{
  constructor(manager,spawn,type){
    this.manager=manager;
    this.game=manager.game;
    this.id=manager.nextEnemyId++;
    this.type=type;
    this.config={...ENEMY_TYPES[type]};
    const difficulty=this.game.difficulty;
    this.maxHealth=this.config.health*difficulty.health;
    this.health=this.maxHealth;
    this.radius=this.config.radius;
    this.position=new THREE.Vector3(spawn[0]*TILE+TILE/2,type==="drone"?1.35:.65,spawn[1]*TILE+TILE/2);
    this.velocity=new THREE.Vector3();
    this.knockback=new THREE.Vector3();
    this.state="idle";
    this.stateTime=0;
    this.attackCooldown=Math.random();
    this.path=[];
    this.pathTimer=0;
    this.searchWaypointTimer=0;
    this.lastKnown=null;
    this.lastSoundId=0;
    this.shareCooldown=0;
    this.flashTimer=0;
    this.hurtDuration=.18;
    this.alive=true;
    this.alerted=false;
    this.tactic="pressure";
    this.tacticalTarget=null;
    this.lastHitCritical=false;
    this.makeMesh();
    this.mesh.position.copy(this.position);
    this.game.level.group.add(this.mesh);
  }

  makeMesh(){
    const cfg=this.config,group=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:cfg.color,roughness:.75,emissive:new THREE.Color(cfg.color).multiplyScalar(.08)});
    if(this.type==="crawler"){
      const body=new THREE.Mesh(new THREE.SphereGeometry(.5,7,5),mat),head=new THREE.Mesh(new THREE.SphereGeometry(.28,6,4),mat);
      body.scale.set(1.2,.55,1.4);head.position.set(0,.12,-.5);group.add(body,head);
      for(const x of[-.42,.42])for(const z of[-.25,.3]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.09,.08,.62),mat);leg.position.set(x,-.12,z);leg.rotation.y=x*z>0?.45:-.45;group.add(leg)}
    }else if(this.type==="drone"){
      const body=new THREE.Mesh(new THREE.OctahedronGeometry(.52,0),mat),eye=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.08),new THREE.MeshBasicMaterial({color:0x80ffff}));
      eye.position.z=-.48;group.add(body,eye);
      for(const x of[-.62,.62]){const fin=new THREE.Mesh(new THREE.BoxGeometry(.45,.08,.22),mat);fin.position.x=x;group.add(fin)}
    }else{
      const body=new THREE.Mesh(new THREE.BoxGeometry(.92,1.25,.64),mat),head=new THREE.Mesh(new THREE.DodecahedronGeometry(.38,0),mat);
      head.position.set(0,.86,-.06);group.add(body,head);
      for(const x of[-.58,.58]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.28,1.15,.3),mat);arm.position.set(x,.08,0);group.add(arm)}
    }
    this.mesh=group;
    this.baseColor=new THREE.Color(cfg.color);
  }

  setState(state){
    if(this.state===state)return;
    this.state=state;
    this.stateTime=0;
    if(["investigate","chase","flank","retreat"].includes(state)){this.path=[];this.pathTimer=0}
  }

  receiveContact(position,source=null,force=false){
    if(!this.alive)return;
    this.alerted=true;
    this.lastKnown=position.clone();
    if(force)this.setState("chase");
    else if(["idle","search","investigate"].includes(this.state))this.setState("suspicious");
  }

  hear(sound){
    this.lastSoundId=Math.max(this.lastSoundId,sound.id);
    this.lastKnown=sound.position.clone();
    this.alerted=true;
    if(["idle","search","investigate"].includes(this.state))this.setState("suspicious");
  }

  update(dt,time){
    if(!this.alive){this.updateDeath(dt);return}
    this.stateTime+=dt;
    this.attackCooldown-=dt;
    this.pathTimer-=dt;
    this.searchWaypointTimer-=dt;
    this.shareCooldown-=dt;
    this.updateFlash(dt);
    this.applyKnockback(dt);

    const player=this.game.player,dist=distance2D(this.position,player.position),visible=!player.dead&&dist<this.config.detect&&this.game.level.hasLineOfSight(this.position,player.position),heard=this.manager.heardSound(this);
    if(heard)this.hear(heard);
    if(visible){
      this.alerted=true;
      this.lastKnown=player.position.clone();
      if(this.shareCooldown<=0){this.manager.reportContact(this,player.position);this.shareCooldown=.65/this.game.difficulty.coordination}
      if(!["hurt","attack","flank","retreat"].includes(this.state))this.chooseCombatState(dist);
    }else if(this.state==="chase")this.setState(this.config.ranged?"suppress":"investigate");

    switch(this.state){
      case"idle":this.idle(dt,time);break;
      case"suspicious":this.velocity.multiplyScalar(Math.max(0,1-dt*8));if(this.stateTime>this.game.difficulty.reaction*.5)this.setState("investigate");break;
      case"investigate":this.investigate(dt);break;
      case"chase":this.chase(dt,dist,visible);break;
      case"flank":this.flank(dt,visible,dist);break;
      case"retreat":this.retreat(dt,visible,dist);break;
      case"suppress":this.suppress(visible);break;
      case"search":this.search(dt);break;
      case"attack":this.attack(dist,visible);break;
      case"hurt":if(this.stateTime>this.hurtDuration)this.chooseCombatState(dist,visible);break;
    }
    this.animate(time);
    this.mesh.position.copy(this.position);
  }

  updateFlash(dt){
    if(this.flashTimer<=0)return;
    this.flashTimer=Math.max(0,this.flashTimer-dt);
    if(this.flashTimer===0)this.mesh.traverse(object=>{if(object.material?.emissive)object.material.emissive.copy(this.baseColor).multiplyScalar(.08)});
  }

  applyKnockback(dt){
    if(this.knockback.lengthSq()<.0025)return;
    const next=this.game.level.collision.moveCircle(this.position,this.knockback.clone().multiplyScalar(dt),this.radius);
    this.position.x=next.x;this.position.z=next.z;
    this.knockback.x=damp(this.knockback.x,0,8,dt);this.knockback.z=damp(this.knockback.z,0,8,dt);
  }

  chooseCombatState(dist,visible=true){
    if(!this.alerted){this.setState("idle");return}
    if(!visible){this.setState(this.lastKnown?"investigate":"search");return}
    if(this.tactic==="retreat"&&this.tacticalTarget){this.setState("retreat");return}
    if(this.tactic==="flank"&&this.tacticalTarget){this.setState("flank");return}
    if(dist<=this.config.attackRange)this.setState("attack");
    else this.setState("chase");
  }

  idle(dt,time){
    this.velocity.multiplyScalar(Math.max(0,1-dt*5));
    this.mesh.rotation.y+=Math.sin(time*.7+this.position.x)*dt*.2;
    if(this.stateTime>3&&Math.random()<dt*.06){this.lastKnown=this.position.clone().add(new THREE.Vector3((Math.random()-.5)*5,0,(Math.random()-.5)*5));this.setState("investigate")}
  }

  investigate(dt){
    if(!this.lastKnown){this.setState("search");return}
    if(this.moveToward(dt,this.lastKnown,.72)){this.searchWaypointTimer=0;this.setState("search")}
  }

  chase(dt,dist,visible){
    if(!visible){this.setState(this.config.ranged?"suppress":"investigate");return}
    if(this.tactic==="retreat"&&this.tacticalTarget){this.setState("retreat");return}
    if(this.tactic==="flank"&&this.tacticalTarget){this.setState("flank");return}
    this.moveToward(dt,this.game.player.position,1);
    if(dist<=this.config.attackRange)this.setState("attack");
  }

  flank(dt,visible,dist){
    if(!this.tacticalTarget){this.setState("chase");return}
    const reached=this.moveToward(dt,this.tacticalTarget,.92);
    if(reached||this.stateTime>4){this.tactic="pressure";this.setState(visible&&dist<=this.config.attackRange?"attack":visible?"chase":"investigate")}
  }

  retreat(dt,visible,dist){
    if(!this.tacticalTarget){this.setState("chase");return}
    const reached=this.moveToward(dt,this.tacticalTarget,.88);
    if(visible&&this.config.ranged&&this.attackCooldown<=0)this.fireRanged(this.game.player.position,true,1.35);
    if(reached||this.stateTime>3.5){this.tactic="suppress";this.setState(visible?"attack":"search")}
  }

  suppress(visible){
    if(visible){this.setState("attack");return}
    if(!this.config.ranged||!this.lastKnown||this.stateTime>1.8){this.setState("investigate");return}
    this.mesh.rotation.y=Math.atan2(this.lastKnown.x-this.position.x,this.lastKnown.z-this.position.z);
    if(this.attackCooldown<=0)this.fireRanged(this.lastKnown,false,2.1);
  }

  search(dt){
    if(this.stateTime>this.game.difficulty.searchTime){this.alerted=false;this.lastKnown=null;this.setState("idle");return}
    if(this.searchWaypointTimer<=0){const origin=this.lastKnown||this.position;this.tacticalTarget=this.manager.findOpenNear(origin.clone().add(new THREE.Vector3((Math.random()-.5)*7,0,(Math.random()-.5)*7)),this);this.searchWaypointTimer=1.2+Math.random()*1.5;this.path=[]}
    if(this.tacticalTarget)this.moveToward(dt,this.tacticalTarget,.58);
  }

  moveToward(dt,target,speedFactor=1){
    if(!target)return true;
    if(this.pathTimer<=0||!this.path.length){this.path=this.manager.findPath(this.position,target,this);this.pathTimer=.55+Math.random()*.3}
    let waypoint=this.path[0]||target;
    if(distance2D(this.position,waypoint)<.45){this.path.shift();waypoint=this.path[0]||target}
    const dir=new THREE.Vector3(waypoint.x-this.position.x,0,waypoint.z-this.position.z);
    if(dir.lengthSq()>.02){
      dir.normalize();
      if(this.type==="drone")dir.add(new THREE.Vector3(Math.sin(this.stateTime*2.1)*.16,0,Math.cos(this.stateTime*2.1)*.16)).normalize();
      dir.add(this.manager.separation(this).multiplyScalar(.9)).normalize();
      const desired=dir.multiplyScalar(this.config.speed*speedFactor);
      this.velocity.x=damp(this.velocity.x,desired.x,7,dt);this.velocity.z=damp(this.velocity.z,desired.z,7,dt);
      const next=this.game.level.collision.moveCircle(this.position,this.velocity.clone().multiplyScalar(dt),this.radius);
      this.position.x=next.x;this.position.z=next.z;
      this.mesh.rotation.y=Math.atan2(this.velocity.x,this.velocity.z);
    }
    return distance2D(this.position,target)<.7;
  }

  attack(dist,visible){
    const player=this.game.player;
    if(!visible||dist>this.config.attackRange*1.3){this.setState(this.config.ranged?"suppress":"investigate");return}
    if(this.config.ranged&&dist<this.config.preferredRange*.52&&this.tacticalTarget){this.setState("retreat");return}
    this.mesh.rotation.y=Math.atan2(player.position.x-this.position.x,player.position.z-this.position.z);
    if(this.attackCooldown>0)return;
    if(this.config.ranged)this.fireRanged(player.position,true,1);
    else{this.attackCooldown=this.config.cooldown/this.game.difficulty.rate;player.takeDamage(this.config.damage*this.game.difficulty.damage,this.position);this.game.audio.tone("enemy")}
  }

  fireRanged(target,visible=true,spreadScale=1){
    this.attackCooldown=this.config.cooldown/this.game.difficulty.rate;
    const origin=this.position.clone();origin.y=1.25;
    const aim=target.clone();
    if(visible)aim.addScaledVector(this.game.player.velocity,.08*this.game.difficulty.accuracy);
    const dir=aim.sub(origin).normalize(),spread=.08*spreadScale/this.game.difficulty.accuracy;
    dir.x+=(Math.random()-.5)*spread;dir.y+=(Math.random()-.5)*spread*.35;dir.z+=(Math.random()-.5)*spread;
    this.game.projectiles.spawn(origin,dir.normalize().multiplyScalar(8.5),this.config.damage*this.game.difficulty.damage);
    this.game.audio.tone("enemy");
    this.manager.emitSound(this.position,10,.7,"enemy-fire");
  }

  damageMultiplier(hitZone){
    if(hitZone!=="weak")return 1;
    return this.type==="drone"?2.25:this.type==="heavy"?1.75:2;
  }

  takeDamage(amount,source,direction=null,hitZone="body",alreadyScaled=false){
    if(!this.alive)return 0;
    const damage=alreadyScaled?amount:amount*this.damageMultiplier(hitZone),critical=hitZone==="weak";
    this.health-=damage;
    this.lastHitCritical=critical;
    this.receiveContact(source,null,true);
    if(direction){const push=direction.clone();push.y=0;if(push.lengthSq())this.knockback.addScaledVector(push.normalize(),Math.min(5.5,damage/(this.config.mass*7)))}
    this.hurtDuration=critical?.34:(damage>=this.config.stagger?.28:.14);
    this.setState("hurt");
    this.flashTimer=.09;
    this.mesh.traverse(object=>{if(object.material?.emissive)object.material.emissive.set(critical?0xffb35b:0xffffff)});
    if(this.health<=0)this.die();
    return damage;
  }

  die(){
    if(!this.alive)return;
    this.alive=false;
    this.setState("dead");
    this.game.stats.enemiesDefeated++;
    this.game.stats.score+=this.config.score+(this.lastHitCritical?75:0);
    this.game.audio.tone("enemy");
    this.game.particles.burst(this.position,this.type==="drone"?0x66eaff:0xb83228,14,4);
    if(this.type==="heavy"||this.lastHitCritical)this.game.triggerSlowMotion(this.type==="heavy"?.16:.08,.38);
    this.manager.onEnemyKilled(this);
  }

  updateDeath(dt){
    this.stateTime+=dt;
    this.mesh.rotation.z=Math.min(Math.PI/2,this.stateTime*2.5);
    this.mesh.position.y=Math.max(.12,this.position.y-this.stateTime*.55);
    this.mesh.scale.multiplyScalar(Math.max(.96,1-dt*.3));
  }

  animate(time){
    const moving=["chase","investigate","flank","retreat","search"].includes(this.state),pulse=this.state==="attack"||this.state==="suppress"?Math.sin(this.stateTime*14)*.12:0;
    this.mesh.scale.y=1+(moving?Math.sin(time*10+this.position.x)*.08:Math.sin(time*2)*.025)+pulse;
    this.mesh.rotation.x=this.state==="hurt"?Math.sin(this.stateTime*35)*.12:0;
    if(this.type==="drone")this.position.y=1.35+Math.sin(time*3+this.position.x)*.18;
  }
}
