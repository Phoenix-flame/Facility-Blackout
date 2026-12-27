import { DeterministicRandom } from "../core/DeterministicRandom.js";

function smooth(t) { return t * t * (3 - 2 * t); }
function mix(a, b, t) { return a + (b - a) * t; }

// Wrap grid neighbours before interpolation so the texture repeats at u,v = 1.
export function valueNoise(random, columns, rows) {
  const grid = Float32Array.from({ length:columns * rows }, () => random.range(-1, 1));
  return (u, v) => {
    const x = u * columns, y = v * rows;
    const left = Math.floor(x) % columns, right = (left + 1) % columns;
    const top = Math.floor(y) % rows, bottom = (top + 1) % rows;
    const tx = smooth(x - Math.floor(x)), ty = smooth(y - Math.floor(y));
    return mix(
      mix(grid[top * columns + left], grid[top * columns + right], tx),
      mix(grid[bottom * columns + left], grid[bottom * columns + right], tx),
      ty
    );
  };
}

export function applyTextureNoise(color, height, size, surface, seed, baseRoughness) {
  const roughness = new Uint8ClampedArray(height.length);
  const random = new DeterministicRandom(seed);
  const wood = surface === "crate";
  const concrete = surface === "concrete";
  const broad = valueNoise(random, wood ? 4 : 8, wood ? 32 : 8);
  const grain = valueNoise(random, wood ? 12 : 32, wood ? 64 : 32);
  const contrast = concrete ? .4 : wood ? .32 : .22;
  const depth = concrete ? 60 : wood ? 36 : 24;
  const variation = concrete ? .15 : wood ? .22 : .32;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const noise = .4 * broad(u, v) + .35 * grain(u, v) + .25 * random.range(-1, 1);
      const i = 4 * (y * size + x);
      const tint = 1 + noise * contrast;
      for (let channel = 0; channel < 3; channel++) color[i + channel] *= tint;
      // Raised metal edges polish with wear, while recessed grooves stay matte.
      // Use the original relief before adding grain to the normal map.
      const relief = (height[i] - 128) / 128;
      const wear = relief * (relief > 0 ? .32 : .18);
      const finish = Math.max(.16, baseRoughness - wear + variation * noise);
      // Three.js samples the green channel of the linear roughness texture.
      roughness[i] = roughness[i + 1] = roughness[i + 2] = finish * 255;
      roughness[i + 3] = 255;
      height[i] += noise * depth;
    }
  }
  return roughness;
}
