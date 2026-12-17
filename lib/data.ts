import { cookies } from "next/headers";
import { createBrowserRepository } from "./browser-storage";
import { createMemoryRepository, type RequestRepository } from "./repository";
import { createSupabaseRepository } from "./supabase";

const localState = globalThis as typeof globalThis & { prewiseRequests?: RequestRepository };

function configuredRepository() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) return createSupabaseRepository(url, key);
  if (url || key) throw new Error("Configure both SUPABASE_URL and SUPABASE_SECRET_KEY.");
  if (process.env.VERCEL === "1") {
    const secret = process.env.DEMO_SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) throw new Error("Configure a stable DEMO_SESSION_SECRET.");
    const cookie = "prewise-preview-requests";
    return createBrowserRepository({
      async read() { return (await cookies()).get(cookie)?.value; },
      async write(value) {
        (await cookies()).set(cookie, value, {
          httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 604800,
        });
      },
    }, secret);
  }
  return createMemoryRepository();
}

export function requestRepository(): RequestRepository {
  return localState.prewiseRequests ??= configuredRepository();
}
