import * as THREE from "three";
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const damp=(a,b,lambda,dt)=>lerp(a,b,1-Math.exp(-lambda*dt));
export const randomRange=(a,b)=>a+Math.random()*(b-a);
export const distance2D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const worldToCell=v=>Math.floor(v/4);
export const cellCenter=v=>v*4+2;
export function circleAabbResolve(pos,radius,box){const x=clamp(pos.x,box.min.x,box.max.x),z=clamp(pos.z,box.min.z,box.max.z);let dx=pos.x-x,dz=pos.z-z;const d2=dx*dx+dz*dz;if(d2>=radius*radius)return null;if(d2<1e-8){const l=Math.abs(pos.x-box.min.x),rr=Math.abs(box.max.x-pos.x),t=Math.abs(pos.z-box.min.z),b=Math.abs(box.max.z-pos.z),m=Math.min(l,rr,t,b);return m===l?new THREE.Vector2(radius-l,0):m===rr?new THREE.Vector2(-(radius-rr),0):m===t?new THREE.Vector2(0,radius-t):new THREE.Vector2(0,-(radius-b));}const d=Math.sqrt(d2),push=radius-d;return new THREE.Vector2(dx/d*push,dz/d*push)}
export function segmentSphere(origin,dir,center,radius,maxDistance){const ox=origin.x-center.x,oy=origin.y-center.y,oz=origin.z-center.z,b=ox*dir.x+oy*dir.y+oz*dir.z,c=ox*ox+oy*oy+oz*oz-radius*radius,h=b*b-c;if(h<0)return null;const t=-b-Math.sqrt(h);return t>=0&&t<=maxDistance?t:null}
export function formatTime(seconds){const m=Math.floor(seconds/60),s=Math.floor(seconds%60);return `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`}
