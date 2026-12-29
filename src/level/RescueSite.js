import * as THREE from "three";
import { cellCenter, distance2D } from "../shared/math.js";
import { Distress } from "../objectives/Distress.js";
import { marker } from "./ChapterScenery.js";

// A radio and a stranded responder. Both are non-solid so they never
// obstruct an escape route, even in a one-cell corridor.
export class RescueSite extends Distress {
  constructor(level) {
    super(level.data.id);
    this.game = level.game;
    const steel = new THREE.MeshStandardMaterial({color:0x33404b});
    const suit = new THREE.MeshStandardMaterial({color:0xf99132});
    const light = new THREE.MeshBasicMaterial({color:0x56faff});
    const cube = new THREE.BoxGeometry();
    function site(cell,text) {
      const group = new THREE.Group();
      const x = cellCenter(cell[0]), z = cellCenter(cell[1]);
      group.position.set(x,level.floorHeight(x,z),z);
      group.add(marker(text,0x56faff));
      level.addToZone(group,cell);
      return group;
    }
    function box(root,material,x,y,z,w,h,d) {
      const mesh = new THREE.Mesh(cube,material);
      mesh.position.set(x,y,z);
      mesh.scale.set(w,h,d);
      root.add(mesh);
    }
    const radio = this.radio = site(this.call.beacon,"! SOS");
    box(radio,steel,0,.59,0,.52,1.18,.52);
    box(radio,light,0,1.16,0,.54,.12,.54);
    box(radio,steel,.17,1.52,0,.04,.68,.04);
    box(radio,light,.17,1.87,0,.09,.09,.09);
    const person = this.person = site(this.call.shelter,"+ EVAC");
    for (const side of [-1,1]) {
      box(person,steel,side*.14,.44,0,.23,.87,.32);
      box(person,suit,side*.35,1.09,0,.16,.59,.22);
    }
    box(person,suit,0,1.14,0,.54,.73,.38);
    box(person,light,0,1.2,0,.56,.09,.4);
    box(person,steel,0,1.7,0,.42,.4,.4);
    box(person,suit,0,1.88,0,.48,.12,.48);
    box(person,light,0,1.72,.21,.35,.12,.03);
    this.sync();
  }

  sync() {
    this.radio.visible = this.status === "waiting";
    this.person.visible = this.status === "active";
  }

  prompt(player) {
    if (!this.target) return "";
    const site = this.radio.visible ? this.radio : this.person;
    if (distance2D(player.position,site.position)>2.4) return "";
    return this.radio.visible ? "[E] ANSWER SOS • START 45s RESCUE" : "[E] EVACUATE " + this.call.name.toUpperCase();
  }

  interact() {
    if (!this.use()) return;
    this.sync();
    const {game} = this;
    if (this.status === "saved") {
      game.stats.score += 750;
      game.player.shield.charges++;
      game.audio.tone("pickup");
      game.hud.notify(this.label+" • +750 • SHIELD +1");
    } else {
      game.audio.tone("ui");
      game.hud.notify(`SOS / ${this.call.name}, ${this.call.role} • Follow + to the service hatch`,4500);
    }
  }

  update(dt,player) {
    if (this.tick(dt)) {
      this.sync();
      this.game.audio.tone("locked");
      this.game.hud.notify(this.label);
    }
    if (this.person.visible) {
      const p = this.person.position;
      this.person.rotation.y = Math.atan2(player.position.x-p.x,player.position.z-p.z);
    }
  }
}
