import { EnemyDebug } from "./EnemyDebug.js";
import { Minimap } from "./Minimap.js";
import { TILE } from "../data/worldConfig.js";
import { CAMPAIGN } from "../data/campaign.js";
import { clamp } from "../shared/math.js";
import { BUILD_VERSION, BUILD_ID } from "../data/buildInfo.js";
export class HUD{
  constructor(game){this.game=game;this.portrait=document.querySelector("#portrait");this.root=document.querySelector("#hud");this.shieldStatus=document.querySelector("#shield-status");this.shieldField=document.querySelector("#shield-field");this.health=document.querySelector("#health");this.armor=document.querySelector("#armor");this.mag=document.querySelector("#magazine");this.reserve=document.querySelector("#reserve");this.weapon=document.querySelector("#weapon-name");this.weaponState=document.querySelector("#weapon-state");this.crosshair=document.querySelector("#crosshair");this.marker=document.querySelector("#hit-marker");this.objective=document.querySelector("#objective-text");this.distress=document.querySelector("#distress");this.zoneName=document.querySelector("#zone-name");this.objectiveProgress=document.querySelector("#objective-progress");this.interaction=document.querySelector("#interaction");this.notices=document.querySelector("#notification-stack");this.flash=document.querySelector("#damage-flash");this.direction=document.querySelector("#damage-direction");this.key=document.querySelector("#key-slot");this.debug=document.querySelector("#debug-panel");this.minimap=new Minimap(game);this.enemyDebug=new EnemyDebug(game);this.nextDebug=0;this.flashAmount=0;this.directionAmount=0}
  show(value){this.root.classList.toggle("hidden",!value)}
  update(dt){const p=this.game.player,w=this.game.weapons;this.updateShield(p.shield);this.updateDistress();this.health.textContent=Math.ceil(p.health);this.armor.textContent=Math.ceil(p.armor);this.mag.textContent=w.magazines[w.index];this.reserve.textContent=w.reserve[w.current.ammo]||0;this.weapon.textContent=w.current.name;this.zoneName.textContent=this.game.level.zoneManager.zoneAtPosition(p.position).name;this.updateWeapon(w);this.key.classList.toggle("active",p.keys.has("red"));this.interaction.textContent=this.game.level.interactionLabel(p);this.interaction.style.opacity=this.interaction.textContent?"1":"0";this.flashAmount=Math.max(0,this.flashAmount-dt*2.8);this.flash.style.opacity=this.flashAmount;this.directionAmount=Math.max(0,this.directionAmount-dt*1.4);this.direction.style.opacity=this.directionAmount;this.minimap.update(dt);if(this.game.settings.enemyDebug)this.enemyDebug.update();if(this.game.debugMode||this.game.settings.showFps)this.updateDebug()}
  syncSettings() {
    this.minimap.sync();
    this.enemyDebug.sync();
  }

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
    const {mode,date} = this.game.run;
    const chapter = `CHAPTER ${index + 1} / ${CAMPAIGN.length}`;
    const headings = {
      survival:"SURVIVAL • LAST WARD", daily:"DAILY • "+date,
      solo:"STANDALONE MISSION", plus:"NG+ • "+chapter
    };
    this.root.querySelector("#objective small").textContent = headings[mode] ?? chapter;
    this.enemyDebug.sync();
    const count = data.mission?.stations.length;
    const legends = {
      survival:"CLEAR 3 WAVES",
      upload:count===4 ? "L / R / P • T SEND" : "L / R • T SEND",
      rescue:"O TANK • A / B WARDS",
      drain:count===1 ? "E BYPASS" : "W / E PUMPS",
      chord:"A / B / C RESONATORS", relay:"K CORE"
    };
    this.minimap.setChapter(data.mission ? legends[data.mission.type]+"    ↑ EXIT" : "K KEY • T POWER • ◇ GRID");
    this.key.querySelector("small").textContent = data.mission ? "CHAPTER" : "RED KEY";
    this.key.querySelector("span").textContent = data.mission ? "0" + (index + 1) : "◆";
    this.key.classList.toggle("chapter", !!data.mission);
  }

  updateDistress() {
    const {level,player} = this.game;
    const {rescue,exitActive,exitMesh} = level;
    const leaving = rescue?.target && exitActive && player.position.distanceToSquared(exitMesh.position)<64;
    const label = leaving ? "EXIT NOW • LOSE "+rescue.call.name.toUpperCase() : rescue?.label ?? "";
    if (this.distress.textContent !== label) {
      this.distress.textContent = label;
      this.distress.dataset.status = leaving ? "lost" : rescue?.status ?? "";
    }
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
  setObjective(text){this.objective.textContent=text}
  setObjectiveProgress(value=null,label=""){const visible=value!==null;this.objectiveProgress.classList.toggle("hidden",!visible);if(!visible)return;this.objectiveProgress.querySelector("i").style.width=`${clamp(value,0,1)*100}%`;this.objectiveProgress.querySelector("b").textContent=label}
  notify(text,duration=2900){const n=document.createElement("div");n.className="notice";n.textContent=text;this.notices.appendChild(n);setTimeout(()=>n.remove(),duration)}
  damageFlash(amount,source){this.flashAmount=clamp(.18+amount/90,.18,.8);this.directionAmount=1;if(source){const dx=source.x-this.game.player.position.x,dz=source.z-this.game.player.position.z,angle=Math.atan2(dx,dz)-this.game.player.yaw;this.direction.style.transform=`rotate(${angle}rad)`}}
  updateDebug() {
    const now = performance.now();
    if (now < this.nextDebug) return;
    this.nextDebug = now + 250;
    const { player, director, enemies, projectiles, particles, renderStats:r, renderer } = this.game;
    const {width,height} = renderer.domElement;
    const { x, z } = player.position;
    const states = {};
    for (const enemy of enemies.items) states[enemy.state] = (states[enemy.state] || 0) + 1;
    this.debug.textContent = [
      `BUILD ${BUILD_VERSION} ${BUILD_ID}`,
      `FPS ${Math.round(1000/(r.frameMs || 16.67))} • FRAME ${r.frameMs.toFixed(1)} ms • ${width}×${height}${this.game.settings.adaptiveQuality ? " AUTO" : ""}`,
      `SUBMIT ${r.submitMs.toFixed(1)} ms • GPU ${r.gpuMs == null ? "—" : r.gpuMs.toFixed(1)+" ms"}`,
      `DRAWS ${r.calls} • TRIANGLES ${r.triangles}`,
      `DIRECTOR ${director.mode.toUpperCase()} • PRESSURE ${Math.round(director.pressure*100)}%`,
      `POS ${x.toFixed(1)} ${z.toFixed(1)}`,
      `CELL ${Math.floor(x/TILE)}, ${Math.floor(z/TILE)}`,
      `ENEMY ${Object.entries(states).map(v=>v.join(":"))}`,
      `PROJECTILES ${projectiles.activeCount}`,
      `PARTICLES ${particles.activeCount}`
    ].join("\n");
    this.debug.classList.remove("hidden");
  }
}
