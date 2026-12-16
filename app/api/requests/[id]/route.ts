import { requestRepository } from "@/lib/data";
import { apiError, authenticated, readInput } from "@/lib/http";
import { getRequest, transitionRequest } from "@/lib/requests";
import { requestId, transitionInput } from "@/lib/validation";
import { publicRequest } from "@/lib/workflow";

type RouteContext = { params: Promise<{ id: string }> };

export function GET(_: Request, context: RouteContext) {
  return authenticated(async (actor) => {
    const { id } = await context.params;
    if (!requestId.safeParse(id).success) return apiError(400, "invalid_id", "Invalid request ID.");
    const record = await getRequest(requestRepository(), actor, id);
    return Response.json({ request: publicRequest(record, actor) });
  });
}

export function PATCH(request: Request, context: RouteContext) {
  return authenticated(async (actor) => {
    const { id } = await context.params;
    if (!requestId.safeParse(id).success) return apiError(400, "invalid_id", "Invalid request ID.");
    const parsed = await readInput(request, transitionInput);
    if (parsed.response) return parsed.response;
    const record = await transitionRequest(requestRepository(), actor, id, parsed.data.action);
    return Response.json({ request: record });
  });
}
