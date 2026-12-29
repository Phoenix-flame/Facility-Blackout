import * as THREE from "three";
import { WALL_HEIGHT } from "../data/worldConfig.js";
import { randomRange } from "../shared/math.js";
import { stepDebris } from "./debrisMotion.js";

const maxPieces = 192, maxPuffs = 48;

function smokeMaterial(noise) {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ noiseMap:{value:noise} },
    vertexShader:`
      varying vec2 local;
      varying vec3 state;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix[3];
        center.xy += position.xy * instanceMatrix[0][0];
        gl_Position = projectionMatrix * center;
        local = uv * 2. - 1.;
        state = instanceColor;
      }
    `,
    fragmentShader:`
      uniform sampler2D noiseMap;
      varying vec2 local;
      varying vec3 state;
      void main() {
        float age = state.x;
        vec2 st = local * .36 + vec2(state.y, -age*.48);
        float noise = texture2D(noiseMap,st).r;
        noise += .38 * (texture2D(noiseMap,st*2.7 + age*.7).r - .5);
        float opacity = smoothstep(0.,.09,age) * (1.-smoothstep(.24,1.,age));
        float radial = 1. - smoothstep(.08,1.,length(local));
        vec3 tint = mix(vec3(.016,.019,.023),vec3(.18,.16,.13),state.z);
        gl_FragColor = vec4(tint*(.55+noise),opacity*radial*smoothstep(.15,.83,noise)*.56);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

export class SmokeAndDebris {
  constructor(game) {
    this.level = game.level;
    this.pieces = [];
    this.view = new THREE.Matrix4();
    this.puffs = [];
    this.body = new THREE.Object3D();
    this.color = new THREE.Color();
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({
      metalness:.26, roughness:.74
    }),maxPieces);
    this.debris.receiveShadow = true;
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(),smokeMaterial(game.explosions.noise),maxPuffs);
    this.smoke.renderOrder = 2;
    for (const mesh of [this.debris,this.smoke]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.setColorAt(0,this.color);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.level.group.add(mesh);
    }
  }

  plume(point, count, size, duration, dust = false) {
    for (let i=0;i<count;i++) {
      if (this.puffs.length === maxPuffs) this.puffs.shift();
      this.puffs.push({
        position:point.clone(), age:0, seed:Math.random(), dust,
        duration:duration*randomRange(.64,1.15), size:size*randomRange(.65,1.25),
        vx:randomRange(-.52,.52), vz:randomRange(-.52,.52), vy:randomRange(.38,1.22)
      });
    }
  }

  fragment(point, width, thickness, depth, color, velocity) {
    if (this.pieces.length === maxPieces) this.pieces.shift();
    this.dirty = true;
    this.pieces.push({
      x:point.x,y:point.y,z:point.z,width,thickness,depth,color,
      vx:velocity.x,vy:velocity.y,vz:velocity.z,spin:randomRange(-12,12),
      yaw:randomRange(0,Math.PI*2),tilt:0,settled:false
    });
  }

  blast(point,electrical) {
    this.plume(point,electrical ? 5 : 10,electrical ? 1.1 : 2.2,electrical ? 4 : 7);
    for (let i=0;i<(electrical ? 7 : 13);i++) {
      const angle = i*2.4, speed = randomRange(1.1,4.2);
      this.fragment(point,randomRange(.07,.22),.04,randomRange(.1,.35),
        i%3 ? 0x454342 : electrical ? 0x548391 : 0x85341d,
        {x:Math.cos(angle)*speed,y:randomRange(1,6),z:Math.sin(angle)*speed});
    }
  }

  update(dt) {
    const {level} = this;
    for (const piece of this.pieces) {
      if (piece.settled) continue;
      stepDebris(piece,dt,level);
      this.dirty = true;
    }
    for (let i=this.puffs.length-1;i>=0;i--) {
      const puff = this.puffs[i];
      puff.age += dt;
      const t = puff.age/puff.duration;
      if (t >= 1) { this.puffs.splice(i,1); continue; }
      const { position:p } = puff;
      const roof = level.data.id === "storm";
      const dx = (puff.vx*(1-t) + (roof ? 1.1 : .08))*dt;
      const dz = puff.vz*(1-t)*dt;
      if (!level.isSolidWorld(p.x+dx,p.z+dz)) { p.x+=dx; p.z+=dz; }
      p.y += puff.vy*(1-t)*dt;
      if (!roof) p.y = Math.min(p.y,WALL_HEIGHT-.23);
    }
  }

  prepare(visibility) {
    const {level,body,debris,smoke,color} = this;
    const zones = level.zoneManager;
    // Settled pieces can reuse the previous upload until the view changes.
    if (this.dirty || this.zone !== zones.currentId || this.mirror !== visibility.mirror ||
        !this.view.equals(visibility.matrix)) {
      this.view.copy(visibility.matrix);
      this.mirror = visibility.mirror;
      this.zone = zones.currentId;
      this.dirty = false;
      debris.count = 0;
      for (const piece of this.pieces) {
        const radius = Math.max(piece.width,piece.thickness,piece.depth);
        if (!zones.isPositionVisible(piece) || !visibility.pointVisible(piece,radius)) continue;
        body.position.copy(piece);
        body.rotation.set(piece.tilt,piece.yaw,piece.tilt*.4);
        body.scale.set(piece.width,piece.thickness,piece.depth);
        body.updateMatrix();
        debris.setMatrixAt(debris.count,body.matrix);
        debris.setColorAt(debris.count++,color.setHex(piece.color));
      }
      debris.instanceMatrix.needsUpdate = true;
      if (debris.count) debris.instanceColor.needsUpdate = true;
    }
    smoke.count = 0;
    for (const puff of this.puffs) {
      const p = puff.position, t = puff.age/puff.duration;
      if (!zones.isPositionVisible(p)) continue;
      const size = puff.size*(.18+1.4*Math.sqrt(t));
      if (!visibility.pointVisible(p,size*.71)) continue;
      body.matrix.makeScale(size,size,size).setPosition(p);
      smoke.setMatrixAt(smoke.count,body.matrix);
      smoke.setColorAt(smoke.count++,color.setRGB(t,puff.seed,puff.dust ? 1 : .12));
    }
    if (smoke.count) smoke.instanceMatrix.needsUpdate = smoke.instanceColor.needsUpdate = true;
  }

  serialize() { return this.pieces.map(piece=>({...piece})); }

  restore(saved = []) {
    this.puffs.length = 0;
    this.pieces = saved.slice(-maxPieces).map(piece=>({...piece}));
    this.dirty = true;
    this.update(0);
  }
}
