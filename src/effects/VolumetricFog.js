import { lampBudget } from "./Lighting.js";
import * as THREE from "three";

export function fogUniforms(level) {
  const { camera } = level.game;
  return {
    inverseProjection:{ value:camera.projectionMatrixInverse },
    fogTint:{ value:level.scene.fog.color },
    density:{ value:level.data.id === "storm" ? .008 : .013 },
    waterHeight:{ value:0 },
    elapsed:{ value:0 },
    fogSteps:{ value:12 },
    lampCount:{ value:0 },
    lampPositions:{ value:Array.from({length:lampBudget},() => new THREE.Vector3()) },
    lampColors:{ value:Array.from({length:lampBudget},() => new THREE.Color()) },
    beamOrigin:{ value:new THREE.Vector3() },
    beamDirection:{ value:new THREE.Vector3() },
    beamColor:{ value:new THREE.Color() },
    beamCone:{ value:new THREE.Vector2() },
    shafts:{ value:false },
    sunDirection:{ value:new THREE.Vector3() },
    sunColor:{ value:new THREE.Color() },
    sunMatrix:{ value:new THREE.Matrix4() },
    sunShadow:{ value:null },
    shadows:{ value:false }
  };
}

export function updateFog(u, level) {
  const { game, lighting, scenery } = level;
  const { flashlight } = game;
  u.elapsed.value = lighting.time;
  u.fogSteps.value = game.adaptive.fogSteps;
  u.waterHeight.value = scenery?.water?.position.y ?? 0;
  let count = 0;
  for (const lamp of game.lowCostLights) {
    if (!lamp.visible || lamp.intensity <= 0 || !lamp.layers.test(game.camera.layers) ||
        !level.visibility.pointVisible(lamp.position,4.5)) continue;
    u.lampPositions.value[count].setFromMatrixPosition(lamp.matrixWorld);
    u.lampColors.value[count].copy(lamp.color).multiplyScalar(lamp.intensity * .32);
    count++;
  }
  u.lampCount.value = count;
  const sun = lighting.directional;
  u.shafts.value = game.settings.lightShafts;
  u.sunDirection.value.subVectors(sun.position, sun.target.position).normalize();
  u.sunColor.value.copy(sun.color).multiplyScalar(sun.intensity * .035);
  u.shadows.value = sun.castShadow && !!sun.shadow.map;
  u.sunShadow.value = sun.shadow.map?.texture ?? null;
  u.sunMatrix.value.copy(sun.shadow.matrix);
  u.beamOrigin.value.setFromMatrixPosition(flashlight.matrixWorld);
  u.beamDirection.value.setFromMatrixPosition(flashlight.target.matrixWorld).sub(u.beamOrigin.value).normalize();
  u.beamColor.value.copy(flashlight.color).multiplyScalar(flashlight.visible ? flashlight.intensity * .012 : 0);
  u.beamCone.value.set(Math.cos(flashlight.angle), Math.cos(flashlight.angle * (1 - flashlight.penumbra)));
}

// Integrate scattering up to the nearest opaque surface or the waterline.
export const fogShader = `
  uniform sampler2D sceneDepth, sunShadow;
  uniform mat4 inverseProjection, sunMatrix;
  uniform vec3 fogTint, sunColor, beamOrigin, beamDirection, beamColor;
  uniform vec2 beamCone;
  uniform bool shadows, shafts;
  uniform vec3 sunDirection;
  uniform float density, elapsed, waterHeight;
  uniform int lampCount, fogSteps;
  uniform vec3 lampPositions[MAX_LAMPS], lampColors[MAX_LAMPS];

  float sunlight(vec3 p) {
    if (!shadows) return 1.;
    vec3 uvz = (sunMatrix * vec4(p, 1.)).xyz;
    if (any(lessThan(uvz, vec3(0.))) || any(greaterThan(uvz, vec3(1.)))) return 1.;
    float stored = unpackRGBAToDepth(texture2D(sunShadow, uvz.xy));
    return step(uvz.z - .0005, stored);
  }

  vec3 lighting(vec3 p, float forwardScatter) {
    vec3 light = fogTint + sunColor * sunlight(p) * forwardScatter;
    for (int i = 0; i < lampCount; i++) {
      vec3 delta = p - lampPositions[i];
      float d2 = dot(delta, delta);
      float falloff = max(0., 1. - .05 * d2);
      float glow = falloff * falloff / (1. + d2);
      // Ceiling fixtures throw a slotted, widening shaft into the dust.
      if (shafts && lampPositions[i].y > 2. && delta.y < 0. && d2 < 20.) {
        vec2 uv = delta.xz / (vec2(.65, .12) - delta.y * vec2(.43, .36));
        float cone = 1. - smoothstep(.42, 1., dot(uv, uv));
        glow += cone * falloff * (.86 + .14 * cos(uv.x * 17.));
      }
      light += lampColors[i] * glow;
    }
    vec3 beam = p - beamOrigin;
    float angle = dot(normalize(beam), beamDirection);
    float cone = smoothstep(beamCone.x, beamCone.y, angle);
    return light + beamColor * cone / (1. + .18 * dot(beam, beam));
  }

  vec4 fogLight(vec2 uv) {
    float depth = texture2D(sceneDepth, uv).r;
    vec4 view = inverseProjection * vec4(uv * 2. - 1., depth * 2. - 1., 1.);
    vec3 ray = (view.xyz / view.w) * mat3(viewMatrix);
    float distanceToScene = min(length(ray), 36.);
    ray = normalize(ray);
    // Transparent floodwater leaves the floor in the depth buffer.
    if (waterHeight > 0. && ray.y < 0.)
      distanceToScene = min(distanceToScene, (waterHeight - cameraPosition.y) / ray.y);

    float stride = distanceToScene / float(fogSteps);
    // A stable substep offset breaks up bands without temporal flicker.
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    float forwardScatter = shafts ? 1. + 9. * pow(max(dot(ray, sunDirection), 0.), 8.) : 1.;
    float transmittance = 1.;
    vec3 scatter = vec3(0.);
    for (int i = 0; i < fogSteps; i++) {
      vec3 p = cameraPosition + ray * ((float(i) + jitter) * stride);
      float drift = sin(p.x * .73 + p.z * .42 + elapsed * .27)
                  * sin(p.y * 1.65 - p.z * .61 + elapsed * .19);
      float layer = 1. - smoothstep(.2, 4., p.y);
      float amount = density * (.27 + layer * (.85 + .44 * drift));
      float opacity = 1. - exp(-amount * stride);
      scatter += lighting(p, forwardScatter) * (transmittance * opacity);
      transmittance *= 1. - opacity;
    }
    return vec4(scatter, transmittance);
  }
`;
