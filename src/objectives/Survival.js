import { TILE } from "../data/worldConfig.js";

// North, east, south and west entrances to the ward. Keep clear of the lift,
// depot, solid props and the player's immediate surroundings.
export const entrances = [
  [2,3],[10,2],[18,3],[18,7],[18,11],[16,14],
  [10,14],[4,14],[2,11],[2,7],[7,6],[13,6],[10,6],[10,12]
];

export function wavePlan(wave,player,random) {
  const count = Math.min(12,3+Math.floor(wave*.8));
  const types = ["crawler","drone","crawler","heavy","drone","sentry"];
  const pool = entrances.filter(([x,z])=>Math.hypot(x-player[0],z-player[1])>=2.5);
  const spawns = [];
  for (let i=0;i<count && pool.length;i++) {
    const [cell] = pool.splice(Math.floor(random.next()*pool.length),1);
    const variety = wave===1 ? 2 : wave<4 ? 4 : types.length;
    spawns.push([...cell,types[(i+wave-1)%variety]]);
  }
  return spawns;
}

export class Survival {
  constructor(spec) {
    this.spec = spec;
    this.completed = [];
    this.wave = 0;
    this.cleared = 0;
    this.delay = 5;
    this.tracking = 0;
  }

  get ready() { return this.cleared >= 3; }
  get objective() {
    return this.ready ? "Keep fighting or extract at the north lift" : "Survive three waves to open the north lift";
  }
  get progress() { return [this.cleared/3,"PREPARE FOR WAVE 1"]; }

  tick(dt,game) {
    const {enemies,player,hud,level} = game;
    if (this.delay > 0) {
      this.delay = Math.max(0,this.delay-dt);
      hud.setObjectiveProgress(this.cleared/3,`WAVE ${this.wave+1} IN ${Math.ceil(this.delay)}s • ${game.stats.score} PTS`);
      if (this.delay>0) return;
      enemies.retireWave();
      this.wave++;
      const spawns = wavePlan(this.wave,[Math.floor(player.position.x/TILE),Math.floor(player.position.z/TILE)],game.random);
      enemies.spawnGroup(spawns,"survival");
      this.size = spawns.length;
      for (const enemy of enemies.items) {
        enemy.maxHealth *= 1+.08*(this.wave-1);
        enemy.health = enemy.maxHealth;
        enemy.config.damage *= 1+.04*(this.wave-1);
      }
      game.audio.tone("locked");
      hud.notify("INCOMING • WAVE "+this.wave);
    }
    const alive = enemies.countAliveByTag("survival");
    hud.setObjectiveProgress(1-alive/this.size,`WAVE ${this.wave} • ${alive} LEFT • ${game.stats.score} PTS`);
    if (alive) {
      this.tracking -= dt;
      if (this.tracking<=0) {
        enemies.alertNearby(player.position,150);
        this.tracking = 4;
      }
      return;
    }
    this.cleared = this.wave;
    this.delay = 9;
    game.stats.score += 250*this.wave;
    player.heal(20);
    for (const [type,n] of [["cells",24],["shells",8],["pulse",40],["energy",40]]) game.weapons.addAmmo(type,n);
    if (this.wave%3===0) player.shield.charges++;
    game.audio.tone("pickup");
    hud.notify(`WAVE ${this.wave} CLEAR • RESUPPLIED`);
    if (this.wave===3) {
      level.syncMission();
      hud.notify("NORTH LIFT OPEN • EXTRACT OR CONTINUE",5000);
    }
  }

  // This standalone mode only retries from its entry checkpoint.
  serialize() { return null; }
}
