import { TILE } from "../data/worldConfig.js";
import { sightBlockers, sightPolygon } from "./sight.js";

const width = 252;

export class Minimap {
  constructor(game) {
    this.game = game;
    this.wrap = document.querySelector("#minimap-wrap");
    this.canvas = document.querySelector("#minimap");
    this.ctx = this.canvas.getContext("2d");
    this.status = document.querySelector("#map-status");
    this.timer = 0;
  }

  setChapter(legend) {
    const {size} = this.game.level.data;
    this.wrap.querySelector("small").textContent = legend;
    this.canvas.width = width*2;
    this.canvas.height = Math.round(width*2*size.height/size.width);
    this.sync();
  }

  sync() {
    const {minimap,enemySight} = this.game.settings;
    this.wrap.classList.toggle("hidden", !minimap);
    this.wrap.querySelector(".sight-key").hidden = !enemySight;
    this.timer = 0;
    this.geometry = null;
    this.boxes = null;
  }

  update(dt) {
    if (!this.game.settings.minimap) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 1/30;
    const {level, player, enemies, settings} = this.game;
    const ctx = this.ctx;
    const scale = width/level.data.size.width;
    const unit = scale/TILE;
    ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle = "#071312";
    ctx.fillRect(0,0,width,this.canvas.height/2);
    for (const zone of level.data.zones) {
      const {min,max} = zone.bounds;
      ctx.fillStyle = level.zoneManager.isZoneActive(zone.id) ? "#18332f" : "#101f20";
      ctx.fillRect(min[0]*scale,min[1]*scale,(max[0]-min[0]+1)*scale,(max[1]-min[1]+1)*scale);
    }
    ctx.fillStyle = "#b4efee0d";
    for (let x=0;x<width;x+=scale) ctx.fillRect(x,0,.5,this.canvas.height/2);
    for (let z=0;z<this.canvas.height/2;z+=scale) ctx.fillRect(0,z,width,.5);

    const visible = enemies.items.filter(e => e.alive && level.zoneManager.isPositionVisible(e.position));
    const active = visible.filter(e => level.zoneManager.isPositionActive(e.position));
    if (settings.enemySight) this.drawSight(active,unit);
    ctx.fillStyle = "#587971";
    for (const [x,z] of level.data.walls) ctx.fillRect(x*scale,z*scale,scale+.2,scale+.2);
    for (const door of level.doors) {
      ctx.fillStyle = door.passable ? "#6eeee1" : door.oneWay ? "#4fcad0" : door.key ? "#ff5040" : "#c68e4b";
      const [x,z] = door.cell;
      if (door.passable) ctx.fillRect(x*scale,z*scale,scale,1);
      else ctx.fillRect(x*scale,z*scale,scale,scale);
    }
    for (const crate of level.crates) {
      if (!crate.active) continue;
      const {x,z} = crate.mesh.position;
      ctx.fillStyle = "#071312";
      ctx.fillRect(x*unit-2.5,z*unit-2.5,5,5);
      ctx.strokeStyle = "#abbcad";
      ctx.strokeRect(x*unit-2.5,z*unit-2.5,5,5);
    }
    this.drawMarkers(ctx,scale);
    for (const enemy of visible) {
      const awake = level.zoneManager.isPositionActive(enemy.position);
      const color = awake ? "#ff7261" : "#a8756c";
      this.arrow(enemy.position, Math.PI-enemy.mesh.rotation.y, unit, color, 4);
    }
    this.arrow(player.position,-player.yaw,unit,"#bcff58",6);
    const count = active.filter(e => e.hasContact).length;
    const text = settings.enemySight && count ? "SPOTTED ×"+count : "N ↑";
    if (this.status.textContent !== text) {
      this.status.textContent = text;
      this.status.classList.toggle("spotted", !!count && settings.enemySight);
    }
  }

  drawSight(enemies,unit) {
    const {level,player} = this.game;
    const ctx = this.ctx;
    const geometry = level.doors.map(d=>+d.passable).join("") + "/" + level.crates.map(c=>+c.active).join("");
    if (geometry !== this.geometry) {
      this.geometry = geometry;
      this.areas = new WeakMap();
      this.boxes = sightBlockers(level);
    }
    ctx.save();
    // Only the player's current zone simulates enemy vision.
    const {min,max} = level.zoneManager.zoneAtPosition(player.position).bounds;
    ctx.beginPath();
    ctx.rect(min[0]*TILE*unit,min[1]*TILE*unit,(max[0]-min[0]+1)*TILE*unit,(max[1]-min[1]+1)*TILE*unit);
    ctx.clip();
    for (const enemy of enemies) {
      const {x,z} = enemy.position;
      let area = this.areas.get(enemy);
      if (!area || Math.hypot(area.x-x,area.z-z) > .1) {
        const path = new Path2D();
        for (const p of sightPolygon(enemy.position,enemy.config.detect,this.boxes)) path.lineTo(p.x*unit,p.z*unit);
        path.closePath();
        area = {x,z,path};
        this.areas.set(enemy,area);
      }
      ctx.fillStyle = enemy.hasContact ? "#ff493d52" : "#ffb6382e";
      ctx.strokeStyle = enemy.hasContact ? "#ff7762" : "#ffc65eaa";
      ctx.lineWidth = .85;
      ctx.fill(area.path);
      ctx.stroke(area.path);
    }
    ctx.restore();
  }

  arrow(position, rotation, unit, color, size) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(position.x*unit,position.z*unit);
    ctx.rotate(rotation);
    ctx.beginPath();
    ctx.moveTo(0,-size*1.35);
    ctx.lineTo(size*.84,size);
    ctx.lineTo(0,size*.58);
    ctx.lineTo(-size*.84,size);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#02110d";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  drawMarkers(ctx, scale) {
    const {level} = this.game, {data} = level;
    this.drawBreakers(ctx, scale);
    for (const pickup of level.pickups) {
      if (!pickup.active || !pickup.find) continue;
      const [x,z] = pickup.cell;
      ctx.fillStyle = pickup.find.module ? "#ffcb43" : "#ec8bff";
      ctx.fillRect((x+.5)*scale-2,(z+.5)*scale-2,4,4);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 11px monospace";
    const label = ([x,z], text, color) => {
      ctx.fillStyle = "#071422";
      ctx.fillRect((x+.5)*scale-6, (z+.5)*scale-6, 12, 12);
      ctx.fillStyle = color;
      ctx.fillText(text, (x+.5)*scale, (z+.5)*scale);
    };
    if (level.rescue?.target) label(level.rescue.target,level.rescue.status==="waiting" ? "!" : "+","#56faff");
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
}
