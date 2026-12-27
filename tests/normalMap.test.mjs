import assert from "node:assert/strict";
import { normalPixels } from "../src/level/normalMap.js";

// A raised texel at the origin also tests the wrap across both tile edges.
const size = 5;
const heights = new Uint8ClampedArray(size * size * 4);
heights[0] = 255;
const normals = normalPixels(heights, size);
function pixel(x, y) {
  const offset = (y * size + x) * 4;
  return Array.from(normals.slice(offset, offset + 4));
}

assert.deepEqual(pixel(2, 2), [128, 128, 255, 255]);
assert.deepEqual(pixel(1, 0), [218, 128, 218, 255]);
assert.deepEqual(pixel(4, 0), [37, 128, 218, 255]);
assert.deepEqual(pixel(0, 1), [128, 37, 218, 255]);
assert.deepEqual(pixel(0, 4), [128, 218, 218, 255]);

console.log("Normal map tests passed.");
