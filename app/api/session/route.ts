import { apiError, handle, readInput } from "@/lib/http";
import { chooseRole, readActor } from "@/lib/session";
import { sessionInput } from "@/lib/validation";

export function GET() {
  return handle(async () => {
    const actor = await readActor();
    if (!actor) return apiError(401, "session_required", "Choose a demo role first.");
    return Response.json({ role: actor.role });
  });
}

export function POST(request: Request) {
  return handle(async () => {
    const parsed = await readInput(request, sessionInput);
    if (parsed.response) return parsed.response;
    const actor = await chooseRole(parsed.data.role, new URL(request.url).protocol === "https:");
    return Response.json({ role: actor.role });
  });
}
