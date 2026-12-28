import { PLAYER } from "../data/playerConfig.js";

// One cycle per pair of footfalls. Use travel after collision resolution so
// pushing against a wall doesn't shake the view or trigger steps in water.
export class Gait {
  phase = 0;
  steps = 0;
  movement = 0;
  run = 0;

  advance(distance, dt) {
    if (dt <= 0) return false;
    const speed = distance / dt;
    const pace = Math.min(1, speed / PLAYER.walkSpeed);
    const sprint = Math.min(1, Math.max(0, (speed - PLAYER.walkSpeed) / (PLAYER.sprintSpeed - PLAYER.walkSpeed)));
    const blend = 1 - Math.exp(-14 * dt);
    this.movement += (pace - this.movement) * blend;
    this.run += (sprint - this.run) * blend;
    // Keep the walk and sprint cadences at 9 and 12 radians per second.
    const walk = 9 / PLAYER.walkSpeed;
    this.phase += distance * (walk + sprint * (12 / PLAYER.sprintSpeed - walk));
    const steps = Math.floor(this.phase / Math.PI);
    if (steps === this.steps) return false;
    this.steps = steps;
    return true;
  }

  get rise() {
    return -Math.cos(2 * this.phase) * this.movement * (.018 + .01 * this.run);
  }
}
