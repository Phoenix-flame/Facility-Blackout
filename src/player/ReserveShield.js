const DURATION = 5;

export class ReserveShield {
  constructor() {
    this.charges = 0;
    this.remaining = 0;
  }

  activate(duration = DURATION) {
    if (this.charges === 0 || this.remaining > 0) return false;
    this.charges--;
    this.remaining = duration;
    return true;
  }

  update(dt) { this.remaining = Math.max(0, this.remaining - dt); }

  serialize() { return { charges:this.charges, remaining:this.remaining }; }

  restore(state = {}) {
    this.charges = Math.max(0, Math.floor(state.charges || 0));
    this.remaining = Math.max(0, Math.min(7, state.remaining || 0));
  }
}
