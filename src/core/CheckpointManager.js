import { CAMPAIGN } from "../data/campaign.js";
import { DIFFICULTIES } from "../data/gameConfig.js";

const legacy = "facility-blackout-completed-v1";
const slot = "facility-blackout-roll-call-v1";

export class CheckpointManager {
  constructor(game, storage = globalThis.localStorage) {
    this.game = game;
    this.storage = storage;
    this.latest = null;
  }

  reset() {
    this.latest = null;
  }

  // Keep the chapter entry alongside the latest save, so Restart Level
  // still restores the original inventory after a browser restart.
  persist(travel = null) {
    const { entry, solo, difficultyName } = this.game;
    if (solo || !entry) return false;
    const run = travel ? { travel } : { entry, latest:this.latest };
    try {
      this.storage.setItem(slot, JSON.stringify({ ...run, difficultyName }));
      return true;
    } catch {
      this.game.hud.notify("SAVE UNAVAILABLE • CHECK BROWSER STORAGE");
      return false;
    }
  }

  read() {
    try {
      const run = JSON.parse(this.storage.getItem(slot));
      if (!run || !Object.hasOwn(DIFFICULTIES, run.difficultyName)) return null;
      const chapter = run.travel?.chapter ?? run.latest?.snapshot?.chapter;
      if (!Number.isInteger(chapter) || !CAMPAIGN[chapter]) return null;
      if (run.travel) return run.travel.inventory?.kit && run.travel.previous ? run : null;
      for (const checkpoint of [run.entry, run.latest]) {
        const s = checkpoint?.snapshot;
        if (!s || s.solo || s.chapter !== chapter || !s.level || !s.player || !s.kit || !s.weapons || !s.stats) return null;
      }
      return run;
    } catch {
      return null;
    }
  }

  saveLoadout() {
    if (this.game.solo) return false;
    const {weapons,player,kit} = this.game;
    const inventory = {
      weapons:{...weapons.serialize(),heat:0,overheated:false,autoReloadDelay:0},
      armor:player.armor, charges:player.shield.charges,
      kit:{inherited:[...kit.learned]}
    };
    try {
      this.storage.setItem(legacy,JSON.stringify(inventory));
      return true;
    } catch { return false; }
  }

  loadout() {
    try {
      const inventory = JSON.parse(this.storage.getItem(legacy));
      return Array.isArray(inventory?.weapons?.owned) && Array.isArray(inventory.kit?.inherited) ? inventory : null;
    } catch { return null; }
  }

  clearCampaign() {
    if (!this.game.solo) this.storage.removeItem(slot);
  }

  capture(id, label) {
    this.latest = this.clone({ id, label, snapshot:this.game.createSnapshot() });
    const saved = this.persist();
    this.game.hud.notify(`CHECKPOINT — ${label}`);
    return saved;
  }

  async restart() {
    if (!this.latest) return this.game.start();
    return this.game.start({ checkpoint:this.clone(this.latest) });
  }

  clone(value) {
    return typeof structuredClone === "function"
      ? structuredClone(value)
      : JSON.parse(JSON.stringify(value));
  }
}
