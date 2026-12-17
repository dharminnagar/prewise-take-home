import assert from "node:assert/strict";
import test from "node:test";
import { createSupabaseRepository } from "../lib/supabase.ts";
import type { WorkRequest } from "../lib/workflow.ts";

const draft: WorkRequest = {
  id: "923007e9-0302-45f8-b551-7097f676452f",
  workspaceId: "6dc56d3a-4fc9-4dbc-9ffc-f04b4cadf526",
  createdBy: "demo-creator",
  title: "Refresh design licenses",
  description: "The three annual licenses expire next month.",
  status: "draft",
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
};

test("inserts a scoped draft with the service key and decodes returned rows", async () => {
  const repository = createSupabaseRepository("https://example.supabase.co", "sb_secret_test",
    async (url, init) => {
      assert.equal(new URL(String(url)).pathname, "/rest/v1/prewise_requests");
      assert.equal(init?.method, "POST");
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("apikey"), "sb_secret_test");
      assert.equal(headers.get("authorization"), null);
      assert.equal(headers.get("prefer"), "return=representation");
      const row = JSON.parse(String(init?.body));
      assert.equal(row.workspace_id, draft.workspaceId);
      assert.equal(row.status, "draft");
      return Response.json([row], { status: 201 });
    },
  );
  assert.deepEqual(await repository.insert(draft), draft);
});

test("conditional update scopes by workspace, identity and the previous status", async () => {
  const repository = createSupabaseRepository("https://example.supabase.co", "legacy-test",
    async (request, init) => {
      const url = new URL(String(request));
      assert.equal(init?.method, "PATCH");
      assert.equal(url.searchParams.get("workspace_id"), `eq.${draft.workspaceId}`);
      assert.equal(url.searchParams.get("id"), `eq.${draft.id}`);
      assert.equal(url.searchParams.get("status"), "eq.draft");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer legacy-test");
      assert.deepEqual(JSON.parse(String(init?.body)), { status: "submitted", updated_at: draft.updatedAt });
      return Response.json([]);
    },
  );
  assert.equal(await repository.move(draft, "submitted", draft.updatedAt), undefined);
});
