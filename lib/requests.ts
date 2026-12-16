import { randomUUID } from "node:crypto";
import type { RequestRepository } from "./repository.ts";
import {
  canView, nextStatus, publicRequest, WorkflowError,
  type Action, type Actor, type RequestDraft, type WorkRequest,
} from "./workflow.ts";

export async function listRequests(repository: RequestRepository, actor: Actor) {
  return (await repository.list(actor.workspaceId))
    .filter((request) => canView(request, actor))
    .map((request) => publicRequest(request, actor));
}

export async function getRequest(repository: RequestRepository, actor: Actor, id: string) {
  const request = await repository.find(actor.workspaceId, id);
  if (!request || !canView(request, actor)) {
    throw new WorkflowError("not_found", "Request not found.");
  }
  return request;
}

export async function createRequest(
  repository: RequestRepository, actor: Actor, draft: RequestDraft,
) {
  if (actor.role !== "creator") {
    throw new WorkflowError("forbidden", "Only creators can create a request.");
  }

  const now = new Date().toISOString();
  const request: WorkRequest = {
    ...draft, id: randomUUID(), status: "draft", createdBy: actor.id,
    workspaceId: actor.workspaceId, createdAt: now, updatedAt: now,
  };
  return publicRequest(await repository.insert(request), actor);
}

export async function transitionRequest(
  repository: RequestRepository, actor: Actor, id: string, action: Action,
) {
  const request = await getRequest(repository, actor, id);
  const status = nextStatus(request, actor, action);
  const updated = await repository.move(request, status, new Date().toISOString());
  if (!updated) {
    throw new WorkflowError("status_conflict", "The request changed. Refresh and try again.");
  }
  return publicRequest(updated, actor);
}
