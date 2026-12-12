import * as THREE from "three";
import { TILE } from "../data/worldConfig.js";

// Approximate the reflection of the pump hall lights on a perturbed water
// surface. No reflection camera or second scene render is required.
export function makeWater(level) {
  const size = level.data.size;
  const lights = level.game.lowCostLights.map(light => light.position);
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    defines:{ LAMPS:lights.length },
    uniforms:{ elapsed:{ value:0 }, lamps:{ value:lights } },
    vertexShader:`
      varying vec3 world;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        world = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader:`
      uniform float elapsed;
      uniform vec3 lamps[LAMPS];
      varying vec3 world;

      void main() {
        vec2 p = world.xz;
        float t = elapsed;
        vec2 waves = sin(p * vec2(5., 8.) + t * vec2(1., -1.3));
        waves += .45 * sin(vec2(p.x + p.y, p.x - p.y) * 13. + 2. * t);
        waves += .32 * sin(p.yx * 27. + waves * 3. - t * 1.5);
        vec3 n = normalize(vec3(waves.x * .043, 1., waves.y * .052));
        vec3 eye = normalize(cameraPosition - world);
        vec3 ray = reflect(-eye, n);
        float fresnel = pow(1. - clamp(dot(eye, n), 0., 1.), 3.);
        vec3 color = mix(vec3(.006,.064,.11), vec3(.023,.16,.235), fresnel);
        color += vec3(.009,.026,.037) * smoothstep(.7,1.7,waves.y);
        float gleam = 0.;
        for (int i = 0; i < LAMPS; i++) {
          vec3 toLight = lamps[i] - world;
          float d2 = dot(toLight, toLight);
          float angle = max(0., dot(ray, normalize(toLight)));
          gleam += (1.5 * pow(angle, 110.) + .15 * pow(angle, 13.)) / (1. + d2 * .04);
        }
        color += vec3(.17,.8,1.) * gleam;
        float distanceFade = smoothstep(13.,47.,distance(cameraPosition, world));
        gl_FragColor = vec4(mix(color, vec3(.003,.019,.04), distanceFade),
          clamp(.45 + fresnel * .26 + gleam, .45, .94));
        #include <colorspace_fragment>
      }
    `
  });
  const width = size.width * TILE, depth = size.height * TILE;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.position.set(width / 2, .34, depth / 2);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}
