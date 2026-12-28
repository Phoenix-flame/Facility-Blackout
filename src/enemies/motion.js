// Distances are in world metres. Advance gait from displacement after collision
// resolution so blocked actors stop stepping and slow motion preserves stride.
export const cycleLength = { crawler:1.04, heavy:1.16, drone:2, sentry:1 };
const tau = 2 * Math.PI;

export function smooth(start, end, value) {
  const x = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export function turnDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// During stance, cancel the body's forward travel. Swing the foot back to
// its next contact with continuous velocity at lift-off and touchdown.
export function footStep(stride, length, pace, offset) {
  const phase = (stride / tau + offset) % 1;
  const stance = .56;
  const swing = Math.max(0, (phase - stance) / (1 - stance));
  const forward = length * pace * (stance / 2 - phase + smooth(0, 1, swing));
  const lift = 16 * swing ** 2 * (1 - swing) ** 2 * pace;
  return { forward, lift };
}

export function attackPose(type, until, age) {
  const heavy = type === "heavy";
  const recovery = heavy ? .55 : type === "sentry" ? .13 : .32;
  const wind = heavy ? .46 : .28;
  const release = heavy ? .14 : .085;
  const loading = 1 - smooth(release, wind, until);
  const reach = 1 - smooth(0, release, until);
  return {
    windup:loading * (1 - reach),
    strike:Math.max(reach, 1 - smooth(.025, recovery, age)),
    flash:1 - smooth(.01, .085, age)
  };
}
