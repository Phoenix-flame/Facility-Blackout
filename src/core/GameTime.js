export class GameTime {
  constructor() { this.scale = 1; this.slowMotionRemaining = 0; }

  step(realDt, running) {
    if (!running) return 0;
    if (this.slowMotionRemaining > 0) {
      this.slowMotionRemaining = Math.max(0, this.slowMotionRemaining - realDt);
      if (this.slowMotionRemaining === 0) this.scale = 1;
    }
    return realDt * this.scale;
  }

  triggerSlowMotion(duration = .18, scale = .35) {
    this.slowMotionRemaining = Math.max(this.slowMotionRemaining, duration);
    this.scale = Math.min(this.scale, scale);
  }

  serialize() { return { scale:this.scale, slowMotionRemaining:this.slowMotionRemaining }; }

  restore(state = {}) {
    this.scale = state.scale || 1;
    this.slowMotionRemaining = state.slowMotionRemaining || 0;
  }
}
