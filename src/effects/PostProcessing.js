import { HalfResolution, reconstructLighting } from "./HalfResolution.js";
import { TemporalAA } from "./TemporalAA.js";
import { screenRays, contactShadows } from "./ScreenRays.js";
import { TILE } from "../data/worldConfig.js";
import { viewPointShader } from "./ScreenSpaceAO.js";
import * as THREE from "three";
import { fogUniforms, updateFog } from "./VolumetricFog.js";
import { EmissiveBloom, bloomShader } from "./EmissiveBloom.js";

// Shadow and highlight multipliers in linear display space, then saturation.
const grades = {
  facility: [[.90,1.14,1.32], [1.12,1.02,.86], 1.07],
  flood:    [[.82,1.13,1.18], [.94,1.10,1.03], .92],
  echo:     [[1.14,.99,1.25], [1.09,.98,1.06], .93],
  storm:    [[.85,1.01,1.24], [1.12,1.01,.92], 1.06]
};

const outputColor = `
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
`;

const displayShader = `
  varying vec2 screenUV;
  uniform sampler2D sceneColor;
  uniform bool grade;
  uniform vec3 shadowTint, highlightTint;
  uniform float saturation;
  void main() {
    gl_FragColor = vec4(texture2D(sceneColor,screenUV).rgb,1.);
    ${outputColor}
  }
`;

// The main camera shares one capture for fog, bloom and tone mapping. Reflections
// render directly into their own targets and never run the screen effects.
export class PostProcessing {
  constructor(level) {
    this.level = level;
    const { targets } = level.game;
    this.bloom = new EmissiveBloom(targets);
    this.bloom.register(level.group);
    this.target = targets.get("scene",{depthBuffer:true});
    const [shadows, lights, saturation] = grades[level.data.id] ?? grades.facility;
    const uniforms = {
      grade:{ value:false },
      temporal:{ value:false },
      shadowTint:{ value:new THREE.Vector3(...shadows) },
      highlightTint:{ value:new THREE.Vector3(...lights) },
      saturation:{ value:saturation },
      sceneColor:{ value:this.target.texture },
      useFog:{ value:true },
      useLighting:{value:false},
      lightingMap:{value:null},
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
      uniforms,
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
        uniform bool grade, temporal;
        uniform vec3 shadowTint, highlightTint;
        uniform float saturation;
        varying vec2 screenUV;
        uniform sampler2D sceneColor;
        uniform sampler2D sceneDepth;
        uniform mat4 inverseProjection;
        uniform vec3 sunDirection;
        ${reconstructLighting}
        ${viewPointShader}
        ${screenRays}
        ${contactShadows}
        void main() {
          vec3 color = texture2D(sceneColor, screenUV).rgb;
          if (useContactShadows) color *= shortShadow(viewPoint(screenUV));
          if (useLighting) {
            vec4 light = lightAt(screenUV,-viewPoint(screenUV).z);
            color = color * light.a + light.rgb;
          }
          if (useBloom) color += bloom(screenUV);
          gl_FragColor = vec4(color, 1.);
          if (!temporal) {
            ${outputColor}
          }
        }
      `
    }));
    this.quad.frustumCulled = false;
    this.half = new HalfResolution(targets,this.quad);
    this.temporal = new TemporalAA(targets, this.quad, level.game.camera, displayShader);
  }

  invalidate() {
    this.temporal.reset();
    this.level.visibility.revision++;
  }

  render() {
    const { game, scene } = this.level;
    const { renderer, camera, settings } = game;
    this.level.visibility.update();
    game.particles.prepare(this.level.visibility);
    game.explosions.prepare(this.level.visibility);
    game.smokeAndDebris.prepare(this.level.visibility);
    this.level.lighting.prepareContacts();
    this.level.lighting.budgetLights();
    this.level.lighting.prepareShadows();
    const u = this.quad.material.uniforms;
    const { zoneManager, zoneMaterials, scenery, data } = this.level;
    // Leave floodwater and the rooftop film to their planar reflectors.
    u.useSSR.value = settings.ssr && !scenery?.water?.visible && !(data.id === "storm" && settings.reflections);
    if (u.useSSR.value) {
      const floor = zoneMaterials[zoneManager.currentId].floor;
      u.floorFinish.value = floor.roughnessMap;
      u.floorNormals.value = floor.normalMap;
    }
    u.temporal.value = settings.taa;
    if (!settings.taa) this.temporal.reset();
    if (!settings.taa && !settings.contactShadows && !u.useSSR.value && !settings.colorGrading &&
        !settings.ssao && !settings.volumetricFog && !settings.bloom && !settings.aces) {
      renderer.render(scene, camera);
      return;
    }
    const { width, height } = renderer.domElement;
    u.grade.value = settings.colorGrading;
    u.useFog.value = settings.volumetricFog;
    u.useAO.value = settings.ssao;
    u.useLighting.value = u.useFog.value || u.useSSR.value || u.useAO.value;
    u.useContactShadows.value = settings.contactShadows;
    u.useBloom.value = settings.bloom;
    this.target.setSize(width, height);
    if (settings.taa) this.temporal.begin(camera,width,height);
    try {
      this.bloom.writeMask.value = settings.bloom;
      renderer.setRenderTarget(this.target);
      renderer.render(scene, camera);
      this.bloom.writeMask.value = false;
      u.bloomMap.value = settings.bloom ? this.bloom.render(renderer, camera, this.target) : null;
      if (u.useFog.value || u.useContactShadows.value) updateFog(u, this.level);
      if (u.useLighting.value) this.half.render(renderer,camera,width,height);
      if (settings.taa) this.temporal.finish(renderer,camera,this.quad);
      else {
        renderer.setRenderTarget(null);
        renderer.render(this.quad, camera);
      }
    } finally {
      this.bloom.writeMask.value = false;
      if (settings.taa) this.temporal.restore(camera);
      renderer.setRenderTarget(null);
    }
  }

  dispose() {
    this.half.dispose();
    this.temporal.dispose();
    this.bloom.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
