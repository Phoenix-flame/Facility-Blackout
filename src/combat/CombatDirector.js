// All timers use simulation seconds. No random rolls, wall clock or changes
// to the selected difficulty's damage, health and accuracy values.
export class CombatDirector {
  constructor() {
    this.restore();
  }

  update(dt, game) {
    if (dt <= 0) return;
    const { player, enemies, level, stats } = game;
    const health = player.health / player.maxHealth;
    const damage = Math.max(0, stats.damageReceived - this.lastDamage);
    const kills = Math.max(0, stats.enemiesDefeated - this.lastKills);
    this.lastDamage = stats.damageReceived;
    this.lastKills = stats.enemiesDefeated;
    this.recentDamage = this.recentDamage * Math.exp(-dt/3) + damage / player.maxHealth;
    this.momentum = this.momentum * Math.exp(-dt/6) + kills;
    this.openingGap = Math.max(0, this.openingGap - dt);

    let danger = 0;
    for (const enemy of enemies.items) {
      if (!enemy.alive || !level.zoneManager.isPositionActive(enemy.position)) continue;
      if (enemy.state === "attack") danger += enemy.config.ranged ? .23 : .19;
      else if (enemy.hasContact) danger += .09;
    }
    const target = Math.min(1, danger + .48*(1-health) + 1.8*this.recentDamage);
    // Rise quickly on hits, release gradually when the player breaks contact.
    this.pressure += (target-this.pressure) * (1-Math.exp(-dt/(target>this.pressure ? .35 : 1.6)));
    const recovering = this.mode === "recover" && (health < .4 || this.pressure > .46 || this.recentDamage > .09);
    if (recovering || health <= .3 || this.pressure >= .72 || this.recentDamage >= .22) {
      this.mode = "recover";
    } else if (health >= .7 && this.pressure < .25 && this.momentum >= .6) {
      this.mode = "push";
    } else {
      this.mode = "steady";
    }
  }

  // Stagger enemies entering attack together. Never interrupt a telegraphed
  // strike or change the intervals between shots in a sentry burst.
  openingDelay() {
    const delay = this.openingGap;
    const gap = this.mode === "recover" ? .3 : this.mode === "push" ? .08 : .15;
    this.openingGap = Math.min(.9, delay + gap);
    return delay;
  }

  get recoveryScale() {
    return this.mode === "recover" ? 1.35 : 1;
  }

  serialize() {
    return { pressure:this.pressure, mode:this.mode, openingGap:this.openingGap,
      recentDamage:this.recentDamage, momentum:this.momentum,
      lastDamage:this.lastDamage, lastKills:this.lastKills };
  }

  restore(state = {}, stats = {}) {
    this.pressure = state.pressure ?? 0;
    this.mode = state.mode ?? "steady";
    this.openingGap = state.openingGap ?? 0;
    this.recentDamage = state.recentDamage ?? 0;
    this.momentum = state.momentum ?? 0;
    // Older checkpoints predate the director. Don't treat the entire
    // chapter's damage and kills as events on the first frame back.
    this.lastDamage = state.lastDamage ?? stats.damageReceived ?? 0;
    this.lastKills = state.lastKills ?? stats.enemiesDefeated ?? 0;
  }
}
