import { TILE } from "../data/worldConfig.js";
import { WEAPONS } from "../data/weaponConfig.js";
import { clamp } from "../shared/math.js";
import { BUILD_VERSION, BUILD_ID } from "../data/buildInfo.js";
export class HUD{
  constructor(game){this.game=game;this.root=document.querySelector("#hud");this.shieldStatus=document.querySelector("#shield-status");this.shieldField=document.querySelector("#shield-field");this.health=document.querySelector("#health");this.armor=document.querySelector("#armor");this.mag=document.querySelector("#magazine");this.reserve=document.querySelector("#reserve");this.weapon=document.querySelector("#weapon-name");this.weaponState=document.querySelector("#weapon-state");this.objective=document.querySelector("#objective-text");this.zoneName=document.querySelector("#zone-name");this.objectiveProgress=document.querySelector("#objective-progress");this.interaction=document.querySelector("#interaction");this.notices=document.querySelector("#notification-stack");this.flash=document.querySelector("#damage-flash");this.direction=document.querySelector("#damage-direction");this.key=document.querySelector("#key-slot");this.debug=document.querySelector("#debug-panel");this.minimapWrap=document.querySelector("#minimap-wrap");this.minimap=document.querySelector("#minimap");this.mapCtx=this.minimap.getContext("2d");this.fps=60;this.flashAmount=0;this.directionAmount=0;this.minimapVisible=false}
  show(value){this.root.classList.toggle("hidden",!value)}
  update(dt){const p=this.game.player,w=this.game.weapons;this.updateShield(p.shield);this.health.textContent=Math.ceil(p.health);this.armor.textContent=Math.ceil(p.armor);this.mag.textContent=w.magazines[w.index];this.reserve.textContent=w.reserve[w.current.ammo]||0;this.weapon.textContent=w.current.name;this.zoneName.textContent=this.game.level.zoneManager.zoneAtPosition(p.position).name;const energy=w.current.id==="energy";this.weaponState.classList.toggle("hidden",!energy);if(energy){const value=Math.max(w.heat,w.charge*100);this.weaponState.querySelector("i").style.width=`${value}%`;this.weaponState.querySelector("b").textContent=w.overheated?"OVERHEAT":w.charge>0?`CHARGE ${Math.round(w.charge*100)}%`:`HEAT ${Math.round(w.heat)}%`;this.weaponState.classList.toggle("overheat",w.overheated||w.heat>75)}this.key.classList.toggle("active",p.keys.has("red"));this.interaction.textContent=this.game.level.interactionLabel(p);this.interaction.style.opacity=this.interaction.textContent?"1":"0";this.flashAmount=Math.max(0,this.flashAmount-dt*2.8);this.flash.style.opacity=this.flashAmount;this.directionAmount=Math.max(0,this.directionAmount-dt*1.4);this.direction.style.opacity=this.directionAmount;this.fps=this.fps*.92+(1/dt)*.08;if(this.minimapVisible)this.drawMinimap();if(this.game.debugMode||this.game.settings.showFps)this.updateDebug()}
  updateShield(shield) {
    const active = shield.remaining > 0;
    this.shieldStatus.textContent = active ? `SHIELD ${Math.ceil(shield.remaining)}s` : `[Q] SHIELD ×${shield.charges}`;
    this.shieldStatus.classList.toggle("ready", active || shield.charges > 0);
    this.shieldField.style.opacity = active ? Math.min(1, shield.remaining * 2) : 0;
  }
  drawBreakers(ctx, scale) {
    for (const station of this.game.level.breakers) {
      ctx.save();
      ctx.translate((station.cell[0] + .5) * scale, (station.cell[1] + .5) * scale);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = station.online ? "#70ffe0" : "#10191a";
      ctx.strokeStyle = station.online ? "#70ffe0" : "#ffbc5a";
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.strokeRect(-2.5, -2.5, 5, 5);
      ctx.restore();
    }
  }
  setObjective(text){this.objective.textContent=text}
  setObjectiveProgress(value=null,label=""){const visible=value!==null;this.objectiveProgress.classList.toggle("hidden",!visible);if(!visible)return;this.objectiveProgress.querySelector("i").style.width=`${clamp(value,0,1)*100}%`;this.objectiveProgress.querySelector("b").textContent=label}
  notify(text){const n=document.createElement("div");n.className="notice";n.textContent=text;this.notices.appendChild(n);setTimeout(()=>n.remove(),2900)}
  damageFlash(amount,source){this.flashAmount=clamp(.18+amount/90,.18,.8);this.directionAmount=1;if(source){const dx=source.x-this.game.player.position.x,dz=source.z-this.game.player.position.z,angle=Math.atan2(dx,dz)-this.game.player.yaw;this.direction.style.transform=`rotate(${angle}rad)`}}
  toggleMinimap(){this.minimapVisible=!this.minimapVisible;this.minimapWrap.classList.toggle("hidden",!this.minimapVisible)}
  drawMinimap(){const c=this.mapCtx,d=this.game.level.data,s=6;c.fillStyle="#020806";c.fillRect(0,0,180,132);for(const zone of d.zones){c.fillStyle=`#${zone.palette.floor.toString(16).padStart(6,"0")}`;c.globalAlpha=this.game.level.zoneManager.isZoneActive(zone.id) ? .8 : .32;c.fillRect(zone.bounds.min[0]*s,zone.bounds.min[1]*s,(zone.bounds.max[0]-zone.bounds.min[0]+1)*s,(zone.bounds.max[1]-zone.bounds.min[1]+1)*s)}c.globalAlpha=1;c.fillStyle="#557065";for(const [x,z] of d.walls)c.fillRect(x*s,z*s,s,s);for(const door of this.game.level.doors){c.fillStyle=door.oneWay?"#4fcad0":door.key?"#b72d28":"#9e733a";c.fillRect(door.cell[0]*s,door.cell[1]*s,s,s)}this.drawBreakers(c,s);c.fillStyle="#ff4a41";for(const e of this.game.enemies.items)if(e.alive&&this.game.level.zoneManager.isPositionVisible(e.position))c.fillRect(e.position.x/TILE*s-1,e.position.z/TILE*s-1,3,3);c.save();c.translate(this.game.player.position.x/TILE*s,this.game.player.position.z/TILE*s);c.rotate(-this.game.player.yaw);c.fillStyle="#adff62";c.beginPath();c.moveTo(0,-4);c.lineTo(3,3);c.lineTo(-3,3);c.fill();c.restore()}
  updateDebug(){const p=this.game.player,cell=`${Math.floor(p.position.x/TILE)}, ${Math.floor(p.position.z/TILE)}`,states={};for(const e of this.game.enemies.items)states[e.state]=(states[e.state]||0)+1;this.debug.textContent=`BUILD ${BUILD_VERSION} ${BUILD_ID}\nFPS ${this.fps.toFixed(0)}\nPOS ${p.position.x.toFixed(1)} ${p.position.z.toFixed(1)}\nCELL ${cell}\nENEMY ${Object.entries(states).map(v=>v.join(":"))}\nPROJECTILES ${this.game.projectiles.activeCount}\nPARTICLES ${this.game.particles.activeCount}`;this.debug.classList.remove("hidden")}
}
