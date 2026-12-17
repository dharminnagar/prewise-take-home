import { z } from "zod";
import { readActor } from "./session";
import { isWorkflowError, type Actor } from "./workflow";

type ErrorDetails = ReturnType<typeof z.flattenError>;

const workflowStatus = {
  forbidden: 403,
  not_found: 404,
  invalid_transition: 409,
  status_conflict: 409,
  demo_capacity: 409,
} as const;

export function apiError(status: number, code: string, message: string, details?: ErrorDetails) {
  return Response.json({ error: { code, message, details } }, { status });
}

export async function readInput<T>(request: Request, schema: z.ZodType<T>) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return { response: apiError(415, "unsupported_media_type", "Send an application/json payload.") };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: apiError(400, "invalid_json", "Send a valid JSON body.") };
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    return {
      response: apiError(400, "invalid_input", "Check the fields and try again.", z.flattenError(result.error)),
    };
  }
  return { data: result.data };
}

export async function handle(work: () => Promise<Response>) {
  try {
    return await work();
  } catch (error) {
    if (isWorkflowError(error)) {
      return apiError(workflowStatus[error.code], error.code, error.message);
    }
    console.error("Request handling failed", error);
    return apiError(500, "server_error", "Something went wrong. Try again.");
  }
}

export async function authenticated(work: (actor: Actor) => Promise<Response>) {
  return handle(async () => {
    const actor = await readActor();
    if (!actor) return apiError(401, "session_required", "Choose a demo role first.");
    return work(actor);
  });
}
