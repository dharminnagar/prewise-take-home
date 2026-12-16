import { z } from "zod";
import { actions, roles } from "./workflow.ts";

export const draftInput = z.strictObject({
  title: z.string().trim().min(1, "Enter a title.").max(100),
  description: z.string().trim().min(1, "Enter a description.").max(3000),
});
export const transitionInput = z.strictObject({ action: z.enum(actions) });
export const sessionInput = z.strictObject({ role: z.enum(roles) });
export const requestId = z.uuid();

export const sessionClaims = z.strictObject({
  workspaceId: z.uuid(),
  role: z.enum(roles),
  expiresAt: z.number().int().positive(),
});
