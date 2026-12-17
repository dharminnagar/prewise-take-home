import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import type { RequestRepository } from "./repository.ts";
import { workflowError, type WorkRequest } from "./workflow.ts";

const cookieLimit = 3600;
const maxDecodedBytes = 96000;
const capacityError = () => workflowError("demo_capacity", "This demo workspace is full. Use a new browser session or connect Supabase for larger workspaces.");

export type WorkspaceState = {
  read(): Promise<string | undefined>;
  write(value: string): Promise<void>;
};

function encryptionKey(secret: string) {
  return createHash("sha256").update("prewise-workspace-snapshot\0").update(secret).digest();
}

function encode(requests: WorkRequest[], workspaceId: string, key: Buffer) {
  const serialized = Buffer.from(JSON.stringify(requests));
  if (serialized.length > maxDecodedBytes) throw capacityError();

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(workspaceId));
  const packed = deflateRawSync(serialized);
  const encrypted = Buffer.concat([cipher.update(packed), cipher.final()]);
  const result = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");

  if (result.length > cookieLimit) throw capacityError();
  return result;
}

function decode(value: string | undefined, workspaceId: string, key: Buffer): WorkRequest[] {
  if (!value || value.length > cookieLimit) return [];
  const packed = Buffer.from(value, "base64url");
  if (packed.length <= 28) return [];

  try {
    const cipher = createDecipheriv("aes-256-gcm", key, packed.subarray(0, 12));
    cipher.setAAD(Buffer.from(workspaceId));
    cipher.setAuthTag(packed.subarray(12, 28));
    const decrypted = Buffer.concat([cipher.update(packed.subarray(28)), cipher.final()]);
    const decoded = inflateRawSync(decrypted, { maxOutputLength: maxDecodedBytes });
    return JSON.parse(decoded.toString()) as WorkRequest[];
  } catch {
    return [];
  }
}

export function createBrowserRepository(state: WorkspaceState, secret: string): RequestRepository {
  const key = encryptionKey(secret);
  const read = async (workspaceId: string) => decode(await state.read(), workspaceId, key);

  return {
    list: read,
    async find(workspaceId, id) {
      return (await read(workspaceId)).find((request) => request.id === id);
    },
    async insert(request) {
      const requests = await read(request.workspaceId);
      await state.write(encode([request, ...requests], request.workspaceId, key));
      return request;
    },
    async move(request, to, updatedAt) {
      const requests = await read(request.workspaceId);
      const index = requests.findIndex((item) => item.id === request.id && item.status === request.status);
      if (index < 0) return undefined;
      const updated: WorkRequest = { ...requests[index], status: to, updatedAt };
      requests[index] = updated;
      await state.write(encode(requests, request.workspaceId, key));
      return updated;
    },
  };
}
