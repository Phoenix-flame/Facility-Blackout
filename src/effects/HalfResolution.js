import { screenRays, reflections } from "./ScreenRays.js";
import { viewPointShader, ssaoShader } from "./ScreenSpaceAO.js";
import { lampBudget } from "./Lighting.js";
import * as THREE from "three";
import { fogShader } from "./VolumetricFog.js";

// RGB adds incoming light, alpha multiplies the full-resolution surface.
// Reject neighbours across depth edges, e.g. a railing against distant fog.
export const reconstructLighting = `
  uniform sampler2D lightingMap;
  uniform bool useLighting;

  vec4 lightAt(vec2 uv, float distanceZ) {
    vec2 grid = vec2(textureSize(lightingMap,0));
    vec2 full = vec2(textureSize(sceneDepth,0));
    vec2 pixel = uv*grid-.5;
    vec2 base = floor(pixel);
    vec2 f = fract(pixel);
    vec4 sum = vec4(0.);
    float total = 0.;
    for (int j=0;j<2;j++) for (int i=0;i<2;i++) {
      vec2 offset = vec2(i,j);
      vec2 tap = (base+offset+.5)/grid;
      vec2 weight = mix(1.-f,f,offset);
      float depth = texture2D(sceneDepth,(floor(tap*full)+.5)/full).r;
      float z = 1. / (inverseProjection[2][3]*(depth*2.-1.) + inverseProjection[3][3]);
      float diff = abs(z-distanceZ)/(.08+.024*distanceZ);
      float w = weight.x*weight.y / (1. + diff*diff);
      sum += w * texture2D(lightingMap,tap);
      total += w;
    }
    return total > .003 ? sum/total : vec4(0.,0.,0.,1.);
  }
`;

export class HalfResolution {
  constructor(targets,quad) {
    this.target = targets.get("lighting");
    const uniforms = quad.material.uniforms;
    uniforms.lightingMap.value = this.target.texture;
    this.pass = new THREE.Mesh(quad.geometry,new THREE.ShaderMaterial({
      depthTest:false, depthWrite:false, uniforms, defines:{MAX_LAMPS:lampBudget},
      vertexShader:quad.material.vertexShader,
      fragmentShader:`
        #include <packing>
        varying vec2 screenUV;
        uniform sampler2D sceneColor;
        uniform bool useFog;
        ${fogShader}
        ${viewPointShader}
        ${ssaoShader}
        ${screenRays}
        ${reflections}
        void main() {
          vec2 size = vec2(textureSize(sceneDepth,0));
          vec2 uv = (floor(screenUV*size)+.5)/size;
          vec4 layer = useSSR ? reflectedFloor(viewPoint(uv)) : vec4(0.,0.,0.,1.);
          if (useAO) layer *= contactVisibility(uv);
          if (useFog) {
            vec4 fog = fogLight(uv);
            layer = layer*fog.a + vec4(fog.rgb,0.);
          }
          gl_FragColor = layer;
        }
      `
    }));
    this.pass.frustumCulled = false;
  }

  render(renderer,camera,width,height) {
    this.target.setSize(Math.ceil(width/2),Math.ceil(height/2));
    renderer.setRenderTarget(this.target);
    renderer.render(this.pass,camera);
  }

  dispose() { this.pass.material.dispose(); }
}
