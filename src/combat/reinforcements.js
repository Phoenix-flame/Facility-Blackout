// Scheduling uses objective time, so leaving the transmitter ring pauses
// an announced wave. Each encounter owns its cursor and committed arrival.
const warning = 2;
const epsilon = 1e-8;

export function advanceWaves(game, tag, waves, state, elapsed, dt = 0) {
  while (state.nextWave < waves.length) {
    const { at, earliest = at, latest = at, enemies } = waves[state.nextWave];
    if (elapsed + epsilon < earliest - warning) break;
    if (state.dueAt == null) {
      let target = at;
      if (earliest !== latest) {
        const survivors = game.enemies.countAliveByTag(tag);
        const mode = game.director?.mode;
        if (mode === "recover" || survivors >= 2) target = latest;
        else if (mode === "push" && survivors === 0) target = earliest;
      }
      if (elapsed + epsilon < target - warning) break;
      // If pressure eased after the usual warning time, allow a fresh
      // countdown starting this tick. Once announced the time is locked.
      state.dueAt = Math.min(latest, Math.max(target, elapsed - dt + warning));
    }
    if (elapsed + epsilon < state.dueAt) break;
    game.enemies.spawnGroup(enemies, tag);
    state.nextWave++;
    state.dueAt = null;
    if (state.nextWave > 1) game.hud.notify(`SECURITY WAVE ${state.nextWave}/${waves.length}`);
  }
}

export function waveWarning(state, elapsed) {
  if (state.dueAt == null) return "";
  const remaining = Math.ceil(state.dueAt - elapsed - epsilon);
  return ` • WAVE IN ${Math.max(1, remaining)}s`;
}
