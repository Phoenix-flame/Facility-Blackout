import assert from "node:assert/strict";
import { DeterministicRandom } from "../src/core/DeterministicRandom.js";
import { applyTextureNoise, valueNoise, weatherSurface } from "../src/level/textureNoise.js";

const sample = valueNoise(new DeterministicRandom(123), 4, 8);
for (const t of [0, .125, .375, .875, 1]) {
  assert.equal(sample(0, t), sample(1, t));
  assert.equal(sample(t, 0), sample(t, 1));
  assert.ok(Math.abs(sample(.99999, t) - sample(0, t)) < .00001);
  assert.ok(Math.abs(sample(t, .99999) - sample(t, 0)) < .00001);
}

function tile(surface, seed, baseRoughness = .64, relief = 128) {
  const size = 128;
  const color = new Uint8ClampedArray(size * size * 4).fill(128);
  const height = color.slice().fill(relief);
  const roughness = applyTextureNoise(color, height, size, surface, seed, baseRoughness);
  return { color, height, roughness };
}

const wall = tile("wall", 123);
assert.deepEqual(wall, tile("wall", 123));
assert.notDeepEqual(wall, tile("wall", 456));
assert.notDeepEqual(wall, tile("concrete", 123));
assert.notDeepEqual(wall, tile("crate", 123));
assert.ok(wall.color.some(value => value > 128));
assert.ok(wall.height.some(value => value < 128));
for (let i = 0; i < wall.color.length; i += 4) {
  assert.equal(wall.color[i + 3], 128);
  assert.ok((wall.color[i] - 128) * (wall.height[i] - 128) >= 0);
}

const raised = tile("wall", 123, .64, 240);
const recessed = tile("wall", 123, .64, 0);
const wet = tile("floor", 123, .29);
const dry = tile("floor", 123, .68);
const values = new Set();
for (let i = 1; i < wall.roughness.length; i += 4) {
  values.add(wall.roughness[i]);
  assert.equal(wall.roughness[i + 2], 255);
  assert.ok(raised.roughness[i] < wall.roughness[i]);
  assert.ok(recessed.roughness[i] > wall.roughness[i]);
  assert.ok(wet.roughness[i] < dry.roughness[i]);
}
assert.ok(values.size > 1);
assert.deepEqual(wet.color, dry.color);
assert.deepEqual(wet.height, dry.height);

console.log("Texture noise and roughness tests passed.");

function weathered(surface) {
  const maps = tile("wall", 123);
  weatherSurface(maps.color, maps.height, maps.roughness, 128, surface, 123);
  return maps;
}
const corroded = weathered("wall");
assert.deepEqual(corroded, weathered("wall"));
const dusty = weathered("concrete");
assert.notDeepEqual(corroded.color, dusty.color);
assert.ok(corroded.color.some((c,i) => i%4===0 && c>corroded.color[i+2]+45));
assert.ok(corroded.roughness.some((v,i)=> i%4===1 && v>wall.roughness[i]));
for (let i=0;i<dusty.color.length;i+=4) {
  assert.equal(dusty.color[i],dusty.color[i+2]);
  assert.equal(corroded.color[i+3],wall.color[i+3]);
}
