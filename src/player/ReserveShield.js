const DURATION = 5;

export class ReserveShield {
  constructor() {
    this.charges = 0;
    this.remaining = 0;
  }

  activate() {
    if (this.charges === 0 || this.remaining > 0) return false;
    this.charges--;
    this.remaining = DURATION;
    return true;
  }

  update(dt) { this.remaining = Math.max(0, this.remaining - dt); }

  serialize() { return { charges:this.charges, remaining:this.remaining }; }

  restore(state = {}) {
    this.charges = Math.max(0, Math.floor(state.charges || 0));
    this.remaining = Math.max(0, Math.min(DURATION, state.remaining || 0));
  }
}
