import test from "node:test";
import assert from "node:assert/strict";
import { RenderStats } from "../src/effects/RenderStats.js";

test("frame stats cover all passes without requiring a GPU timer", () => {
  const info = { autoReset:true, render:{}, reset(){ this.render.calls = 0; } };
  const stats = new RenderStats({info,getContext:()=>({getExtension:()=>null})});
  stats.begin(.025,true);
  info.render.calls += 100;
  info.render.calls += 3;
  info.render.triangles = 500;
  stats.end();
  assert.equal(info.autoReset,false);
  assert.equal(stats.calls,103);
  assert.equal(stats.triangles,500);
  assert.equal(stats.frameMs,25);
  assert.equal(stats.gpuMs,null);
});
