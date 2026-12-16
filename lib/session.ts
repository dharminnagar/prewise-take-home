import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sessionClaims } from "./validation";
import type { Actor, Role } from "./workflow";

const ageSeconds = 60 * 60 * 24 * 7;
const cookieName = "prewise-workspace";
const localState = globalThis as typeof globalThis & { prewiseSessionKey?: Buffer };

function sign(value: string) {
  const configured = process.env.DEMO_SESSION_SECRET;
  const key = configured ?? (localState.prewiseSessionKey ??= randomBytes(32));
  return createHmac("sha256", key).update(value).digest();
}

async function readClaims() {
  const jar = await cookies();
  const segments = jar.get(cookieName)?.value.split(".");
  if (segments?.length !== 2) return null;
  const [value, signature] = segments;
  const expected = sign(value);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const parsed = sessionClaims.safeParse(JSON.parse(Buffer.from(value, "base64url").toString()));
    return parsed.success && parsed.data.expiresAt > Date.now() ? parsed.data : null;
  } catch {
    return null;
  }
}

export function demoActor(role: Role, workspaceId: string): Actor {
  return { id: role === "creator" ? "demo-creator" : "demo-reviewer", role, workspaceId };
}

export async function readActor(): Promise<Actor | null> {
  const claims = await readClaims();
  return claims ? demoActor(claims.role, claims.workspaceId) : null;
}

export async function chooseRole(role: Role) {
  const jar = await cookies();
  const workspaceId = (await readClaims())?.workspaceId ?? randomUUID();
  const claims = { workspaceId, role, expiresAt: Date.now() + ageSeconds * 1000 };
  const value = Buffer.from(JSON.stringify(claims)).toString("base64url");
  jar.set(cookieName, `${value}.${sign(value).toString("base64url")}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.VERCEL === "1",
    path: "/", maxAge: ageSeconds,
  });
  return demoActor(role, workspaceId);
}
