import { requestRepository } from "@/lib/data";
import { extractionMode } from "@/lib/extraction";
import { listRequests } from "@/lib/requests";
import { readActor } from "@/lib/session";
import { Desk } from "./desk";

export default async function Home() {
  const actor = await readActor();
  const requests = actor ? await listRequests(requestRepository(), actor) : [];
  return <Desk initialRole={actor?.role ?? null} initialRequests={requests} extractionMode={extractionMode()} />;
}
