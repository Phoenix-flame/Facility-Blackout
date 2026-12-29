import * as THREE from "three";
import { WALL_HEIGHT } from "../data/worldConfig.js";
import { DeterministicRandom } from "../core/DeterministicRandom.js";
import { valueNoise } from "../level/textureNoise.js";

const maxBlasts = 4;
const fragmentCount = 44;
const up = new THREE.Vector3(0, 1, 0);

// Tileable turbulence, generated once per scene independently of the gameplay RNG.
function turbulence() {
  const size = 128;
  const rng = new DeterministicRandom(307);
  const octaves = [5, 10, 20, 40, 80].map(n => valueNoise(rng, n, n));
  const pixels = new Uint8Array(size * size);
  for (let i = 0; i < pixels.length; i++) {
    const u = (i % size) / size, v = Math.floor(i / size) / size;
    const value = octaves.reduce((sum, noise, j) => sum + noise(u,v) * .55 ** j, 0);
    pixels[i] = THREE.MathUtils.clamp(128 + 80 * value, 0, 255);
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Each instance follows its own radial path. Expand in view space so the
// billows also face the reflected camera on water and wet roofs.
function cloud(geometry, uniforms, smoke) {
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    defines:{ SMOKE:smoke ? 1 : 0 },
    vertexShader:`
      uniform float age, seed, size;
      varying vec2 local;
      varying float phase;
      void main() {
        float i = float(gl_InstanceID);
        phase = fract(i * .618 + seed);
        float angle = i * 2.4 + seed * 6.28;
        float expansion = 1. - exp(-age * 13.);
        float radius = i == 0. ? 0. : (.4 + phase * .93) * expansion;
        vec3 offset = vec3(cos(angle), 0., sin(angle)) * radius;
        float width = .52 + 1.85 * expansion;
        #if SMOKE
          width += age * .93;
          offset.y = min(1.46, age * (1.45 + phase)) + .2 * sin(i * 5.);
          offset.x += .36 * age;
        #else
          offset.y = age * 1.4 + (.54 + .47 * sin(i * 5.)) * expansion;
          width *= 1. - .36 * age;
        #endif
        vec4 center = modelViewMatrix * vec4(offset * size, 1.);
        center.xy += position.xy * width * size * (i == 0. ? 1.38 : .74 + .33 * phase);
        gl_Position = projectionMatrix * center;
        local = uv * 2. - 1.;
      }
    `,
    fragmentShader:`
      varying vec2 local;
      varying float phase;
      uniform sampler2D turbulence;
      uniform float age;
      uniform vec3 tint;
      void main() {
        vec2 uv = local * .31 + vec2(phase, phase - age * .38);
        float noise = texture2D(turbulence, uv).r;
        noise += .48 * (texture2D(turbulence, uv * 2.6 + age * .41).r - .5);
        float density = 1. - length(local) + .64 * (noise - .5);
        float edge = 1. - smoothstep(.83, 1., length(local));
        #if SMOKE
          float opacity = smoothstep(.08,.38,age) * (1. - smoothstep(.48,2.1,age));
          vec3 color = mix(vec3(.012,.014,.017), vec3(.12,.115,.11), noise * noise);
          color += tint * max(0., .62-age) * (.6 - .3 * local.y);
          gl_FragColor = vec4(color, edge * smoothstep(.03, .85, density) * opacity * .68);
        #else
          float fuel = density - age * (1.14 + phase * .48);
          float heat = clamp(fuel + .32 - age * .84, 0., 1.);
          vec3 color = mix(tint * .6, tint * 3.2, heat);
          color += vec3(2.8,1.8,.72) * smoothstep(.64,1.,heat);
          gl_FragColor = vec4(color, edge * smoothstep(-.06,.22,fuel));
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  if (!smoke) {
    // Decrease the inverse bloom mask by flame coverage. Smoke uses ordinary alpha.
    material.blending = THREE.CustomBlending;
    material.blendSrcAlpha = THREE.ZeroFactor;
    material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }
  const mesh = new THREE.InstancedMesh(geometry, material, smoke ? 7 : 10);
  mesh.frustumCulled = false;
  mesh.renderOrder = smoke ? 2 : 3;
  return mesh;
}

function groundWave(geometry, uniforms) {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 local;
      void main() {
        local = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D turbulence;
      uniform vec3 tint;
      uniform float age;
      varying vec2 local;
      void main() {
        float noise = texture2D(turbulence, local * 1.6).r;
        float r = length(local) + .05 * (noise - .5);
        float wave = 1. - smoothstep(.0,.055,abs(r - .94 * (1. - exp(-age * 6.))));
        wave *= 1. - smoothstep(.05,.46,age);
        float scorch = (1. - smoothstep(.04,.39,r + .16 * (noise - .5))) * .82;
        scorch *= 1. - smoothstep(2.,5.,age);
        gl_FragColor = vec4(mix(vec3(.003),tint * 2.,wave), max(scorch,wave));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export class ExplosionSystem {
  constructor(game) {
    this.game = game;
    this.noise = turbulence();
    this.plane = new THREE.PlaneGeometry(1,1);
    this.shard = new THREE.BoxGeometry(1,1,1);
    this.surface = new THREE.MeshBasicMaterial();
    game.level.effects.bloom.registerMaterial(this.surface);
    this.transform = new THREE.Object3D();
    this.direction = new THREE.Vector3();
    this.color = new THREE.Color();
    this.pool = [];
    // One light follows the brightest active blast. Keep the shader light count stable.
    this.light = new THREE.PointLight(0xff9638, 0, 8);
    game.scene.add(this.light);
  }

  create() {
    const uniforms = {
      turbulence:{value:this.noise}, age:{value:0}, size:{value:1}, seed:{value:0},
      tint:{value:new THREE.Color()}
    };
    const group = new THREE.Group();
    const fire = cloud(this.plane, uniforms, false);
    const smoke = cloud(this.plane, uniforms, true);
    const wave = groundWave(this.plane, uniforms);
    const debris = new THREE.InstancedMesh(this.shard, this.surface, fragmentCount);
    debris.frustumCulled = false;
    debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const pieces = Array.from({length:fragmentCount}, () => ({
      offset:new THREE.Vector3(), velocity:new THREE.Vector3()
    }));
    group.add(fire, smoke, wave, debris);
    const blast = { group, uniforms, fire, smoke, wave, debris, pieces, age:0 };
    this.pool.push(blast);
    return blast;
  }

  spawn(origin, electrical = false) {
    this.game.smokeAndDebris.blast(origin,electrical);
    let blast = this.pool.find(item => !item.group.visible);
    if (!blast) blast = this.pool.length < maxBlasts ? this.create()
      : this.pool.reduce((oldest, item) => item.age > oldest.age ? item : oldest);
    const { level, audio } = this.game;
    const { uniforms, group, wave, pieces } = blast;
    const size = electrical ? .55 : 1;
    level.zoneManager.groups.get(level.zoneManager.zoneIdAtPosition(origin)).add(group);
    group.position.copy(origin);
    group.visible = true;
    blast.age = uniforms.age.value = 0;
    blast.electrical = electrical;
    uniforms.size.value = size;
    uniforms.seed.value = Math.random();
    uniforms.tint.value.setHex(electrical ? 0x33caff : 0xff5309);
    blast.floor = level.floorHeight(origin.x, origin.z) - origin.y;
    wave.position.y = blast.floor + .016;
    wave.scale.setScalar(8 * size);
    for (const [i, piece] of pieces.entries()) {
      const angle = i * 2.4 + uniforms.seed.value * 6.28;
      const speed = (3 + Math.random() * 11) * Math.sqrt(size);
      piece.offset.set(0,0,0);
      piece.velocity.set(Math.cos(angle)*speed, (Math.random()-.14)*10, Math.sin(angle)*speed);
      piece.metal = i % 5 === 0;
      piece.life = piece.metal ? 1.5 : .35 + Math.random() * .75;
    }
    if (!electrical) this.game.impacts.decals.scorch(origin);
    audio.tone(electrical ? "rupture" : "explosion", origin);
    this.animate(blast, 0);
  }

  animate(blast, dt) {
    const { group, pieces, uniforms, electrical } = blast;
    const level = this.game.level;
    const origin = group.position;
    blast.age += dt;
    const age = uniforms.age.value = blast.age * (electrical ? 1.6 : 1);
    group.visible = age < 5;
    if (blast.age >= 1.5) return;
    for (const piece of pieces) {
      const { offset, velocity, life, metal } = piece;
      if (blast.age >= life) continue;
      velocity.y -= 16 * dt;
      const drag = Math.exp(-dt * (metal ? 2.6 : 1.7));
      velocity.multiplyScalar(drag);
      offset.addScaledVector(velocity, dt);
      if (offset.y < blast.floor + .04) {
        offset.y = blast.floor + .04;
        velocity.y *= -.36;
      }
      if (level.data.id !== "storm" && origin.y + offset.y > WALL_HEIGHT) {
        offset.y = WALL_HEIGHT - origin.y;
        velocity.y *= -.4;
      }
      if (level.isSolidWorld(origin.x + offset.x, origin.z + offset.z)) {
        offset.addScaledVector(velocity, -dt);
        velocity.multiplyScalar(-.35);
      }
    }
  }

  prepare(visibility) {
    // The pool uses group.visible for lifetime. Cull only its render children
    // so offscreen blasts keep their light, trajectories and expiry time.
    const body = this.transform;
    for (const {group,fire,smoke,debris,pieces,uniforms,age} of this.pool) {
      if (!group.visible || !group.parent.visible) continue;
      const time = uniforms.age.value;
      // Include expansion and drift from the cloud vertex shader.
      const cloudVisible = time < 2.1 && visibility.pointVisible(group.position,6*uniforms.size.value);
      fire.visible = time < 1 && cloudVisible;
      smoke.visible = time > .08 && cloudVisible;
      debris.count = 0;
      if (age >= 1.5) continue;
      for (const {offset,velocity,life,metal} of pieces) {
        if (age >= life || !visibility.pointVisible(body.position.addVectors(group.position,offset),.4)) continue;
        body.position.copy(offset);
        const fade = Math.min(1, (life - age) * 5);
        if (metal) {
          body.rotation.set(age * 14, life * velocity.x, age * 8);
          body.scale.set(.09,.17,.045).multiplyScalar(fade);
          this.color.setHex(0x302a26);
        } else {
          body.quaternion.setFromUnitVectors(up, this.direction.copy(velocity).normalize());
          body.scale.set(.035, .04 + velocity.length() * .035, .035).multiplyScalar(fade);
          this.color.copy(uniforms.tint.value).multiplyScalar(5 * fade);
        }
        body.updateMatrix();
        debris.setMatrixAt(debris.count, body.matrix);
        debris.setColorAt(debris.count++, this.color);
      }
      if (debris.count) debris.instanceMatrix.needsUpdate = debris.instanceColor.needsUpdate = true;
    }
  }

  update(dt) {
    this.light.intensity = 0;
    for (const blast of this.pool) {
      if (!blast.group.visible) continue;
      this.animate(blast, dt);
      const { age, size, tint } = blast.uniforms;
      const intensity = 95 * size.value * Math.exp(-age.value * 7);
      if (intensity > this.light.intensity && this.game.level.zoneManager.isPositionVisible(blast.group.position)) {
        this.light.position.copy(blast.group.position);
        this.light.color.copy(tint.value);
        this.light.intensity = intensity;
      }
    }
  }

  dispose() {
    // Materials, geometry and instance buffers in the scene are released by Game.
    this.noise.dispose();
    if (!this.pool.length) {
      this.plane.dispose();
      this.shard.dispose();
      this.surface.dispose();
    }
  }
}
