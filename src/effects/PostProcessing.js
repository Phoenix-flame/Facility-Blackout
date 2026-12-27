import { ssaoShader } from "./ScreenSpaceAO.js";
import * as THREE from "three";
import { fogShader, fogUniforms, updateFog } from "./VolumetricFog.js";
import { EmissiveBloom, bloomShader } from "./EmissiveBloom.js";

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
    const uniforms = {
      sceneColor:{ value:this.target.texture },
      useFog:{ value:true },
      useAO:{ value:false },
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
        uniform bool useFog;
        varying vec2 screenUV;
        uniform sampler2D sceneColor;
        ${fogShader}
        ${ssaoShader}
        void main() {
          vec3 color = texture2D(sceneColor, screenUV).rgb;
          if (useAO) color *= contactVisibility(screenUV);
          if (useFog) color = applyFog(color);
          if (useBloom) color += bloom(screenUV);
          gl_FragColor = vec4(color, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    }));
    this.quad.frustumCulled = false;
  }

  render() {
    const { game, scene } = this.level;
    const { renderer, camera, settings } = game;
    if (!settings.ssao && !settings.volumetricFog && !settings.bloom && !settings.aces) {
      renderer.render(scene, camera);
      return;
    }
    const { width, height } = renderer.domElement;
    const u = this.quad.material.uniforms;
    u.useFog.value = settings.volumetricFog;
    u.useAO.value = settings.ssao;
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

    if (u.useFog.value) updateFog(u, this.level);
    renderer.render(this.quad, camera);
  }

  dispose() {
    this.bloom.dispose();
    this.target.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
