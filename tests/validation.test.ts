import assert from "node:assert/strict";
import test from "node:test";
import { draftInput, transitionInput } from "../lib/validation.ts";

test("draft validation trims fields and rejects blank input and protected attributes", () => {
  assert.deepEqual(draftInput.parse({ title: " Request  ", description: "  Why  " }), {
    title: "Request", description: "Why",
  });
  for (const payload of [
    { title: "  ", description: "Why" },
    { title: "Request" },
    { title: "Request", description: "Why", status: "approved" },
    { title: "Request", description: "Why", createdBy: "another user" },
  ]) {
    assert.equal(draftInput.safeParse(payload).success, false);
  }
});

test("transition payload accepts only one known action", () => {
  assert.deepEqual(transitionInput.parse({ action: "approve" }), { action: "approve" });
  assert.equal(transitionInput.safeParse({ action: "skip-review" }).success, false);
  assert.equal(transitionInput.safeParse({ action: "approve", role: "reviewer" }).success, false);
});
