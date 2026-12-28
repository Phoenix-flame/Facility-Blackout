import { Decals } from "./Decals.js";

const IMPACTS = {
  flesh:{ color:0xc92f28, tone:"impact-flesh", count:7 },
  armor:{ color:0x68e8ff, tone:"impact-metal", count:8 },
  metal:{ color:0xffd56a, tone:"impact-metal", count:6 },
  concrete:{ color:0xa9a89b, tone:"impact-concrete", count:5 },
  explosive:{ color:0xff5b22, tone:"impact-explosive", count:11 },
  energy:{ color:0xfff36b, tone:"impact-energy", count:10 }
};

export class ImpactSystem {
  constructor(game) { this.game = game; this.decals = new Decals(game); }

  emit(materialType, point, intensity = 1) {
    const impact = IMPACTS[materialType] || IMPACTS.concrete;
    if (point && (materialType === "concrete" || materialType === "metal")) {
      this.game.smokeAndDebris.plume(point,2,.48,1.2,materialType === "concrete");
    }
    if (point && this.game.particles) {
      this.game.particles.burst(point, impact.color, Math.ceil(impact.count * Math.min(1.6, intensity)), 2.2 + intensity * 1.4);
    }
    this.game.audio.tone(impact.tone, point);
  }
}
