import { extractDraft, extractionInput } from "@/lib/extraction";
import { apiError, authenticated, readInput } from "@/lib/http";

export function POST(request: Request) {
  return authenticated(async (actor) => {
    if (actor.role !== "creator") {
      return apiError(403, "forbidden", "Only creators can generate draft suggestions.");
    }
    const parsed = await readInput(request, extractionInput);
    if (parsed.response) return parsed.response;

    try {
      return Response.json(await extractDraft(parsed.data.notes));
    } catch {
      return apiError(502, "extraction_unavailable", "Could not suggest a draft. Try again or fill the fields manually.");
    }
  });
}
