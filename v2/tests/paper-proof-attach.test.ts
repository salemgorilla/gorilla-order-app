/**
 * HOW MANY PROOF PICTURES FIT BESIDE THE ARTWORK.
 *
 * A request body over the platform ceiling is killed at the edge, before the
 * route runs: the ORDER is lost, not a picture. So the proofs the shop would
 * like to have take only what the artwork left, and this holds the boundary
 * both sides of the line: one byte over leaves the proof out, exactly the room
 * left keeps it.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { planProofAttachments } from "../lib/paper-proof-attach";
import { PLATFORM_BODY_LIMIT_BYTES, remainingInlineBudget } from "../lib/upload-limits";

const proof = (field: string, size: number) => ({ field, size });

describe("which proofs go", () => {
  it("all of them, when there is room", () => {
    const plan = planProofAttachments([proof("proof:front", 100), proof("proof:back", 200)], 1000);

    assert.deepEqual(plan.attached.map((entry) => entry.field), ["proof:front", "proof:back"]);
    assert.equal(plan.bytes, 300);
    assert.equal(plan.leftOut, false);
  });

  it("exactly the room left keeps the proof; one byte over leaves it out", () => {
    assert.equal(planProofAttachments([proof("a", 500)], 500).leftOut, false);
    assert.deepEqual(planProofAttachments([proof("a", 500)], 500).attached.length, 1);

    const over = planProofAttachments([proof("a", 501)], 500);
    assert.equal(over.leftOut, true);
    assert.deepEqual(over.attached, []);
    assert.equal(over.bytes, 0);
  });

  it("stops at the first that does not fit, rather than skipping it for a smaller one", () => {
    // "The front's proof is missing and the back's is here" would read as a
    // choice. It is not one, so nothing after the first miss is attached.
    const plan = planProofAttachments([proof("front", 400), proof("back", 700), proof("later", 10)], 1000);

    assert.deepEqual(plan.attached.map((entry) => entry.field), ["front"]);
    assert.equal(plan.leftOut, true);
    assert.equal(plan.bytes, 400);
  });

  it("keeps the order it was given", () => {
    const plan = planProofAttachments([proof("b", 1), proof("a", 1)], 10);
    assert.deepEqual(plan.attached.map((entry) => entry.field), ["b", "a"]);
  });

  it("nothing to attach is not a loss", () => {
    assert.deepEqual(planProofAttachments([], 1000), { attached: [], leftOut: false, bytes: 0 });
    assert.deepEqual(planProofAttachments([], 0), { attached: [], leftOut: false, bytes: 0 });
  });

  it("no room at all leaves every proof out, and says so", () => {
    for (const budget of [0, -5, Number.NaN]) {
      const plan = planProofAttachments([proof("a", 1)], budget);
      assert.equal(plan.leftOut, true, String(budget));
      assert.deepEqual(plan.attached, []);
    }
  });

  it("a proof with no usable size is left out rather than counted as free", () => {
    for (const size of [Number.NaN, -1]) {
      const plan = planProofAttachments([proof("a", size)], 1000);
      assert.equal(plan.leftOut, true, String(size));
    }
  });
});

describe("against the real body budget", () => {
  it("a body already full of artwork has no room for a picture", () => {
    assert.equal(remainingInlineBudget(PLATFORM_BODY_LIMIT_BYTES), 0);
    assert.equal(planProofAttachments([proof("a", 1)], remainingInlineBudget(PLATFORM_BODY_LIMIT_BYTES)).leftOut, true);
  });

  it("a body with no inline artwork (it went straight to storage) has room for two ordinary proofs", () => {
    const room = remainingInlineBudget(0);
    const plan = planProofAttachments([proof("front", 120_000), proof("back", 120_000)], room);

    assert.equal(plan.leftOut, false);
    assert.equal(plan.attached.length, 2);
  });
});
