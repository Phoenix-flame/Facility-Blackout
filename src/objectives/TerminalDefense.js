import { advanceWaves, waveWarning } from "../combat/reinforcements.js";
import { TERMINAL_DEFENSE } from "../data/missionConfig.js";

export class TerminalDefense {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.stage = "idle";
    this.remaining = TERMINAL_DEFENSE.duration;
    this.nextWave = 0;
    this.dueAt = null;
    this.encounterTag = "terminal-defense";
    this.finalRelocationDone = false;
  }

  prepare() {
    if (this.stage !== "idle") return;
    this.stage = "preparation";
    this.game.setObjective("PREPARATION — Arm yourself, then start the terminal override");
    this.game.hud.setObjectiveProgress(0, "READY WHEN YOU ARE");
    this.game.checkpoints.capture("before-defense", "CONTROL ROOM SECURED");
  }

  start() {
    if (this.stage !== "preparation") return false;
    this.stage = "defense";
    this.remaining = TERMINAL_DEFENSE.duration;
    this.nextWave = 0;
    this.dueAt = null;
    this.game.hud.notify("SECURITY OVERRIDE STARTED — HOLD THE CONTROL ROOM");
    advanceWaves(this.game, this.encounterTag, TERMINAL_DEFENSE.waves, this, 0);
    return true;
  }

  update(dt) {
    if (this.stage !== "defense") return;
    this.remaining = Math.max(0, this.remaining - dt);
    const elapsed = TERMINAL_DEFENSE.duration - this.remaining;
    if (dt > 0) advanceWaves(this.game, this.encounterTag, TERMINAL_DEFENSE.waves, this, elapsed, dt);
    const progress = Math.min(1, elapsed / TERMINAL_DEFENSE.duration);
    let hostiles = this.game.enemies.countAliveByTag(this.encounterTag);
    if (this.remaining > 0) {
      this.game.setObjective(`DEFENSE — Security override ${Math.ceil(this.remaining)}s`);
      this.game.hud.setObjectiveProgress(progress, `${Math.ceil(this.remaining)}s // ${hostiles} HOSTILES${waveWarning(this, elapsed)}`);
    } else if (hostiles > 0) {
      if (!this.finalRelocationDone) {
        this.game.enemies.relocateTaggedToReachableArea(this.encounterTag, TERMINAL_DEFENSE.fallbackCells);
        this.finalRelocationDone = true;
        hostiles = this.game.enemies.countAliveByTag(this.encounterTag);
        this.game.hud.notify("REMAINING HOSTILES FORCED INTO CONTROL-ROOM SECTOR");
      }
      this.game.setObjective(`DEFENSE — Clear remaining hostiles (${hostiles})`);
      this.game.hud.setObjectiveProgress(1, "OVERRIDE COMPLETE // AREA NOT SECURE");
    } else {
      this.complete();
    }
  }

  complete() {
    if (this.stage === "completed") return;
    this.stage = "completed";
    this.game.level.unlockExtraction();
    this.game.setObjective("COMPLETION — Reach the extraction elevator");
    this.game.hud.setObjectiveProgress(1, "CONTROL ROOM SECURE");
    this.game.hud.notify("TERMINAL DEFENSE COMPLETE — EXTRACTION OPEN");
    this.game.stats.score += 2000;
    this.game.checkpoints.capture("before-extraction", "EXTRACTION ROUTE OPEN");
  }

  serialize() {
    return { stage: this.stage, remaining: this.remaining, nextWave: this.nextWave, dueAt:this.dueAt, finalRelocationDone:this.finalRelocationDone };
  }

  restore(state = {}) {
    this.stage = state.stage || "idle";
    this.remaining = Number.isFinite(state.remaining) ? state.remaining : TERMINAL_DEFENSE.duration;
    this.nextWave = Number.isFinite(state.nextWave) ? state.nextWave : 0;
    this.dueAt = state.dueAt ?? null;
    this.finalRelocationDone = !!state.finalRelocationDone;
  }
}
