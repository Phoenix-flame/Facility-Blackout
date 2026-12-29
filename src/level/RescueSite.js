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
    if (this.call.supply) {
      const bag = this.bag = site(this.call.supply,"* KIT");
      box(bag,suit,0,.4,0,.85,.66,.55);
      box(bag,steel,0,.77,0,.36,.13,.2);
      for (const x of [-.26,.26]) box(bag,light,x,.4,0,.07,.68,.57);
    }
    const person = this.person = site(this.call.shelter,"+ EVAC");
    const visor = new THREE.MeshStandardMaterial({color:0x142932,metalness:.65,roughness:.27});
    for (const side of [-1,1]) {
      box(person,steel,side*.14,.44,0,.23,.87,.32);
      box(person,visor,side*.14,.12,.06,.26,.23,.45);
      box(person,suit,side*.14,.48,.15,.18,.17,.08);
      box(person,light,side*.14,.28,0,.24,.055,.33);
    }
    box(person,suit,0,1.14,0,.54,.73,.38);
    box(person,steel,0,1.18,-.25,.44,.61,.22);
    box(person,visor,0,.91,0,.57,.11,.41);
    for (const x of [-.16,.16]) box(person,steel,x,1.29,.19,.075,.41,.035);
    box(person,light,0,1.2,0,.56,.07,.44);
    box(person,steel,0,1.7,0,.42,.4,.4);
    box(person,suit,0,1.88,0,.48,.12,.48);
    box(person,visor,0,1.7,.2,.4,.21,.08);
    box(person,light,0,1.75,.245,.31,.035,.03);
    for (const side of [-1,1]) {
      const arm = new THREE.Group();
      arm.position.set(side*.34,1.39,0);
      person.add(arm);
      box(arm,suit,0,-.24,0,.17,.61,.22);
      box(arm,light,0,-.39,0,.18,.06,.23);
      box(arm,visor,0,-.6,0,.17,.17,.21);
      if (side===1) this.arm = arm;
      else arm.rotation.x = -.35;
    }
    this.sync();
  }

  sync() {
    this.radio.visible = this.status === "waiting";
    if (this.bag) this.bag.visible = this.status === "supply";
    this.person.visible = this.status === "active" || this.status === "guard";
  }

  near(player,radius) {
    const site = this.radio.visible ? this.radio : this.bag?.visible ? this.bag : this.person;
    return distance2D(player.position,site.position)<=radius &&
      this.game.level.hasLineOfSight(player.position,site.position);
  }

  prompt(player) {
    if (!this.target) return "";
    if (this.status === "guard") return this.near(player,4) ? "HOLD POSITION • COVER EVAC" : "";
    if (!this.near(player,2.4)) return "";
    if (this.radio.visible) return "[E] ANSWER SOS • START 45s RESCUE";
    if (this.bag?.visible) return "[E] TAKE " + this.call.item.toUpperCase();
    return (this.call.guard ? "[E] COVER FOR 6s • " : "[E] EVACUATE ") + this.call.name.toUpperCase();
  }

  interact() {
    const answering = this.status === "waiting";
    if (!this.use()) return;
    this.sync();
    if (this.status === "saved") return this.reward();
    const {game} = this;
    game.audio.tone("ui");
    if (answering) game.hud.notify(this.call.name+" / "+this.call.message,5500);
    else if (this.status === "guard") {
      game.enemies.spawnGroup(this.call.guard,"rescue");
      game.hud.notify("KEEP WITHIN 4m OF + FOR SIX SECONDS");
    } else game.hud.notify("SUPPLIES SECURED • FOLLOW +");
  }

  reward() {
    const {game} = this;
    game.stats.score += 750;
    game.player.shield.charges++;
    game.audio.tone("pickup");
    game.hud.notify(this.label+" • +750 • SHIELD +1");
  }

  update(dt,player) {
    if (this.tick(dt,this.status === "guard" && this.near(player,4))) {
      this.sync();
      if (this.status === "saved") return this.reward();
      this.game.audio.tone("locked");
      this.game.hud.notify(this.label);
    }
    if (this.person.visible) {
      const p = this.person.position;
      this.person.rotation.y = Math.atan2(player.position.x-p.x,player.position.z-p.z);
      this.arm.rotation.z = 2.45 + .32*Math.sin(this.remaining*6);
    }
  }
}
