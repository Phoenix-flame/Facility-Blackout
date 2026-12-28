import test from "node:test";
import assert from "node:assert/strict";
import { grilleLayout, fracture } from "../src/level/fracture.js";

test("grilles have repeatable seams and fit in a checkpoint mask", () => {
  const panel = grilleLayout(117);
  assert.deepEqual(panel,grilleLayout(117));
  assert.notDeepEqual(panel,grilleLayout(423));
  assert.equal(panel.length,21);
  for (let row=0;row<7;row++) {
    const parts = panel.slice(row*3,row*3+3);
    let edge = -1.12;
    for (const piece of parts) {
      assert.ok(Math.abs(piece.x-piece.width/2-edge)<1e-8);
      edge += piece.width;
    }
    assert.ok(Math.abs(edge-1.12)<1e-8);
  }
});

test("shot location and radius select fragments and repeated hits cannot duplicate them", () => {
  const panel = grilleLayout(930);
  assert.equal(fracture(panel,3,0,.3).length,0);
  const target = panel[10];
  assert.deepEqual(fracture(panel,target.x,target.y,.1),[target]);
  assert.equal(fracture(panel,target.x,target.y,.1).length,0);
  const larger = fracture(panel,target.x,target.y,.62);
  assert.ok(larger.length>1 && larger.length<20);
  assert.equal(fracture(panel,0,0,2).length,20-larger.length);
  assert.ok(panel.every(piece=>piece.broken));
});
