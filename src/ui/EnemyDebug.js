import { Matrix4, Vector3 } from "three";
import { meleeHalfAngle } from "../enemies/combat.js";
import { horizontalDistance } from "../shared/spatial.js";

const route = "#62e9ff", memory = "#ffca62", contact = "#ff7466";
const anchorHeight = {crawler:.66, heavy:1.55, drone:.8, sentry:.78};

// Draw in the HUD so diagnostic lines never enter bloom, reflections or raycasts.
export class EnemyDebug {
  constructor(game) {
    this.game = game;
    this.canvas = document.querySelector("#enemy-debug");
    this.ctx = this.canvas.getContext("2d");
    this.projection = new Matrix4();
  }

  sync() {
    this.canvas.hidden = !this.game.settings.enemyDebug;
    this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
  }

  update() {
    const {camera,level,player,enemies} = this.game;
    const {canvas,ctx} = this;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.clearRect(0,0,width,height);
    camera.updateMatrixWorld();
    this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const labels = [];
    for (const enemy of enemies.items) {
      if (!enemy.alive || !level.zoneManager.isPositionActive(enemy.position)) continue;
      const {x,y,z} = enemy.position;
      const anchor = this.project(x,y+anchorHeight[enemy.type],z) ?? this.project(x,y,z);
      if (!anchor || anchor.x<0 || anchor.x>width || anchor.y>height) continue;
      if (anchor.y<0) {
        const body = this.project(x,y,z);
        const feet = this.project(x,level.floorHeight(x,z),z);
        if (!feet || feet.y<0) continue;
        anchor.y = Math.max(0,body?.y ?? feet.y);
      }
      const color = enemy.hasContact ? contact : enemy.alerted ? memory : route;
      const base = level.floorHeight(x,z)+.04;
      const ring = [];
      for (let i=0;i<=24;i++) {
        const angle = Math.PI*i/12;
        ring.push(this.project(x+Math.cos(angle)*enemy.radius,base,z+Math.sin(angle)*enemy.radius));
      }
      this.line(ring,color);
      const yaw = enemy.lockedYaw ?? enemy.mesh.rotation.y;
      const forward = enemy.radius+.6;
      this.line([this.project(x,base,z),this.project(x+forward*Math.sin(yaw),base,z+forward*Math.cos(yaw))],color);
      if (enemy.lockedYaw != null) {
        const half = meleeHalfAngle(enemy.type);
        const reach = enemy.config.attackRange;
        const arc = [this.project(x,base,z)];
        for (let i=0;i<=24;i++) {
          const a = yaw-half + i*half/12;
          arc.push(this.project(x+Math.sin(a)*reach,base,z+Math.cos(a)*reach));
        }
        arc.push(arc[0]);
        this.line(arc,contact);
        if (arc.every(Boolean)) {
          ctx.fillStyle = "#ff492a55";
          ctx.fill();
        }
      }
      if (enemy.path.length) {
        this.line([enemy.position,...enemy.path].map(p =>
          this.project(p.x, level.floorHeight(p.x,p.z)+.09,p.z)),route,true);
      }
      if (!enemy.hasContact && enemy.alerted && enemy.lastKnown) {
        const target = enemy.lastKnown;
        const end = this.project(target.x,level.floorHeight(target.x,target.z)+.1,target.z);
        this.line([this.project(x,y,z),end],memory,true);
        if (end) {
          ctx.strokeStyle = memory;
          ctx.strokeRect(end.x-4,end.y-4,8,8);
        }
      }
      labels.push({enemy,anchor,color,distance:horizontalDistance(enemy.position,player.position)});
    }
    ctx.font = "bold 11px monospace";
    const {hud} = this.game;
    const viewport = canvas.getBoundingClientRect();
    const placed = [hud.zoneName.parentElement, hud.minimap.wrap, hud.debug, hud.notices, hud.crosshair,
      document.querySelector("#status-bar")].map(node => {
        const box = node.getBoundingClientRect();
        return {x:box.left-viewport.left, y:box.top-viewport.top, w:box.width, h:box.height};
      }).filter(box => box.w && box.h);
    labels.sort((a,b) => a.distance-b.distance);
    for (const label of labels) this.label(label,placed);
  }

  project(x,y,z) {
    const p = new Vector3(x,y,z).applyMatrix4(this.projection);
    if (p.z < -1 || p.z > 1 || !Number.isFinite(p.z)) return null;
    return {x:(1+p.x)*this.canvas.width/2, y:(1-p.y)*this.canvas.height/2};
  }

  line(points,color,dashed=false) {
    const ctx = this.ctx;
    ctx.beginPath();
    let connected = false;
    for (const p of points) {
      if (p) {
        if (connected) ctx.lineTo(p.x,p.y);
        else ctx.moveTo(p.x,p.y);
      }
      connected = !!p;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    if (dashed) ctx.setLineDash([5,4]);
    ctx.stroke();
    if (dashed) ctx.setLineDash([]);
  }

  label({enemy,anchor,color,distance},placed) {
    const {ctx,canvas} = this;
    const w=148, h=46;
    const x = Math.max(4,Math.min(canvas.width-w-4,Math.round(anchor.x-w/2)));
    const free = y => y>=4 && y+h<=canvas.height-4 && !placed.some(p =>
      x<p.x+p.w+4 && x+w+4>p.x && y<p.y+p.h+4 && y+h+4>p.y);
    // Prefer a tag above the enemy. Near the top, stack below the anchor.
    let y = Math.round(anchor.y-h-9);
    while (y>=4 && !free(y)) y -= h+4;
    if (y<4) {
      y = Math.round(anchor.y+9);
      while (y+h<=canvas.height-4 && !free(y)) y += h+4;
      if (!free(y)) return;
    }
    placed.push({x,y,w,h});
    this.line([{x:x+w/2,y:y<anchor.y ? y+h : y},anchor], color);
    ctx.fillStyle = "#030e12eb";
    ctx.fillRect(x,y,w,h);
    ctx.fillStyle = color;
    ctx.fillRect(x,y,3,h);
    ctx.textAlign = "left";
    ctx.fillText("#"+enemy.id+" "+enemy.type.toUpperCase(),x+8,y+13);
    ctx.fillStyle = "#e3efed";
    ctx.textAlign = "right";
    ctx.fillText(distance.toFixed(1)+"m",x+w-6,y+13);
    ctx.textAlign = "left";
    ctx.fillText(enemy.state.toUpperCase(),x+8,y+27);
    const action = enemy.burstShots ? enemy.burstShots+" LEFT" :
      enemy.lockedYaw != null ? "LOCKED" :
      enemy.state === "attack" ? Math.max(0,enemy.attackCooldown).toFixed(1)+"s" :
      enemy.role.toUpperCase();
    ctx.textAlign = "right";
    ctx.fillStyle = color;
    ctx.fillText(action,x+w-6,y+27);
    ctx.fillStyle = "#304443";
    ctx.fillRect(x+8,y+35,78,4);
    ctx.fillStyle = "#b8ec86";
    ctx.fillRect(x+8,y+35,78*enemy.health/enemy.maxHealth,4);
    ctx.fillText(Math.ceil(enemy.health)+" HP",x+w-6,y+41);
  }
}
