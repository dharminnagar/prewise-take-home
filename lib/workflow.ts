export const roles = ["creator", "reviewer"] as const;
export const statuses = ["draft", "submitted", "approved", "rejected", "cancelled"] as const;
export const actions = ["submit", "approve", "reject", "cancel"] as const;

export type Role = (typeof roles)[number];
export type Status = (typeof statuses)[number];
export type Action = (typeof actions)[number];

export type Actor = { id: string; role: Role; workspaceId: string };
export type RequestDraft = { title: string; description: string };
export type WorkRequest = RequestDraft & {
  id: string;
  status: Status;
  createdBy: string;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
};

const transitions = {
  submit: { role: "creator", from: ["draft"], to: "submitted" },
  approve: { role: "reviewer", from: ["submitted"], to: "approved" },
  reject: { role: "reviewer", from: ["submitted"], to: "rejected" },
  cancel: { role: "creator", from: ["draft", "submitted"], to: "cancelled" },
} satisfies Record<Action, { role: Role; from: Status[]; to: Status }>;

export class WorkflowError extends Error {
  constructor(
    readonly code: "forbidden" | "not_found" | "invalid_transition" | "status_conflict",
    message: string,
  ) {
    super(message);
  }
}

export function canView(request: WorkRequest, actor: Actor): boolean {
  if (request.workspaceId !== actor.workspaceId) return false;
  return actor.role === "creator" ? request.createdBy === actor.id : request.status !== "draft";
}

export function nextStatus(request: WorkRequest, actor: Actor, action: Action): Status {
  const rule = transitions[action];
  if (
    actor.workspaceId !== request.workspaceId ||
    actor.role !== rule.role ||
    (rule.role === "creator" && request.createdBy !== actor.id)
  ) {
    throw new WorkflowError("forbidden", "Your role cannot perform this action on this request.");
  }

  const allowedStatuses: readonly Status[] = rule.from;
  if (!allowedStatuses.includes(request.status)) {
    throw new WorkflowError("invalid_transition", `You cannot ${action} a ${request.status} request.`);
  }

  return rule.to;
}

export function availableActions(request: WorkRequest, actor: Actor): Action[] {
  return actions.filter((action) => {
    try {
      nextStatus(request, actor, action);
      return true;
    } catch (error) {
      if (error instanceof WorkflowError) return false;
      throw error;
    }
  });
}

export function publicRequest(request: WorkRequest, actor: Actor) {
  return {
    id: request.id,
    createdBy: request.createdBy,
    title: request.title,
    description: request.description,
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    actions: availableActions(request, actor),
  };
}

export type RequestView = ReturnType<typeof publicRequest>;
