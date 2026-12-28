import * as THREE from "three";
import { PLAYER } from "../data/playerConfig.js";
import { TILE } from "../data/worldConfig.js";
import { clamp,damp } from "../shared/math.js";
import { ReserveShield } from "./ReserveShield.js";
import { Gait } from "./Gait.js";
export class Player{
  constructor(game,spawn){this.game=game;this.camera=game.camera;this.radius=PLAYER.radius;this.position=new THREE.Vector3(spawn[0]*TILE+TILE/2,PLAYER.height,spawn[1]*TILE+TILE/2);this.velocity=new THREE.Vector3();this.shield=new ReserveShield();this.yaw=game.level.data.playerYaw ?? 0;this.pitch=0;this.health=PLAYER.maxHealth;this.maxHealth=PLAYER.maxHealth;this.armor=0;this.keys=new Set();this.dead=false;this.damageCooldown=0;this.gait=new Gait();this.recoil=0;this.shake=0;this.syncCamera()}
  update(dt,input){if(this.dead)return;
    this.shield.update(dt);
    if(input.consume("KeyQ")) {
      if(this.shield.activate(this.game.kit.has("shield") ? 7 : 5)) this.game.audio.tone("shield");
      else if(!this.shield.charges && !this.shield.remaining) this.game.hud.notify("NO SHIELD CHARGE AVAILABLE");
    }
    this.damageCooldown=Math.max(0,this.damageCooldown-dt);const sensitivity=this.game.settings.sensitivity*.00165/this.camera.zoom;this.yaw-=input.mouse.dx*sensitivity;this.pitch=clamp(this.pitch-input.mouse.dy*sensitivity,-1.46,1.46);const forward=(input.isDown("KeyW","ArrowUp")?1:0)-(input.isDown("KeyS","ArrowDown")?1:0),side=(input.isDown("KeyD")?1:0)-(input.isDown("KeyA")?1:0),moving=Math.abs(forward)+Math.abs(side)>0,sprint=input.isDown("ShiftLeft","ShiftRight"),speed=(sprint?PLAYER.sprintSpeed*(this.game.kit.has("stride")?1.12:1):PLAYER.walkSpeed)*(1-.32*(this.game.level.mission?.water || 0)),desired=new THREE.Vector3();if(moving){desired.set(-Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side,0,-Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side).normalize().multiplyScalar(speed)}this.velocity.x=damp(this.velocity.x,desired.x,moving?PLAYER.acceleration/5:PLAYER.friction/5,dt);this.velocity.z=damp(this.velocity.z,desired.z,moving?PLAYER.acceleration/5:PLAYER.friction/5,dt);
    const next = this.game.level.collision.moveCircle(this.position, new THREE.Vector3(this.velocity.x*dt,0,this.velocity.z*dt), this.radius);
    const distance = Math.hypot(next.x - this.position.x, next.z - this.position.z);
    this.position.x = next.x;
    this.position.z = next.z;
    const floor = this.game.level.floorHeight(this.position.x,this.position.z);
    this.position.y = damp(this.position.y, PLAYER.height+floor, 15, dt);
    if (this.gait.advance(distance,dt)) this.game.audio.tone("step");
    this.recoil=damp(this.recoil,0,12,dt);this.shake=damp(this.shake,0,9,dt);this.syncCamera();if(input.consume("KeyF"))this.game.toggleFlashlight();if(input.consume("KeyM"))this.game.hud.toggleMinimap();if(input.consume("Space")||input.consume("KeyE"))this.game.level.interact(this)}
  get lastStep() { return this.gait.steps; }
  syncCamera(){const bob=this.game.settings.bob?this.gait.rise:0,shake=this.game.settings.shake?this.shake:0;this.camera.position.copy(this.position);this.camera.position.y+=bob+(Math.random()-.5)*shake*.06;this.camera.rotation.order="YXZ";this.camera.rotation.set(this.pitch+this.recoil*.025+(Math.random()-.5)*shake*.018,this.yaw,(Math.random()-.5)*shake*.012)}
  takeDamage(amount,source,eventId=null){return this.game.damage.player(amount,{source,eventId:eventId||this.game.damage.createId("player"),point:this.position})}
  receiveDamage(amount,source){if(this.dead||amount<=0||this.damageCooldown>0)return;const absorbed=Math.min(this.armor,amount*(this.game.kit.has("plates") ? .65 : PLAYER.armorAbsorption));this.armor=Math.max(0,this.armor-absorbed);const healthDamage=Math.max(1,amount-absorbed);this.health=Math.max(0,this.health-healthDamage);this.game.stats.damageReceived+=Math.round(healthDamage);this.damageCooldown=.12;this.shake=Math.min(2,this.shake+amount/25);this.game.hud.damageFlash(amount,source);this.game.audio.tone("hurt");if(this.health<=0){this.dead=true;this.game.gameOver()}}
  heal(amount){if(this.health>=this.maxHealth)return false;this.health=Math.min(this.maxHealth,this.health+amount*(this.game.kit.has("medic")?1.25:1));return true}
  addArmor(amount){if(this.armor>=100)return false;this.armor=Math.min(100,this.armor+amount);return true}
  addRecoil(value){this.recoil=Math.min(2,this.recoil+value)}
  serialize(){return{position:this.position.toArray(),velocity:this.velocity.toArray(),yaw:this.yaw,pitch:this.pitch,health:this.health,armor:this.armor,shield:this.shield.serialize(),keys:[...this.keys]}}
  restore(state={}){this.gait=new Gait();if(state.position)this.position.fromArray(state.position);if(state.velocity)this.velocity.fromArray(state.velocity);this.yaw=state.yaw||0;this.pitch=state.pitch||0;this.health=state.health??this.maxHealth;this.shield.restore(state.shield);this.armor=state.armor||0;this.keys=new Set(state.keys||[]);this.dead=false;this.damageCooldown=0;this.syncCamera()}
}
