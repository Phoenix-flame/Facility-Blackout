const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function calculateMissionRank(stats) {
  const accuracy = stats.shotsFired ? stats.shotsHit / stats.shotsFired : 0;
  const optionalTotal = Math.max(1, stats.optionalTotal || 0);
  const optionalRatio = clamp((stats.optionalCompleted || 0) / optionalTotal, 0, 1);
  const components = {
    time: clamp(1 - Math.max(0, stats.time - 150) / 240, 0, 1) * 25,
    accuracy: clamp(accuracy, 0, 1) * 25,
    secrets: stats.hasSecret === false ? 0 : stats.secretsFound > 0 ? 15 : 0,
    damage: clamp(1 - stats.damageReceived / 140, 0, 1) * 20,
    optional: optionalRatio * (stats.hasSecret === false ? 30 : 15)
  };
  const score = Math.round(Object.values(components).reduce((sum, value) => sum + value, 0));
  const rank = score >= 90 ? "S" : score >= 75 ? "A" : score >= 60 ? "B" : score >= 45 ? "C" : "D";
  return { rank, score, accuracy: Math.round(accuracy * 100), optionalRatio, components };
}

export function isBetterRank(next, current) {
  const order = { S: 5, A: 4, B: 3, C: 2, D: 1 };
  return (order[next] || 0) > (order[current] || 0);
}
