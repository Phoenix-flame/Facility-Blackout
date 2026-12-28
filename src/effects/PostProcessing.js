import { screenRays } from "./ScreenRays.js";
import { TILE } from "../data/worldConfig.js";
import { ssaoShader } from "./ScreenSpaceAO.js";
import * as THREE from "three";
import { fogShader, fogUniforms, updateFog } from "./VolumetricFog.js";
import { EmissiveBloom, bloomShader } from "./EmissiveBloom.js";

// Shadow and highlight multipliers in linear display space, then saturation.
const grades = {
  facility: [[.90,1.14,1.32], [1.12,1.02,.86], 1.07],
  flood:    [[.82,1.13,1.18], [.94,1.10,1.03], .92],
  echo:     [[1.14,.99,1.25], [1.09,.98,1.06], .93],
  storm:    [[.85,1.01,1.24], [1.12,1.01,.92], 1.06]
};

// The main camera shares one capture for fog, bloom and tone mapping. Reflections
// render directly into their own targets and never run the screen effects.
export class PostProcessing {
  constructor(level) {
    this.level = level;
    // Keep highlights above 1.0 until the final composite on HDR-capable GPUs.
    const { extensions } = level.game.renderer;
    const format = extensions.has("EXT_color_buffer_float") || extensions.has("EXT_color_buffer_half_float")
      ? { type:THREE.HalfFloatType, colorSpace:THREE.LinearSRGBColorSpace }
      : { type:THREE.UnsignedByteType, colorSpace:THREE.SRGBColorSpace };
    this.bloom = new EmissiveBloom(format);
    this.bloom.register(level.group);
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      ...format,
      depthTexture:new THREE.DepthTexture(1, 1)
    });
    const [shadows, lights, saturation] = grades[level.data.id] ?? grades.facility;
    const uniforms = {
      grade:{ value:false },
      shadowTint:{ value:new THREE.Vector3(...shadows) },
      highlightTint:{ value:new THREE.Vector3(...lights) },
      saturation:{ value:saturation },
      sceneColor:{ value:this.target.texture },
      useFog:{ value:true },
      useAO:{ value:false },
      useSSR:{ value:false },
      useContactShadows:{ value:false },
      floorFinish:{ value:null },
      floorNormals:{ value:null },
      tileWidth:{ value:TILE },
      useBloom:{ value:false },
      bloomMap:{ value:null },
      sceneDepth:{ value:this.target.depthTexture },
      ...fogUniforms(level)
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest:false, depthWrite:false,
      uniforms, defines:{ MAX_LAMPS:Math.max(1, level.game.lowCostLights.length) },
      vertexShader:`
        varying vec2 screenUV;
        void main() {
          screenUV = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }
      `,
      fragmentShader:`
        #include <packing>
        ${bloomShader}
        uniform bool useFog, grade;
        uniform vec3 shadowTint, highlightTint;
        uniform float saturation;
        varying vec2 screenUV;
        uniform sampler2D sceneColor;
        ${fogShader}
        ${ssaoShader}
        ${screenRays}
        void main() {
          vec3 color = texture2D(sceneColor, screenUV).rgb;
          if (useSSR) color = reflectedFloor(color, viewPoint(screenUV));
          if (useContactShadows) color *= shortShadow(viewPoint(screenUV));
          if (useAO) color *= contactVisibility(screenUV);
          if (useFog) color = applyFog(color);
          if (useBloom) color += bloom(screenUV);
          gl_FragColor = vec4(color, 1.);
          #include <tonemapping_fragment>
          if (grade) {
            vec3 rgb = gl_FragColor.rgb;
            float luma = dot(rgb, vec3(.2126, .7152, .0722));
            vec3 tint = mix(shadowTint, highlightTint, smoothstep(.015, .42, luma));
            // Roll off the tint around bright lights and lift dark midtones.
            rgb = mix(vec3(luma), rgb, saturation) * mix(tint, vec3(1.), smoothstep(.45, .95, luma));
            gl_FragColor.rgb = max(vec3(0.), rgb * (1. + .17 * (1. - smoothstep(.02, .25, luma))));
          }
          #include <colorspace_fragment>
        }
      `
    }));
    this.quad.frustumCulled = false;
  }

  render() {
    const { game, scene } = this.level;
    const { renderer, camera, settings } = game;
    const u = this.quad.material.uniforms;
    const { zoneManager, zoneMaterials, scenery, data } = this.level;
    // Leave floodwater and the rooftop film to their planar reflectors.
    u.useSSR.value = settings.ssr && !scenery?.water?.visible && !(data.id === "storm" && settings.reflections);
    if (u.useSSR.value) {
      const floor = zoneMaterials[zoneManager.currentId].floor;
      u.floorFinish.value = floor.roughnessMap;
      u.floorNormals.value = floor.normalMap;
    }
    if (!settings.contactShadows && !u.useSSR.value && !settings.colorGrading && !settings.ssao && !settings.volumetricFog && !settings.bloom && !settings.aces) {
      renderer.render(scene, camera);
      return;
    }
    const { width, height } = renderer.domElement;
    u.grade.value = settings.colorGrading;
    u.useFog.value = settings.volumetricFog;
    u.useAO.value = settings.ssao;
    u.useContactShadows.value = settings.contactShadows;
    u.useBloom.value = settings.bloom;
    this.target.setSize(width, height);
    this.bloom.writeMask.value = settings.bloom;
    renderer.setRenderTarget(this.target);
    try {
      renderer.render(scene, camera);
      u.bloomMap.value = settings.bloom ? this.bloom.render(renderer, camera, this.target) : null;
    } finally {
      this.bloom.writeMask.value = false;
      renderer.setRenderTarget(null);
    }

    if (u.useFog.value || u.useContactShadows.value) updateFog(u, this.level);
    renderer.render(this.quad, camera);
  }

  dispose() {
    this.bloom.dispose();
    this.target.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
