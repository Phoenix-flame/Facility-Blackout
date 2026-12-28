// Only rendering costs change with the preset. Keep display, accessibility
// and input preferences independent of GPU quality.
const low = {
  shadows:false, taa:false, contactShadows:false, ssr:false, reflections:false, ssao:false, parallax:false,
  volumetricFog:false, lightShafts:false, bloom:false, aces:false, colorGrading:false
};
const medium = { ...low, shadows:true, bloom:true, aces:true, colorGrading:true };
const high = { ...medium, reflections:true, volumetricFog:true, lightShafts:true, contactShadows:true, taa:true };
const ultra = { ...high, ssao:true, parallax:true, ssr:true };

export const GRAPHICS_PRESETS = { low, medium, high, ultra };

export function graphicsPreset(settings) {
  return Object.keys(GRAPHICS_PRESETS).find(name =>
    Object.entries(GRAPHICS_PRESETS[name]).every(([key, value]) => settings[key] === value)
  ) ?? "custom";
}

// Older saves contain the original preset switches. Preserve their quality
// tier when adding new passes, including Low's direct render path.
export function loadSettings(defaults, saved) {
  const settings = { ...defaults, ...saved };
  if (saved.ssao !== undefined && saved.taa === undefined) {
    const tier = Object.values(GRAPHICS_PRESETS).find(preset =>
      Object.entries(preset).every(([key,value]) => saved[key] === undefined || saved[key] === value)
    );
    for (const key of ["ssr","taa","contactShadows"]) {
      settings[key] = saved[key] ?? tier?.[key] ?? false;
    }
  }
  return settings;
}
