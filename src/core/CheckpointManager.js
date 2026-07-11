export class CheckpointManager {
  constructor(game) {
    this.game = game;
    this.latest = null;
  }

  reset() {
    this.latest = null;
  }

  capture(id, label) {
    this.latest = this.clone({ id, label, snapshot: this.game.createSnapshot() });
    this.game.hud.notify(`CHECKPOINT — ${label}`);
  }

  async restart() {
    if (!this.latest) return this.game.start();
    return this.game.start({ checkpoint: this.clone(this.latest) });
  }

  clone(value) {
    return typeof structuredClone === "function"
      ? structuredClone(value)
      : JSON.parse(JSON.stringify(value));
  }
}
