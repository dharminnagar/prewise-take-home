import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { createBrowserRepository } from "../lib/browser-storage.ts";
import { createRequest, listRequests, transitionRequest } from "../lib/requests.ts";
import type { Actor } from "../lib/workflow.ts";

const creator: Actor = { id: "demo-creator", role: "creator", workspaceId: "one" };
const reviewer: Actor = { id: "demo-reviewer", role: "reviewer", workspaceId: "one" };
const secret = "only-used-in-the-browser-repository-test";

test("browser snapshots survive a new process and are bound to the signed workspace", async () => {
  let cookie: string | undefined;
  const state = { async read() { return cookie; }, async write(value: string) { cookie = value; } };
  const start = createBrowserRepository(state, secret);
  const request = await createRequest(start, creator, { title: "Room booking", description: "Book a room." });
  assert.ok(cookie && !cookie.includes("Room booking"));
  const followingInstance = createBrowserRepository(state, secret);
  assert.deepEqual(await listRequests(followingInstance, reviewer), []);
  assert.deepEqual(await listRequests(followingInstance, { ...creator, workspaceId: "two" }), []);
  await transitionRequest(followingInstance, creator, request.id, "submit");
  assert.equal((await transitionRequest(start, reviewer, request.id, "approve")).status, "approved");

  const original = cookie;
  cookie = (original[0] === "A" ? "B" : "A") + original.slice(1);
  assert.deepEqual(await listRequests(start, creator), []);
});

test("capacity failure leaves the existing signed snapshot intact", async () => {
  let current: string | undefined;
  const repository = createBrowserRepository(
    { async read() { return current; }, async write(value: string) { current = value; } }, secret,
  );
  const note = () => ({ title: "Large sample", description: randomBytes(1430).toString("hex") });
  await createRequest(repository, creator, note());
  const saved = current;
  await assert.rejects(createRequest(repository, creator, note()), { code: "demo_capacity" });
  assert.equal(current, saved);
});
