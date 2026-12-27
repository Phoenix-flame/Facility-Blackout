const directions = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, 1], [1, -1], [-1, -1]
];

// Estimate how much of the hemisphere is blocked by nearby relief. Only the
// steepest rise in each direction counts, even when a ridge spans many texels.
export function bakeOcclusion(heights, surface, size) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x);
      const origin = heights[i] + 12; // Ignore small grain fluctuations.
      let blocked = 0;
      for (const [dx, dy] of directions) {
        let slope = 0;
        for (let step = 1; step <= 4; step *= 2) {
          const u = (x + dx * step + size) % size;
          const v = (y + dy * step + size) % size;
          slope = Math.max(slope, (heights[4 * (v * size + u)] - origin) / step);
        }
        if (dx && dy) slope *= Math.SQRT1_2;
        blocked += slope / (slope + 64);
      }
      // Three.js reads occlusion from red and roughness from green.
      surface[i] = 255 * (1 - blocked / directions.length);
    }
  }
}
