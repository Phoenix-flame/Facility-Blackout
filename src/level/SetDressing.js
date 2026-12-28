import * as THREE from "three";
import { cellCenter } from "../shared/math.js";
import { TILE, WALL_HEIGHT } from "../data/worldConfig.js";
import { DeterministicRandom } from "../core/DeterministicRandom.js";

const warnings = {
  generator:"GRID FAILURE", labs:"SEAL BREACHED", security:"LOCKDOWN", extraction:"EVACUATE",
  flood:"FLOOD RISK", echo:"SILENCE", storm:"HIGH WINDS"
};

function warning(zone) {
  const panel = document.createElement("canvas");
  panel.width = 192;
  panel.height = 64;
  const c = panel.getContext("2d");
  c.fillStyle = "#141919";
  c.fillRect(0,0,192,64);
  c.fillStyle = new THREE.Color(zone.palette.accent).getStyle();
  c.fillRect(4,4,184,17);
  c.font = "bold 21px monospace";
  c.textAlign = "center";
  c.fillText(warnings[zone.id] || "KEEP CLEAR",96,47,176);
  for (let x=4;x<187;x+=10) c.fillRect(x,54,6,6);
  c.fillStyle = "#101519";
  c.font = "bold 14px monospace";
  c.fillText("!  R-07  /  " + zone.id.toUpperCase(),96,18);
  const map = new THREE.CanvasTexture(panel);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  return new THREE.MeshBasicMaterial({map});
}

// Keep decorative parts out of the collision and targeting lists. Batch by
// zone so a pile of loose papers or a cable costs no extra draw calls.
export function dressLevel(level) {
  const random = new DeterministicRandom(307);
  const cube = new THREE.BoxGeometry();
  const tube = new THREE.CylinderGeometry(1,1,1,6);
  const steel = new THREE.MeshStandardMaterial({roughness:.72, metalness:.24});
  const up = new THREE.Vector3(0,1,0);
  const details = [];
  for (const zone of level.data.zones) {
    const group = new THREE.Group();
    group.name = "Maintenance details";
    level.zoneManager.groups.get(zone.id).add(group);
    details.push(group);
    const boxes = [], tubes = [], cases = [];
    const part = new THREE.Object3D();
    function box(x,y,z,w,h,d,color,yaw=0) {
      part.position.set(x,y,z);
      part.rotation.set(0,yaw,0);
      part.scale.set(w,h,d);
      part.updateMatrix();
      boxes.push([part.matrix.clone(),color]);
    }
    function cable(a,b,r,color) {
      const axis = b.clone().sub(a);
      part.position.copy(a).lerp(b,.5);
      part.scale.set(r,axis.length()+.018,r);
      part.quaternion.setFromUnitVectors(up,axis.normalize());
      part.updateMatrix();
      tubes.push([part.matrix.clone(),color]);
    }
    const accent = zone.palette.accent;
    const here = ([x,z]) => level.zoneManager.zoneAtCell(x,z) === zone;
    for (const crate of level.crates) {
      if (crate.mesh.userData.zoneId !== zone.id) continue;
      const {x,z} = crate.mesh.position, y=level.floorHeight(x,z);
      const start = boxes.length;
      // A hard case with two catches left on top of a shipping crate.
      box(x,y+1.84,z,.95,.28,.59,0x283939);
      box(x,y+1.98,z,.94,.045,.58,accent);
      for (const s of [-1,1]) box(x+s*.29,y+1.92,z,.07,.17,.62,0x76807b);
      cases.push({ crate, start, end:boxes.length });
      for (let i=0;i<8;i++) {
        const a=random.range(0,Math.PI*2), r=random.range(1.4,2.25);
        box(x+Math.cos(a)*r,y+.015+i*.002,z+Math.sin(a)*r,.33,.007,.47,
          i%3 ? 0xb5b49b : 0x99774a,a);
      }
    }
    // Use exposed wall faces, leaving breaker panels and roof parapets clear.
    const {min,max} = zone.bounds;
    const signs = [];
    for (let z=min[1];z<=max[1];z++) for (let x=min[0];x<=max[0];x++) {
      if (level.isSolidCell(x,z)) continue;
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        if (!level.wallSet.has(`${x+dx},${z+dz}`)) continue;
        if (level.data.id === "storm" && (x+dx===0 || z+dz===0 || x+dx===max[0] || z+dz===max[1])) continue;
        if (level.data.breakers?.some(b=>b.cell[0]===x && b.cell[1]===z)) continue;
        const wx=cellCenter(x)+dx*(TILE/2-.06), wz=cellCenter(z)+dz*(TILE/2-.06);
        if ((x*13+z*7)%11===0) signs.push([wx,wz,Math.atan2(-dx,-dz)]);
        else if ((x*17+z*11)%5===0) {
          for (const side of [-.26,.26]) {
            const a = new THREE.Vector3(wx-.12*dx+side*dz,0,wz-.12*dz+side*dx);
            cable(a,a.clone().setY(WALL_HEIGHT),.108,0x535f61);
            for (const h of [.45,2.65]) cable(a.clone().setY(h),a.clone().setY(h+.1),.138,accent);
          }
        } else if ((x*7+z*13+dx+dz*3)%6===0) {
          level.destruction.grille(zone,wx,wz,dx,dz,box,cable);
        }
      }
    }
    if (signs.length) {
      const material = warning(zone);
      const geometry = new THREE.PlaneGeometry(2.16,.72);
      for (const [x,z,yaw] of signs.slice(0,5)) {
        const sign = new THREE.Mesh(geometry,material);
        sign.position.set(x,1.82,z);
        sign.rotation.y = yaw;
        group.add(sign);
      }
    }
    if (level.data.id !== "storm") for (const [cx,cz] of level.data.lights.filter(here)) {
      const x = cellCenter(cx), z = cellCenter(cz)+1.15;
      for (const side of [-1,1]) {
        let last = new THREE.Vector3(x-1.92,WALL_HEIGHT,z);
        for (let i=1;i<=10;i++) {
          const t=i/10;
          const next = new THREE.Vector3(x-1.92+3.84*t,
            WALL_HEIGHT-(.62+side*.12)*Math.sin(t*Math.PI),z+side*.16*t);
          cable(last,next,.031,side<0 ? 0x161b1f : 0x9e4e25);
          last = next;
        }
      }
    }
    for (const [geometry,instances] of [[cube,boxes],[tube,tubes]]) {
      if (!instances.length) continue;
      const batch = new THREE.InstancedMesh(geometry,steel,instances.length);
      instances.forEach(([matrix,color],i)=>{
        batch.setMatrixAt(i,matrix);
        batch.setColorAt(i,new THREE.Color(color));
      });
      if (instances === boxes) {
        const hidden = new THREE.Matrix4().makeScale(0,0,0);
        for (const { crate, start, end } of cases) {
          crate.setCaseVisible = visible => {
            for (let i=start;i<end;i++) batch.setMatrixAt(i, visible ? boxes[i][0] : hidden);
            batch.instanceMatrix.needsUpdate = true;
          };
        }
      }
      batch.receiveShadow = true;
      group.add(batch);
    }
  }
  return details;
}
