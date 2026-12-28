import test from "node:test";
import assert from "node:assert/strict";
import { FieldKit } from "../src/progression/FieldKit.js";

test("skills require a parent and spend each point once across chapters", () => {
  const kit = new FieldKit(0);
  assert.equal(kit.learn("power"), false);
  assert.equal(kit.learn("loader"), true);
  assert.equal(kit.learn("loader"), false);
  assert.equal(kit.learn("medic"), false);
  assert.equal(kit.learn("missing"), false);
  const next = new FieldKit(2, kit.serialize());
  assert.equal(next.points, 2);
  assert.equal(next.learn("power"), true);
  assert.equal(next.points, 0);
  assert.equal(new FieldKit(2, next.serialize()).points, 0);
});
