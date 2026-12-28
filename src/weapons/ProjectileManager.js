import * as THREE from "three";

export class ProjectileManager {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.items = [];
    this.geometry = new THREE.SphereGeometry(.14,6,4);
    this.material = new THREE.MeshBasicMaterial({color:0x66e6ff});
  }

  spawn(position, velocity, damage, owner="enemy", eventId=null) {
    const mesh = new THREE.Mesh(this.geometry,this.material);
    mesh.position.copy(position);
    this.scene.add(mesh);
    this.items.push({mesh,velocity:velocity.clone(),damage,owner,life:5,radius:.18,
      eventId:eventId || this.game.damage.createId("projectile")});
    this.game.audio.tone("projectile",position);
  }

  impact(p) {
    const { level, damage, player, impacts } = this.game;
    const point = p.mesh.position;
    if (level.isSolidWorld(point.x,point.z,.12)) {
      const broken = level.destruction?.hit(point,p.damage);
      impacts.emit(broken ? "metal" : "concrete",point,.8);
      return true;
    }
    const cover = level.crates.find(crate => crate.active && crate.box.distanceToPoint(point) <= p.radius);
    if (cover) {
      damage.crate(cover,p.damage,{eventId:p.eventId,point});
      return true;
    }
    if (p.owner !== "enemy" || point.distanceTo(player.position) >= player.radius + p.radius) return false;
    damage.player(p.damage,{eventId:p.eventId,source:point,point:player.position,intensity:.9});
    return true;
  }

  update(dt) {
    for (let i=this.items.length-1; i>=0; i--) {
      const p = this.items[i];
      p.mesh.visible = this.game.level.zoneManager.isPositionActive(p.mesh.position);
      if (!p.mesh.visible) continue;
      const steps = Math.max(1,Math.ceil(p.velocity.length()*dt/.35));
      let hit = false;
      for (let s=0; s<steps && !hit; s++) {
        p.mesh.position.addScaledVector(p.velocity,dt/steps);
        hit = this.impact(p);
      }
      p.life -= dt;
      if (hit || p.life <= 0) {
        if (hit) this.game.particles.burst(p.mesh.position,0x66eaff,7,2.2);
        this.scene.remove(p.mesh);
        this.items.splice(i,1);
      }
    }
  }

  clear() {
    for (const p of this.items) this.scene.remove(p.mesh);
    this.items.length = 0;
  }

  get activeCount() { return this.items.length; }
}
