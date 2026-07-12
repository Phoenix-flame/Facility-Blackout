import * as THREE from "three";
import { distance2D } from "../shared/math.js";

export class SoundEventSystem {
  constructor(game) {
    this.game = game;
    this.events = [];
    this.counter = 0;
  }

  emit(position, options = {}) {
    const event = {
      id:`sound:${++this.counter}`,
      position:position.clone(),
      radius:options.radius || 14,
      intensity:options.intensity || 1,
      lifetime:options.lifetime || .8,
      kind:options.kind || "generic"
    };
    this.events.push(event);
    for (const enemy of this.game.enemies?.items || []) {
      if (enemy.alive && this.game.level.zoneManager.isPositionActive(enemy.position) && distance2D(enemy.position, event.position) <= event.radius) enemy.hearSound(event);
    }
    return event;
  }

  update(dt) {
    for (let index = this.events.length - 1; index >= 0; index--) {
      this.events[index].lifetime -= dt;
      if (this.events[index].lifetime <= 0) this.events.splice(index, 1);
    }
  }

  serialize() {
    return { counter:this.counter, events:this.events.map(event => ({ ...event, position:event.position.toArray() })) };
  }

  restore(state = {}) {
    this.counter = state.counter || 0;
    this.events = (state.events || []).map(event => ({ ...event, position:new THREE.Vector3().fromArray(event.position) }));
  }
}
