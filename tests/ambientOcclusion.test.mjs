import assert from "node:assert/strict";
import { bakeOcclusion } from "../src/level/ambientOcclusion.js";

const size = 16;
const heights = new Uint8ClampedArray(size * size * 4).fill(128);
const surface = new Uint8ClampedArray(heights.length).fill(90);
const index = (x, y) => 4 * (y * size + x);

bakeOcclusion(heights, surface, size);
for (let i = 0; i < surface.length; i += 4) {
  assert.deepEqual(Array.from(surface.slice(i, i + 4)), [255, 90, 90, 90]);
}

// A bolt at the corner casts the same occlusion onto each neighbouring tile.
heights[0] = 240;
heights[index(8, 8)] = 0;
bakeOcclusion(heights, surface, size);
assert.equal(surface[0], 255);
assert.ok(surface[index(8, 8)] < surface[index(1, 0)]);
assert.ok(surface[index(1, 0)] < surface[index(2, 0)]);
assert.ok(surface[index(2, 0)] < 255);
assert.equal(surface[index(1, 0)], surface[index(size - 1, 0)]);
assert.equal(surface[index(0, 1)], surface[index(0, size - 1)]);
assert.equal(surface[index(1, 1)], surface[index(size - 1, size - 1)]);
assert.equal(surface[index(8, 8) + 1], 90);
console.log("Ambient occlusion tests passed.");
