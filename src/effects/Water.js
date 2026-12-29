import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { TILE } from "../data/worldConfig.js";

// One reflector per wet chapter. Reflector clips the mirrored view to the
// plane, hides the plane during capture and reuses the main pass's shadows.
function reflectivePlane(level, elevation, fragmentShader) {
  const { size } = level.data;
  const width = size.width * TILE, depth = size.height * TILE;
  const mesh = new Reflector(new THREE.PlaneGeometry(width, depth), {
    multisample:0,
    shader:{
      uniforms:Reflector.ReflectorShader.uniforms,
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec3 world;
        void main() {
          projected = textureMatrix * vec4(position, 1.);
          vec4 p = modelMatrix * vec4(position, 1.);
          world = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }
      `,
      fragmentShader:`
        uniform sampler2D tDiffuse;
        uniform bool reflectScene;
        varying vec4 projected;
        varying vec3 world;
        vec3 reflection(vec2 distortion) {
          if (!reflectScene) return vec3(.022, .115, .18);
          vec2 uv = projected.xy / projected.w;
          vec2 border = min(uv, 1. - uv);
          float fade = smoothstep(0., .04, min(border.x, border.y));
          return texture2D(tDiffuse, uv + fade * distortion).rgb;
        }
      ` + fragmentShader
    }
  });
  mesh.position.set(width / 2, elevation, depth / 2);
  mesh.rotation.x = -Math.PI / 2;
  mesh.material.transparent = true;
  mesh.material.depthWrite = false;
  mesh.renderOrder = 1;

  const target = mesh.getRenderTarget();
  if (!level.game.renderer.extensions.has("EXT_color_buffer_float")) target.texture.type = THREE.UnsignedByteType;
  const capture = mesh.onBeforeRender;
  const eye = new THREE.Vector3(), rotation = new THREE.Quaternion();
  let lastTime = -Infinity, lastHeight, lastZoom, revision;
  mesh.material.uniforms.reflectScene = { value:true };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    mesh.material.uniforms.reflectScene.value = level.game.settings.reflections;
    if (!level.game.settings.reflections) {
      lastTime = -Infinity;
      return;
    }
    const { width, height } = renderer.domElement;
    const scale = Math.min(.5, 640 / width, 360 / height);
    const w = Math.max(1,Math.round(width*scale)), h = Math.max(1,Math.round(height*scale));
    const time = level.lighting.time;
    // The texture and its projection matrix must stay paired. Reuse both
    // between captures while the wave shader keeps moving at display rate.
    if (time-lastTime < 1/level.game.adaptive.reflectionHz-1e-6 && revision === level.visibility.revision &&
        target.width === w && target.height === h && lastZoom === camera.zoom &&
        Math.abs(lastHeight-mesh.position.y)<.01 && eye.distanceToSquared(camera.position)<.0225 &&
        rotation.angleTo(camera.quaternion)<.035 && !level.game.weapons.flash &&
        !level.scenery.flash && level.game.explosions.light.intensity<1) return;
    target.setSize(w,h);
    capture.call(mesh, renderer, scene, camera);
    eye.copy(camera.position);
    rotation.copy(camera.quaternion);
    lastTime = time;
    lastHeight = mesh.position.y;
    lastZoom = camera.zoom;
    revision = level.visibility.revision;
  };
  mesh.material.addEventListener("dispose", () => target.dispose());
  return mesh;
}

const waterWaves = `
  vec2 waterWaves(vec2 p, float t) {
    vec2 waves = sin(p * vec2(5., 8.) + t * vec2(1., -1.3));
    return waves + .45 * sin(vec2(p.x + p.y, p.x - p.y) * 13. + 2. * t);
  }
`;

// The gaps between the nearest two moving wave cells form bright filaments.
// Project onto the receiving surface so the light stays attached to the world.
const caustics = `
  uniform float waterTime;
  uniform vec3 waterPosition;
  ${waterWaves}
  float causticLight(vec3 point, float depth) {
    vec2 p = point.xz + depth * vec2(.45, -.32);
    vec2 grid = p * 1.35 + .1 * waterWaves(p, waterTime);
    vec2 cell = floor(grid);
    vec2 local = fract(grid);
    vec2 nearest = vec2(8.);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 offset = vec2(float(x), float(y));
        vec2 id = cell + offset;
        vec2 phase = vec2(dot(id, vec2(13.1, 7.7)), dot(id, vec2(5.3, 17.9)));
        vec2 delta = offset + .5 + .32 * sin(phase + waterTime * vec2(.83, -.67)) - local;
        float d = dot(delta, delta);
        nearest = vec2(min(nearest.x, d), min(nearest.y, max(nearest.x, d)));
      }
    }
    vec2 distances = sqrt(nearest);
    float gap = distances.y - distances.x;
    return 1. - smoothstep(0., .12, gap) + .22 * (1. - smoothstep(0., .32, gap));
  }
`;

function addCaustics(material, water) {
  // Preserve the floor's separate tile and room occlusion shader.
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ":caustics";
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.waterTime = water.material.uniforms.elapsed;
    shader.uniforms.waterPosition = { value:water.position };
    shader.fragmentShader = caustics + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec3 receiver = cameraPosition - vViewPosition * mat3(viewMatrix);
      float depth = waterPosition.y - receiver.y;
      float footprint = length(fwidth(receiver.xz));
      if (waterPosition.y > 0. && depth > 0. && footprint < .24) {
        float fade = smoothstep(0., .3, depth) * (1. - smoothstep(.05, .24, footprint));
        outgoingLight += totalDiffuse * vec3(.8, 2.4, 2.6) * fade * causticLight(receiver, depth);
      }
      #include <opaque_fragment>`
    );
  };
}

export function makeWater(level) {
  const mesh = reflectivePlane(level, .34, `
    uniform float elapsed;
    uniform vec4 disturbances[8]; // World XZ, start time, strength
    ${waterWaves}
    void main() {
      vec2 p = world.xz;
      float t = elapsed;
      vec2 waves = waterWaves(p, t);
      waves += .32 * sin(p.yx * 27. + waves * 3. - t * 1.5);
      float foam = 0.;
      for (int i = 0; i < 8; i++) {
        vec4 ripple = disturbances[i];
        float age = t - ripple.z;
        if (age >= 1.3 || ripple.w <= 0.) continue;
        vec2 delta = p - ripple.xy;
        float r = length(delta);
        float front = r - age * 1.7;
        float pulse = ripple.w * (1. - smoothstep(.1, 1.3, age))
                    * (1. - smoothstep(.04, .39, abs(front)));
        waves += delta / max(.035, r) * (pulse * 2.4 * sin(front * 28.));
        foam += pulse * (1. - smoothstep(.01, .065, abs(front)));
      }
      vec3 n = normalize(vec3(waves.x * .043, 1., waves.y * .052));
      vec3 eye = normalize(cameraPosition - world);
      float fresnel = pow(1. - clamp(dot(eye, n), 0., 1.), 3.);
      vec3 water = vec3(.006,.064,.11) + vec3(.009,.026,.037) * smoothstep(.7,1.7,waves.y);
      vec3 reflected = reflection(waves * vec2(.006, .012));
      vec3 color = mix(water, reflected, .34 + .55 * fresnel);
      color += vec3(.16,.36,.45) * foam;
      float distanceFade = smoothstep(13.,47.,distance(cameraPosition, world));
      gl_FragColor = vec4(mix(color, vec3(.003,.019,.04), distanceFade), .54 + .34 * fresnel);
      #include <colorspace_fragment>
    }
  `);
  mesh.material.uniforms.elapsed = { value:0 };
  mesh.material.uniforms.disturbances = { value:Array.from({ length:8 }, () => new THREE.Vector4(0,0,0,0)) };
  const receivers = new Set();
  level.group.traverse(object => {
    if (object.isMesh && object.material.isMeshStandardMaterial) receivers.add(object.material);
  });
  for (const material of receivers) addCaustics(material, mesh);
  return mesh;
}

// Keep the rooftop's existing shaded metal visible beneath a thin wet film.
export function makeWetRoof(level) {
  const mesh = reflectivePlane(level, .005, `
    uniform sampler2D finish;
    uniform sampler2D surfaceNormal;
    uniform float tile;
    void main() {
      if (!reflectScene) discard;
      vec2 uv = vec2(world.x, -world.z) / tile;
      float roughness = texture2D(finish, uv).g;
      vec2 slope = texture2D(surfaceNormal, uv).xy * 2. - 1.;
      vec3 eye = normalize(cameraPosition - world);
      float fresnel = pow(1. - clamp(eye.y, 0., 1.), 3.);
      float wetness = 1. - smoothstep(.25, .65, roughness);
      gl_FragColor = vec4(reflection(slope * .04), wetness * (.08 + .52 * fresnel));
      #include <colorspace_fragment>
    }
  `);
  const floor = level.zoneMaterials.storm.floor;
  mesh.material.uniforms.finish = { value:floor.roughnessMap };
  mesh.material.uniforms.surfaceNormal = { value:floor.normalMap };
  mesh.material.uniforms.tile = { value:TILE };
  return mesh;
}
