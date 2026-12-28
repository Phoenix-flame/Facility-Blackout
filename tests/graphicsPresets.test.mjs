import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/data/gameConfig.js";
import { GRAPHICS_PRESETS, graphicsPreset, loadSettings } from "../src/data/graphicsPresets.js";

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

test("older saves keep their rendering tier and new switches can be overridden", () => {
  for (const [name, preset] of Object.entries(GRAPHICS_PRESETS)) {
    const {ssr,taa,contactShadows,...old} = preset;
    const settings = loadSettings(DEFAULT_SETTINGS,{...old,fov:87});
    assert.equal(graphicsPreset(settings),name);
    assert.equal(settings.fov,87);
    assert.equal(loadSettings(DEFAULT_SETTINGS,{...settings,taa:!taa}).taa,!taa);
  }
  assert.deepEqual(loadSettings(DEFAULT_SETTINGS,{}),DEFAULT_SETTINGS);
  assert.ok(!GRAPHICS_PRESETS.low.taa && !GRAPHICS_PRESETS.low.ssr && !GRAPHICS_PRESETS.low.contactShadows);
});
