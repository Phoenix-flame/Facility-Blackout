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

export const heavyRecovery = .55;

// Give every attack its visible windup, even after a long chase or an interruption.
export function windupTime(type) {
  return type === "heavy" ? .46 : .28;
}

export function attackPose(type, until, age) {
  const heavy = type === "heavy";
  const recovery = heavy ? heavyRecovery : type === "sentry" ? .13 : .32;
  const wind = windupTime(type);
  const release = heavy ? .14 : .085;
  const loading = 1 - smooth(release, wind, until);
  const reach = 1 - smooth(0, release, until);
  return {
    windup:loading * (1 - reach),
    strike:Math.max(reach, 1 - smooth(.025, recovery, age)),
    flash:1 - smooth(.01, .085, age)
  };
}

// Follow the belt around the two end wheels. At the bottom the tread moves
// backwards exactly as fast as the chassis moves forward.
const straight = .72, radius = .22, arc = Math.PI * radius;
export const beltLength = 2 * (straight + arc);
export function treadPose(distance, pose) {
  const d = ((distance % beltLength) + beltLength) % beltLength;
  const side = d < beltLength/2 ? 1 : -1;
  const local = side > 0 ? d : d - beltLength/2;
  const angle = Math.max(0, local - straight) / radius;
  pose.z = side * (Math.min(local, straight) - straight/2 + Math.sin(angle)*radius);
  pose.y = side * Math.cos(angle)*radius;
  pose.angle = angle + (side < 0 ? Math.PI : 0);
  return pose;
}

// Free fall followed by one damped bounce. Sample by elapsed game time so
// the landing doesn't change at lower frame rates or during slow motion.
export function droneFall(age, height) {
  const gravity = 9.81;
  const impact = Math.sqrt(2 * height / gravity);
  if (age < impact) return .5 * gravity * age * age;
  const t = age - impact;
  return height - Math.max(0, gravity * t * (.21 * impact - .5 * t));
}
