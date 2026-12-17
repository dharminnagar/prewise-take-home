import { createMemoryRepository, type RequestRepository } from "./repository";
import { createSupabaseRepository } from "./supabase";

const localState = globalThis as typeof globalThis & { prewiseRequests?: RequestRepository };

function configuredRepository() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) return createSupabaseRepository(url, key);
  if (url || key) throw new Error("Configure both SUPABASE_URL and SUPABASE_SECRET_KEY.");
  return createMemoryRepository();
}

export function requestRepository(): RequestRepository {
  return localState.prewiseRequests ??= configuredRepository();
}
