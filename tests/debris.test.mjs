import test from "node:test";
import assert from "node:assert/strict";
import { stepDebris } from "../src/effects/debrisMotion.js";

const shard = () => ({x:0,y:.6,z:0,vx:3,vy:5,vz:1,tilt:0,yaw:0,spin:7,thickness:.1});
const level = {data:{id:"facility"}, props:[], isSolidWorld:x=>x>1, floorHeight:()=>.28};

test("fragments bounce off walls and settle on raised floors at different frame rates", () => {
  for (const fps of [20,30,60,120]) {
    const body = shard();
    for (let i=0;i<4*fps;i++) {
      stepDebris(body,1/fps,level);
      assert.ok(body.x<=1 && body.y>=.33);
    }
    assert.ok(body.settled);
    assert.ok(Math.abs(body.y-.336)<1e-8);
    const frozen = {...body};
    stepDebris(body,.05,level);
    assert.deepEqual(body,frozen);
  }
});

test("indoor ceilings and solid cover deflect fragments", () => {
  const box = {min:{x:.08,z:-1},max:{x:1,y:1,z:1}};
  const body = shard();
  stepDebris(body,.04,{...level,props:[{solid:true,box}]});
  assert.ok(body.vx<0);
  for (const id of ["facility","storm"]) {
    const flying = {...shard(),y:3.1};
    stepDebris(flying,.05,{...level,data:{id}});
    assert.equal(flying.vy<0,id==="facility");
  }
});
