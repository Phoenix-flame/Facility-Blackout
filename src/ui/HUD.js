import { TILE } from "../data/worldConfig.js";
import { CAMPAIGN } from "../data/campaign.js";
import { clamp } from "../shared/math.js";
import { BUILD_VERSION, BUILD_ID } from "../data/buildInfo.js";
export class HUD{
  constructor(game){this.game=game;this.portrait=document.querySelector("#portrait");this.root=document.querySelector("#hud");this.shieldStatus=document.querySelector("#shield-status");this.shieldField=document.querySelector("#shield-field");this.health=document.querySelector("#health");this.armor=document.querySelector("#armor");this.mag=document.querySelector("#magazine");this.reserve=document.querySelector("#reserve");this.weapon=document.querySelector("#weapon-name");this.weaponState=document.querySelector("#weapon-state");this.crosshair=document.querySelector("#crosshair");this.marker=document.querySelector("#hit-marker");this.objective=document.querySelector("#objective-text");this.zoneName=document.querySelector("#zone-name");this.objectiveProgress=document.querySelector("#objective-progress");this.interaction=document.querySelector("#interaction");this.notices=document.querySelector("#notification-stack");this.flash=document.querySelector("#damage-flash");this.direction=document.querySelector("#damage-direction");this.key=document.querySelector("#key-slot");this.debug=document.querySelector("#debug-panel");this.minimapWrap=document.querySelector("#minimap-wrap");this.minimap=document.querySelector("#minimap");this.mapCtx=this.minimap.getContext("2d");this.fps=60;this.flashAmount=0;this.directionAmount=0;this.minimapVisible=false}
  show(value){this.root.classList.toggle("hidden",!value)}
  update(dt){const p=this.game.player,w=this.game.weapons;this.updateShield(p.shield);this.health.textContent=Math.ceil(p.health);this.armor.textContent=Math.ceil(p.armor);this.mag.textContent=w.magazines[w.index];this.reserve.textContent=w.reserve[w.current.ammo]||0;this.weapon.textContent=w.current.name;this.zoneName.textContent=this.game.level.zoneManager.zoneAtPosition(p.position).name;this.updateWeapon(w);this.key.classList.toggle("active",p.keys.has("red"));this.interaction.textContent=this.game.level.interactionLabel(p);this.interaction.style.opacity=this.interaction.textContent?"1":"0";this.flashAmount=Math.max(0,this.flashAmount-dt*2.8);this.flash.style.opacity=this.flashAmount;this.directionAmount=Math.max(0,this.directionAmount-dt*1.4);this.direction.style.opacity=this.directionAmount;this.fps=this.fps*.92+(1/dt)*.08;if(this.minimapVisible)this.drawMinimap();if(this.game.debugMode||this.game.settings.showFps)this.updateDebug()}
  updateWeapon(w) {
    const gap = Math.round(2 + 120 * w.spread + 7 * w.flash + 3 * (1 - w.focus));
    this.crosshair.style.setProperty("--gap", gap + "px");
    this.marker.style.opacity = Math.min(1, w.hitTimer * 12);
    this.marker.style.color = w.shotHit === 3 ? "#ff6552" : w.shotHit === 2 ? "#ffcf57" : "#ffffff";

    const loading = w.reloadTimer > 0;
    const energy = w.current.id === "energy";
    this.weaponState.classList.toggle("hidden", !loading && !energy);
    if (!loading && !energy) return;
    const value = loading ? w.reloadProgress * 100 : w.charge ? w.charge * 100 : w.heat;
    const label = loading ? "RELOAD" : w.overheated ? "OVERHEAT" : w.charge ? "CHARGE" : "HEAT";
    this.weaponState.querySelector("i").style.width = `${value}%`;
    this.weaponState.querySelector("b").textContent = `${label} ${Math.round(value)}%`;
    this.weaponState.classList.toggle("overheat", !loading && (w.overheated || w.heat > 75));
  }

  updateKit() {
    const points = this.game.kit.points;
    const count = this.game.level.pickups.filter(p => p.find && this.game.kit.finds.has(p.type)).length;
    document.querySelector("#kit-hint").textContent = "[J] FIELD KIT" + (points ? " • " + points + " PT" : "") + " • FINDS " + count + "/3";
  }

  setChapter(index, data) {
    this.root.querySelector("#objective small").textContent = this.game.solo ? "STANDALONE MISSION" : `CHAPTER ${index + 1} / ${CAMPAIGN.length}`;
    this.minimapWrap.querySelector("small").textContent = data.mission
      ? { upload:"L / R  •  T SEND", rescue:"O  TANK • A / B  WARDS", drain:"W / E  PUMPS", chord:"A / B / C  RESONATORS", relay:"K  CORE" }[data.mission.type] + "    ↑  EXIT"
      : "K KEY • T POWER • ◇ GRID";
    this.key.querySelector("small").textContent = data.mission ? "CHAPTER" : "RED KEY";
    this.key.querySelector("span").textContent = data.mission ? "0" + (index + 1) : "◆";
    this.key.classList.toggle("chapter", !!data.mission);
  }

  updateShield(shield) {
    const active = shield.remaining > 0;
    const health = this.game.player.health;
    this.portrait.classList.toggle("damaged", health <= 50);
    this.portrait.classList.toggle("critical", health <= 25);
    this.portrait.classList.toggle("shielded", active);
    this.portrait.classList.toggle("hurt", this.flashAmount > .15);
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
  notify(text,duration=2900){const n=document.createElement("div");n.className="notice";n.textContent=text;this.notices.appendChild(n);setTimeout(()=>n.remove(),duration)}
  damageFlash(amount,source){this.flashAmount=clamp(.18+amount/90,.18,.8);this.directionAmount=1;if(source){const dx=source.x-this.game.player.position.x,dz=source.z-this.game.player.position.z,angle=Math.atan2(dx,dz)-this.game.player.yaw;this.direction.style.transform=`rotate(${angle}rad)`}}
  toggleMinimap(){this.minimapVisible=!this.minimapVisible;this.minimapWrap.classList.toggle("hidden",!this.minimapVisible)}
  drawMinimap() {
    const ctx = this.mapCtx, level = this.game.level, data = level.data;
    const scale = Math.min(this.minimap.width / data.size.width, this.minimap.height / data.size.height);
    ctx.fillStyle = "#020806";
    ctx.fillRect(0, 0, this.minimap.width, this.minimap.height);
    ctx.save();
    ctx.translate((this.minimap.width - data.size.width * scale) / 2, (this.minimap.height - data.size.height * scale) / 2);
    for (const zone of data.zones) {
      ctx.fillStyle = "#" + zone.palette.floor.toString(16).padStart(6,"0");
      ctx.globalAlpha = level.zoneManager.isZoneActive(zone.id) ? .8 : .32;
      const { min, max } = zone.bounds;
      ctx.fillRect(min[0]*scale, min[1]*scale, (max[0]-min[0]+1)*scale, (max[1]-min[1]+1)*scale);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#718a85";
    for (const [x,z] of data.walls) ctx.fillRect(x*scale, z*scale, scale, scale);
    for (const door of level.doors) {
      ctx.fillStyle = door.oneWay ? "#4fcad0" : door.key ? "#b72d28" : "#9e733a";
      ctx.fillRect(door.cell[0]*scale, door.cell[1]*scale, scale, scale);
    }
    this.drawBreakers(ctx, scale);
    for (const pickup of level.pickups) {
      if (!pickup.active || !pickup.find) continue;
      const [x,z] = pickup.cell;
      ctx.fillStyle = pickup.find.module ? "#ffcb43" : "#ec8bff";
      ctx.fillRect((x+.5)*scale-2,(z+.5)*scale-2,4,4);
    }
    ctx.fillStyle = "#ff4a41";
    for (const enemy of this.game.enemies.items) {
      if (enemy.alive && level.zoneManager.isPositionVisible(enemy.position)) {
        ctx.fillRect(enemy.position.x/TILE*scale-1, enemy.position.z/TILE*scale-1, 3, 3);
      }
    }
    {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 11px monospace";
      const label = ([x,z], text, color) => {
        ctx.fillStyle = "#071422";
        ctx.fillRect((x+.5)*scale-6, (z+.5)*scale-6, 12, 12);
        ctx.fillStyle = color;
        ctx.fillText(text, (x+.5)*scale, (z+.5)*scale);
      };
      if (!level.mission) {
        const key = level.pickups.find(p => p.type === "red-key");
        if (key?.active) label(key.cell,"K","#ff746d");
        label(data.switch.cell,"T",level.powerOn ? "#78ffb4" : "#ffcd76");
      }
      for (const station of data.mission?.stations ?? []) {
        label(station.cell, station.id, level.mission.completed.includes(station.id) ? "#78ffb4" : "#ffcd76");
      }
      label(data.exit.cell, "↑", level.exitActive ? "#78ffb4" : "#ff746d");
    }
    const player = this.game.player;
    ctx.translate(player.position.x/TILE*scale, player.position.z/TILE*scale);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = "#adff62";
    ctx.beginPath();
    ctx.moveTo(0,-5);
    ctx.lineTo(3,3);
    ctx.lineTo(-3,3);
    ctx.fill();
    ctx.restore();
  }

  updateDebug(){const p=this.game.player,cell=`${Math.floor(p.position.x/TILE)}, ${Math.floor(p.position.z/TILE)}`,states={};for(const e of this.game.enemies.items)states[e.state]=(states[e.state]||0)+1;this.debug.textContent=`BUILD ${BUILD_VERSION} ${BUILD_ID}\nFPS ${this.fps.toFixed(0)}\nPOS ${p.position.x.toFixed(1)} ${p.position.z.toFixed(1)}\nCELL ${cell}\nENEMY ${Object.entries(states).map(v=>v.join(":"))}\nPROJECTILES ${this.game.projectiles.activeCount}\nPARTICLES ${this.game.particles.activeCount}`;this.debug.classList.remove("hidden")}
}
