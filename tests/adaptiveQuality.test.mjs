import test from "node:test";
import assert from "node:assert/strict";
import { AdaptiveQuality } from "../src/effects/AdaptiveQuality.js";
import { DEFAULT_SETTINGS } from "../src/data/gameConfig.js";
import { GRAPHICS_PRESETS } from "../src/data/graphicsPresets.js";

function run(controller,seconds,fps) {
  let changes = 0;
  for (let i=0;i<seconds*fps;i++) if (controller.sample(1/fps)) changes++;
  return changes;
}

test("adaptive rendering is opt-in and independent of presets",()=>{
  assert.equal(DEFAULT_SETTINGS.adaptiveQuality,false);
  for (const preset of Object.values(GRAPHICS_PRESETS)) assert.ok(!("adaptiveQuality" in preset));
});

test("brief dips, inactive gaps and warmup do not lower resolution",()=>{
  const q = new AdaptiveQuality();
  run(q,1.8,30);
  q.sample(3);
  run(q,2,60);
  assert.equal(q.level,0);
  run(q,1,30);
  q.warmup();
  run(q,1.8,30);
  assert.equal(q.level,0);
});

test("sustained misses reduce resolution, with slower recovery and a dead band",()=>{
  const q = new AdaptiveQuality();
  assert.equal(run(q,2.7,30),1);
  assert.deepEqual(q.dimensions(640,360),[576,324]);
  assert.equal(run(q,10,56),0);
  assert.equal(run(q,3,60),0);
  assert.equal(run(q,3,60),1);
  assert.equal(run(q,8,144),0);
  assert.deepEqual(q.dimensions(640,360),[640,360]);
});

test("scale stays bounded, preserves aspect and returns to selected size on reset",()=>{
  const q = new AdaptiveQuality();
  assert.equal(run(q,30,20),4);
  assert.deepEqual(q.dimensions(1920,1200),[1152,720]);
  assert.deepEqual(q.dimensions(320,180),[320,180]);
  assert.deepEqual(q.dimensions(426,240),[320,180]);
  q.reset();
  assert.deepEqual(q.dimensions(426,240),[426,240]);
});

test("adaptive lighting still scales at minimum resolution and restores full sampling",()=>{
  const q = new AdaptiveQuality();
  run(q,30,30);
  assert.equal(q.fogSteps,8);
  assert.equal(q.reflectionHz,20);
  run(q,32,60);
  assert.equal(q.fogSteps,12);
  assert.equal(q.reflectionHz,30);
});
