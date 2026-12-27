import * as THREE from "three";

// Store inverse emission strength in the opaque scene's alpha channel. Depth
// testing masks occluded lights without drawing the world a second time.
export class EmissiveBloom {
  constructor(format) {
    this.sources = new WeakSet();
    this.writeMask = { value:false };
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      ...format, depthBuffer:false,
      generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter
    });
    this.extract = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest:false, depthWrite:false,
      uniforms:{ source:{ value:null } },
      vertexShader:`
        varying vec2 screenUV;
        void main() {
          screenUV = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }
      `,
      fragmentShader:`
        varying vec2 screenUV;
        uniform sampler2D source;
        vec3 emission(vec2 uv) {
          vec4 pixel = texture2D(source, uv);
          // Additive particles may raise HDR alpha above one.
          return pixel.rgb * max(0., 1. - pixel.a);
        }
        void main() {
          vec2 offset = .5 / vec2(textureSize(source, 0));
          vec3 sum = emission(screenUV + offset) + emission(screenUV - offset)
                   + emission(screenUV + vec2(offset.x, -offset.y))
                   + emission(screenUV + vec2(-offset.x, offset.y));
          gl_FragColor = vec4(sum * .25, 1.);
        }
      `
    }));
    this.extract.frustumCulled = false;
  }

  register(root) {
    root.traverse(object => {
      if (object.isMesh) this.registerMaterial(object.material);
    });
  }

  registerMaterial(material) {
    if (this.sources.has(material) || material.transparent) return;
    // Untextured, unlit meshes are lamps, indicators, eyes and projectiles.
    // Exclude the sky, distant windows, screen lettering and transparent FX.
    const unlit = material.isMeshBasicMaterial && !material.map && material.fog;
    if (!unlit && !material.isMeshStandardMaterial) return;
    this.sources.add(material);
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + ":emission";
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.writeBloomMask = this.writeMask;
      shader.fragmentShader = "uniform bool writeBloomMask;\n" + shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        if (writeBloomMask) {
          vec3 emission = ${unlit ? "outgoingLight" : "totalEmissiveRadiance"};
          float peak = max(emission.r, max(emission.g, emission.b));
          gl_FragColor.a = 1. - smoothstep(.10, .72, peak);
        }`
      );
    };
  }

  render(renderer, camera, source) {
    this.target.setSize(Math.ceil(source.width / 2), Math.ceil(source.height / 2));
    this.extract.material.uniforms.source.value = source.texture;
    renderer.setRenderTarget(this.target);
    renderer.render(this.extract, camera);
    return this.target.texture;
  }

  dispose() {
    this.target.dispose();
    this.extract.geometry.dispose();
    this.extract.material.dispose();
  }
}

// Average overlapping footprints at several scales for a tight core and
// a broader halo. Keep the apparent glow radius stable across resolutions.
export const bloomShader = `
  uniform sampler2D bloomMap;
  uniform bool useBloom;
  vec3 glowAt(vec2 uv, float lod) {
    vec2 d = (.65 * exp2(lod)) / vec2(textureSize(bloomMap, 0));
    vec2 e = vec2(d.x, -d.y);
    return .25 * (textureLod(bloomMap, uv + d, lod).rgb + textureLod(bloomMap, uv - d, lod).rgb
                + textureLod(bloomMap, uv + e, lod).rgb + textureLod(bloomMap, uv - e, lod).rgb);
  }
  vec3 bloom(vec2 uv) {
    float base = log2(float(textureSize(bloomMap, 0).y) / 180.);
    return .38 * glowAt(uv, max(0., base + .5))
         + .46 * glowAt(uv, base + 2.)
         + .36 * glowAt(uv, base + 3.5);
  }
`;
