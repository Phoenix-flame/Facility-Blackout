import test from "node:test";
import assert from "node:assert/strict";
import { behindWall } from "../src/level/occlusion.js";

test("a solid row hides the whole footprint in either direction and on either axis",()=>{
  for (const [a,b] of [[{x:2,z:10},{x:22,z:10}],[{x:10,z:2},{x:10,z:22}]]) {
    const walls = new Set(["2,2"]);
    assert.ok(behindWall(walls,a,b,1));
    assert.ok(behindWall(walls,b,a,1));
    assert.ok(!behindWall(walls,a,b,5));
    assert.ok(!behindWall(walls,a,{x:10,z:10},1));
  }
});

test("oblique views keep edge slivers visible at a doorway",()=>{
  const walls = new Set(["2,1","2,2","2,3"]);
  const eye = {x:2,z:2}, point = {x:30,z:21};
  assert.ok(behindWall(walls,eye,point,3));
  walls.delete("2,2");
  assert.ok(!behindWall(walls,eye,point,3));
  assert.ok(!behindWall(walls,eye,{x:4,z:2},3));
});

test("invalid coordinates skip the tile walk",()=>{
  const walls = new Set(["2,2"]);
  const eye = {x:2,z:10};
  assert.equal(behindWall(walls,eye,{x:22,z:NaN},1),false);
  assert.equal(behindWall(walls,eye,{x:Infinity,z:10},1),false);
});
