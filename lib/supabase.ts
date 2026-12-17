import { z } from "zod";
import type { RequestRepository } from "./repository.ts";
import { statuses, type WorkRequest } from "./workflow.ts";

const rowSchema = z.object({
  id: z.uuid(),
  workspace_id: z.uuid(),
  created_by: z.string(),
  title: z.string(),
  description: z.string(),
  status: z.enum(statuses),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});
const rowsSchema = z.array(rowSchema);
type RequestRow = z.infer<typeof rowSchema>;

const columns = "id,workspace_id,created_by,title,description,status,created_at,updated_at";

function fromRow(row: RequestRow): WorkRequest {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    createdBy: row.created_by,
    title: row.title,
    description: row.description,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function toRow(request: WorkRequest): RequestRow {
  return {
    id: request.id,
    workspace_id: request.workspaceId,
    created_by: request.createdBy,
    title: request.title,
    description: request.description,
    status: request.status,
    created_at: request.createdAt,
    updated_at: request.updatedAt,
  };
}

export function createSupabaseRepository(
  supabaseUrl: string, key: string, fetcher: typeof fetch = fetch,
): RequestRepository {
  const table = new URL("/rest/v1/prewise_requests", supabaseUrl);
  const headers = {
    apikey: key,
    ...(key.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${key}` }),
  };

  async function readRows(
    filters: Record<string, string>,
    method: "GET" | "POST" | "PATCH" = "GET",
    body?: object,
  ) {
    const url = new URL(table);
    url.search = new URLSearchParams({ select: columns, ...filters }).toString();
    const response = await fetcher(url, {
      method,
      headers: body
        ? { ...headers, "Content-Type": "application/json", Prefer: "return=representation" }
        : headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });

    if (!response.ok) throw new Error(`Supabase request failed (HTTP ${response.status}).`);
    return rowsSchema.parse(await response.json()).map(fromRow);
  }

  return {
    list(workspaceId) {
      return readRows({ workspace_id: `eq.${workspaceId}`, order: "created_at.desc,id.desc" });
    },
    async find(workspaceId, id) {
      const [request] = await readRows({ workspace_id: `eq.${workspaceId}`, id: `eq.${id}` });
      return request;
    },
    async insert(request) {
      const [created] = await readRows({}, "POST", toRow(request));
      if (!created) throw new Error("Supabase did not return the created request.");
      return created;
    },
    async move(request, to, updatedAt) {
      const [updated] = await readRows({
        workspace_id: `eq.${request.workspaceId}`,
        id: `eq.${request.id}`,
        status: `eq.${request.status}`,
      }, "PATCH", { status: to, updated_at: updatedAt });
      return updated;
    },
  };
}
