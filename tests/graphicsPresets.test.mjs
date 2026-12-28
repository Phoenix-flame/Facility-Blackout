import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/data/gameConfig.js";
import { GRAPHICS_PRESETS, graphicsPreset } from "../src/data/graphicsPresets.js";

test("each preset round trips without resetting personal settings", () => {
  const personal = { resolution:"native", volume:.4, fov:95, lightning:false, shake:false, sensitivity:.9,
    minimap:false, enemySight:false, enemyDebug:true };
  const settings = { ...DEFAULT_SETTINGS, ...personal };
  assert.equal(graphicsPreset(settings), "ultra");
  for (const [name, preset] of Object.entries(GRAPHICS_PRESETS)) {
    Object.assign(settings, preset);
    assert.equal(graphicsPreset(settings), name);
    for (const [key, value] of Object.entries(personal)) assert.equal(settings[key], value);
    assert.ok(!settings.lightShafts || settings.volumetricFog);
  }
  settings.shadows = false;
  assert.equal(graphicsPreset(settings), "custom");
});
