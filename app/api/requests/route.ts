import { requestRepository } from "@/lib/data";
import { authenticated, readInput } from "@/lib/http";
import { createRequest, listRequests } from "@/lib/requests";
import { draftInput } from "@/lib/validation";

export function GET() {
  return authenticated(async (actor) => {
    const requests = await listRequests(requestRepository(), actor);
    return Response.json({ requests });
  });
}

export function POST(request: Request) {
  return authenticated(async (actor) => {
    const parsed = await readInput(request, draftInput);
    if (parsed.response) return parsed.response;
    const result = await createRequest(requestRepository(), actor, parsed.data);
    return Response.json({ request: result }, { status: 201, headers: { Location: `/api/requests/${result.id}` } });
  });
}
