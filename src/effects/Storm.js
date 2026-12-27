import * as THREE from "three";

// Draw a branched bolt just inside the sky dome, behind the rooftop skyline.
export function makeLightning() {
  const vertices = [];
  function fork(x, y, steps, slope) {
    for (let i = 0; i < steps; i++) {
      const next = x + slope + (Math.random() - .5) * 4;
      vertices.push(x, y, -82, next, y - 2, -82);
      x = next;
      y -= 2;
      if (steps > 12 && i % 7 === 4) fork(x, y, 7, i % 2 ? 1.8 : -1.6);
    }
  }
  fork(0, 49, 25, .25);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  const bolt = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color:0xd9edff, fog:false, transparent:true, depthWrite:false, blending:THREE.CustomBlending,
    blendSrc:THREE.SrcAlphaFactor, blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor
  }));
  bolt.visible = false;
  return bolt;
}

export function updateStorm(scenery, dt) {
  const { level, sky, bolt } = scenery;
  const sun = level.lighting.directional;
  scenery.sunIntensity ??= sun.intensity;
  if (!level.game.settings.lightning) scenery.flash = 0;
  else if (scenery.time >= scenery.nextStrike) {
    scenery.flash = 1;
    scenery.nextStrike = scenery.time + 8 + Math.random() * 9;
    bolt.rotation.y = Math.random() * 2.4 - 1.2;
    bolt.scale.x = Math.random() < .5 ? 1 : -1;
  } else scenery.flash = Math.max(0, scenery.flash - dt * 1.8);

  const strength = scenery.flash ** 2;
  bolt.visible = strength > .01;
  bolt.material.opacity = strength;
  sky.material.color.setRGB(1 + .1 * strength, 1 + .32 * strength, 1 + .7 * strength);
  sun.intensity = scenery.sunIntensity + .6 * strength;
}
