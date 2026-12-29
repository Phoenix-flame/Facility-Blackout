import * as THREE from "three";
import { fresnelRim } from "../effects/FresnelRim.js";
import { subsurfaceScattering } from "../effects/SubsurfaceScattering.js";

const up = new THREE.Vector3(0, 1, 0);
const cube = new THREE.BoxGeometry();
const shell = new THREE.DodecahedronGeometry(1);
const coarse = new THREE.IcosahedronGeometry(1);
const muscle = new THREE.IcosahedronGeometry(1, 1);

export function joint(parent, x = 0, y = 0, z = 0) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

// Bake the rigid details on a joint into one flat-shaded, vertex-colored mesh.
// Only parts that move independently or need a different shader get a draw call.
class Parts {
  constructor(distant) {
    this.distant = distant;
    this.points = [];
    this.colors = [];
  }

  add(shape, color, center, size, rotation) {
    const source = shape.attributes.position;
    const paint = new THREE.Color(color);
    const v = new THREE.Vector3();
    for (let i = 0; i < (shape.index?.count ?? source.count); i++) {
      v.fromBufferAttribute(source, shape.index ? shape.index.getX(i) : i);
      v.multiply(size).applyQuaternion(rotation).add(center);
      this.points.push(v.x, v.y, v.z);
      this.colors.push(paint.r, paint.g, paint.b);
    }
  }

  box(color, x,y,z, width,height,depth, rx=0,ry=0,rz=0) {
    this.add(cube, color, new THREE.Vector3(x,y,z), new THREE.Vector3(width,height,depth),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)));
  }

  shell(color, x,y,z, rx,ry,rz) {
    this.add(this.distant ? coarse : shell, color, new THREE.Vector3(x,y,z), new THREE.Vector3(rx,ry,rz), new THREE.Quaternion());
  }

  // A tapered section between two endpoints, also used for claws and pistons.
  link(color, from, to, start, end = start, sides = 6) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const axis = b.clone().sub(a);
    const tube = new THREE.CylinderGeometry(end, start, axis.length(), this.distant ? 4 : sides);
    this.add(tube, color, a.lerp(b, .5), new THREE.Vector3(1,1,1),
      new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
  }

  ring(color, x,y,z, radius, thickness, horizontal = false) {
    this.add(new THREE.TorusGeometry(radius, thickness, this.distant ? 3 : 5, this.distant ? 8 : 16), color,
      new THREE.Vector3(x,y,z), new THREE.Vector3(1,1,1),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), horizontal ? Math.PI/2 : 0));
  }
}

function tissueShader(shader) {
  subsurfaceScattering(shader);
  fresnelRim(shader);
}

export function modelParts(skinColor, cache = []) {
  // A given archetype builds rigid joints in a fixed order. Only geometry
  // is shared. Every actor keeps its own transforms, glow and hit reactions.
  let index = 0;
  const details = [];
  const armor = new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.58, metalness:.24, emissive:0x080c10
  });
  armor.onBeforeCompile = fresnelRim;
  const lights = new THREE.MeshBasicMaterial({ vertexColors:true });
  let skin;

  function mesh(parent, geometry, material) {
    const part = new THREE.Mesh(geometry, material);
    if (material.isMeshStandardMaterial) {
      part.castShadow = part.receiveShadow = true;
      material.userData.restGlow ??= material.emissive.clone();
    }
    parent.add(part);
    return part;
  }

  function bake(draw,distant) {
    const batch = new Parts(distant);
    draw(batch);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(batch.points, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(batch.colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  function build(parent, draw, material = armor) {
    const pair = cache[index++] ??= [bake(draw,false),bake(draw,true)];
    const part = mesh(parent,pair[0],material);
    details.push({part,pair});
    return part;
  }

  // Keep the tissue centered on its own origin for the thickness estimate.
  function tissue(parent, x,y,z, rx,ry,rz) {
    if (!skin) {
      skin = new THREE.MeshStandardMaterial({
        color:skinColor, roughness:.72, emissive:new THREE.Color(skinColor).multiplyScalar(.08)
      });
      skin.onBeforeCompile = tissueShader;
    }
    const part = mesh(parent, muscle, skin);
    const pair = cache[index++] ??= [muscle,coarse];
    details.push({part,pair});
    part.position.set(x,y,z);
    part.scale.set(rx,ry,rz);
    return part;
  }

  function setDetail(distant) {
    for (const {part,pair} of details) part.geometry = pair[+distant];
  }

  return { build, tissue, setDetail, glow:(parent, draw) => build(parent, draw, lights) };
}

// Two rigid links with a knee constrained to bend toward a pole. The endpoint
// is in root space, so translating the pelvis doesn't move a planted foot.
export function legChain(root, upperLength, lowerLength, pole) {
  const upper = joint(root), lower = joint(root), foot = joint(root);
  const axis = new THREE.Vector3(), bend = new THREE.Vector3();
  const down = new THREE.Vector3(0,-1,0);
  const guide = new THREE.Vector3(...pole);
  function solve(x,y,z) {
    foot.position.set(x,y,z);
    axis.subVectors(foot.position, upper.position);
    const distance = Math.max(.001, axis.length());
    axis.divideScalar(distance);
    const along = (upperLength ** 2 - lowerLength ** 2 + distance ** 2) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
    bend.copy(guide).addScaledVector(axis, -guide.dot(axis)).normalize();
    lower.position.copy(upper.position).addScaledVector(axis, along).addScaledVector(bend, height);
    upper.quaternion.setFromUnitVectors(down, axis.subVectors(lower.position, upper.position).normalize());
    lower.quaternion.setFromUnitVectors(down, axis.subVectors(foot.position, lower.position).normalize());
  }
  return { upper, lower, foot, solve };
}
