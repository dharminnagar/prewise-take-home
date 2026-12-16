import type { Status, WorkRequest } from "./workflow.ts";

export type RequestRepository = {
  list(workspaceId: string): Promise<WorkRequest[]>;
  find(workspaceId: string, id: string): Promise<WorkRequest | undefined>;
  insert(request: WorkRequest): Promise<WorkRequest>;
  move(request: WorkRequest, to: Status, updatedAt: string): Promise<WorkRequest | undefined>;
};

export function createMemoryRepository(): RequestRepository {
  const requests = new Map<string, WorkRequest>();

  return {
    async list(workspaceId) {
      return [...requests.values()]
        .filter((request) => request.workspaceId === workspaceId)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    },
    async find(workspaceId, id) {
      const request = requests.get(id);
      return request?.workspaceId === workspaceId ? request : undefined;
    },
    async insert(request) {
      requests.set(request.id, request);
      return request;
    },
    async move(request, to, updatedAt) {
      const current = requests.get(request.id);
      if (current?.workspaceId !== request.workspaceId || current.status !== request.status) return;
      const updated: WorkRequest = { ...current, status: to, updatedAt };
      requests.set(updated.id, updated);
      return updated;
    },
  };
}
