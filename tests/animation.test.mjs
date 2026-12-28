import test from "node:test";
import assert from "node:assert/strict";
import { Gait } from "../src/player/Gait.js";
import { PLAYER } from "../src/data/playerConfig.js";
import { attackPose, beltLength, cycleLength, droneFall, footStep, treadPose, turnDelta } from "../src/enemies/motion.js";

test("feet stay planted for the stance phase and lift in alternating groups", () => {
  for (const length of [cycleLength.heavy,cycleLength.crawler]) {
    const foot = phase => footStep(phase*2*Math.PI,length,1,0);
    for (let i=0;i<56;i++) {
      const phase = i/100;
      assert.equal(foot(phase).lift,0);
      assert.ok(Math.abs(foot(phase).forward+phase*length-foot(0).forward)<1e-8);
    }
    assert.ok(foot(.78).lift>.99);
    assert.equal(footStep(.78*2*Math.PI,length,1,.5).lift,0);
    assert.deepEqual(foot(0),foot(1));
    assert.equal(footStep(.78*2*Math.PI,length,0,0).lift,0);
  }
});

test("turns cross the angle wrap by the short route", () => {
  assert.ok(Math.abs(turnDelta(Math.PI-.05,-Math.PI+.05)-.1)<1e-8);
});

test("anticipation releases into a full strike at contact and then settles", () => {
  for (const type of ["heavy","crawler","sentry","drone"]) {
    assert.equal(attackPose(type, .16, Infinity).windup > .5,true);
    assert.equal(attackPose(type, 0, Infinity).strike,1);
    assert.deepEqual(attackPose(type, Infinity, 0), {strike:1,windup:0,flash:1});
    assert.deepEqual(attackPose(type, Infinity, 1), {strike:0,windup:0,flash:0});
  }
});

test("both treads roll at ground speed and wrap smoothly in reverse", () => {
  const contact = beltLength/2 + .2;
  assert.ok(Math.abs(treadPose(contact,{}).z - treadPose(contact+.1,{}).z - .1) < 1e-8);
  for (const phase of [-.02, .1, 1, 1.5, 2.45]) {
    const a = treadPose(phase,{}), b = treadPose(phase+beltLength,{});
    assert.ok(Math.hypot(a.z-b.z, a.y-b.y)<1e-8);
  }
});

test("falling drones bounce above their landing height and come to rest", () => {
  const height = .93;
  const impact = Math.sqrt(2*height/9.81);
  assert.equal(droneFall(0,height), 0);
  assert.equal(droneFall(impact,height), height);
  assert.ok(droneFall(impact+.08,height)<height);
  assert.equal(droneFall(impact+.3,height), height);
});

test("the operative's steps match distance at different frame rates and settle at a wall", () => {
  for (const fps of [20, 60, 144]) {
    const gait = new Gait();
    let steps = 0;
    for (const speed of [PLAYER.walkSpeed, PLAYER.sprintSpeed]) {
      for (let i=0; i<fps; i++) {
        if (gait.advance(speed/fps, 1/fps)) steps++;
        assert.ok(Math.abs(gait.rise) <= .028);
      }
    }
    assert.equal(steps, 6);
    assert.ok(Math.abs(gait.phase - 21) < 1e-8);
    assert.ok(gait.run > .99);
    for (let i=0; i<fps; i++) assert.equal(gait.advance(0, 1/fps), false);
    assert.equal(gait.steps, steps);
    assert.ok(gait.movement < .001 && gait.run < .001);
  }
});
