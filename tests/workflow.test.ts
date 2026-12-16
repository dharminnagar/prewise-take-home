import assert from "node:assert/strict";
import test from "node:test";
import { createMemoryRepository } from "../lib/repository.ts";
import { createRequest, getRequest, listRequests, transitionRequest } from "../lib/requests.ts";
import type { Actor } from "../lib/workflow.ts";

const creator: Actor = { id: "creator", role: "creator", workspaceId: "workspace" };
const reviewer: Actor = { ...creator, id: "reviewer", role: "reviewer" };
const draft = { title: "Replace design laptops", description: "The field team needs two laptops." };

test("creator owns drafts and publishes them to the review queue", async () => {
  const repo = createMemoryRepository();
  const request = await createRequest(repo, creator, draft);
  assert.equal(request.status, "draft");
  assert.deepEqual(request.actions, ["submit", "cancel"]);
  assert.deepEqual(await listRequests(repo, reviewer), []);
  await assert.rejects(getRequest(repo, reviewer, request.id), { code: "not_found" });
  await assert.rejects(
    getRequest(repo, { ...creator, id: "other-creator" }, request.id),
    { code: "not_found" },
  );
  assert.equal((await transitionRequest(repo, creator, request.id, "submit")).status, "submitted");
  assert.deepEqual((await listRequests(repo, reviewer))[0]?.actions, ["approve", "reject"]);
});

test("review authorization, terminal states, and tenant boundaries are enforced", async () => {
  const repo = createMemoryRepository();
  await assert.rejects(createRequest(repo, reviewer, draft), { code: "forbidden" });
  const request = await createRequest(repo, creator, draft);
  await transitionRequest(repo, creator, request.id, "submit");
  await assert.rejects(transitionRequest(repo, creator, request.id, "approve"), { code: "forbidden" });
  await assert.rejects(
    getRequest(repo, { ...reviewer, workspaceId: "other" }, request.id),
    { code: "not_found" },
  );
  assert.equal((await transitionRequest(repo, reviewer, request.id, "reject")).status, "rejected");
  await assert.rejects(
    transitionRequest(repo, creator, request.id, "cancel"), { code: "invalid_transition" },
  );
});

test("approval and cancellation of the same submitted request cannot both succeed", async () => {
  const repo = createMemoryRepository();
  const request = await createRequest(repo, creator, draft);
  await transitionRequest(repo, creator, request.id, "submit");
  const results = await Promise.allSettled([
    transitionRequest(repo, reviewer, request.id, "approve"),
    transitionRequest(repo, creator, request.id, "cancel"),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const failure = results.find((result) => result.status === "rejected");
  assert.equal(failure?.reason.code, "status_conflict");
});

test("cancelling a draft leaves it terminal and unavailable for submission", async () => {
  const repo = createMemoryRepository();
  const request = await createRequest(repo, creator, draft);
  assert.equal((await transitionRequest(repo, creator, request.id, "cancel")).status, "cancelled");
  await assert.rejects(
    transitionRequest(repo, creator, request.id, "submit"), { code: "invalid_transition" },
  );
});
