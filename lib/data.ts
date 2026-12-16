import { createMemoryRepository, type RequestRepository } from "./repository";

const localState = globalThis as typeof globalThis & { prewiseRequests?: RequestRepository };

export function requestRepository(): RequestRepository {
  return localState.prewiseRequests ??= createMemoryRepository();
}
