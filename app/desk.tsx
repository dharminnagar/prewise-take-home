"use client";

import { useState, type FormEvent } from "react";
import { statuses, type Action, type RequestView, type Role, type Status } from "@/lib/workflow";

const statusNames = {
  draft: "Draft", submitted: "Submitted", approved: "Approved",
  rejected: "Rejected", cancelled: "Cancelled",
} satisfies Record<Status, string>;

const actionNames = {
  submit: "Submit for review", approve: "Approve", reject: "Reject", cancel: "Cancel request",
} satisfies Record<Action, string>;

const actionResults: Record<Action, string> = {
  submit: "Request submitted for review.", approve: "Request approved.",
  reject: "Request rejected.", cancel: "Request cancelled.",
};

type Filter = Status | "all";
type ApiFailure = { error?: { message?: string; code?: string; details?: { fieldErrors?: Record<string, string[]> } } };

async function callApi<T>(url: string, method = "GET", data?: object): Promise<T> {
  const response = await fetch(url, {
    method,
    ...(data ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}),
    cache: "no-store",
  });
  if (!response.ok) {
    const problem: ApiFailure = await response.json().catch(() => ({}));
    throw new Error(
      Object.values(problem.error?.details?.fieldErrors ?? {}).flat().join(" ") ||
      problem.error?.message || "Could not reach Request Desk. Try again.",
      { cause: problem.error?.code },
    );
  }
  return response.json() as Promise<T>;
}

function StatusBadge({ status }: { status: Status }) {
  return <span className="status" data-status={status}><span aria-hidden="true" />{statusNames[status]}</span>;
}

function shortId(id: string) {
  return `RQ-${id.slice(0, 6).toUpperCase()}`;
}

export function Desk({
  initialRole, initialRequests,
}: {
  initialRole: Role | null;
  initialRequests: RequestView[];
}) {
  const [role, setRole] = useState<Role | null>(initialRole);
  const [requests, setRequests] = useState(initialRequests);
  const [filter, setFilter] = useState<Filter>(initialRole === "reviewer" ? "submitted" : "all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const visible = filter === "all" ? requests : requests.filter((request) => request.status === filter);
  const selected = requests.find((request) => request.id === selectedId);
  const count = (status: Status) => requests.filter((request) => request.status === status).length;

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    const result = await callApi<{ requests: RequestView[] }>("/api/requests");
    setRequests(result.requests);
  }

  function switchRole(next: Role) {
    void run(async () => {
      await callApi("/api/session", "POST", { role: next });
      setRole(next);
      setRequests([]);
      setSelectedId(null);
      setFilter(next === "reviewer" ? "submitted" : "all");
      await refresh();
    });
  }

  function startDraft() {
    setSelectedId(null);
    requestAnimationFrame(() => document.getElementById("title")?.focus());
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const result = await callApi<{ request: RequestView }>("/api/requests", "POST", { title, description });
      setRequests((current) => [result.request, ...current]);
      setFilter("all");
      setSelectedId(result.request.id);
      setTitle("");
      setDescription("");
      setNotice("Draft created.");
    });
  }

  function transition(request: RequestView, action: Action) {
    void run(async () => {
      try {
        const result = await callApi<{ request: RequestView }>(`/api/requests/${request.id}`, "PATCH", { action });
        setRequests((current) => current.map((item) => item.id === request.id ? result.request : item));
        setNotice(actionResults[action]);
      } catch (failure) {
        if (failure instanceof Error && ["status_conflict", "invalid_transition", "not_found"].includes(String(failure.cause))) {
          await refresh().catch(() => undefined);
        }
        throw failure;
      }
    });
  }

  return (
    <>
      <header className="top">
        <div className="container top-content">
          <div className="wordmark">
            <span className="brand" aria-hidden="true"><i /><i /><i /></span>
            <span>Request Desk</span>
          </div>
          <div className="perspective">
            <span className="demo-label">Demo role</span>
            <div className="role-toggle" aria-label="Demo role" role="group">
              {(["creator", "reviewer"] as const).map((option) => (
                <button key={option} type="button" aria-pressed={role === option} disabled={busy}
                  onClick={() => switchRole(option)}>{option === "creator" ? "Creator" : "Reviewer"}</button>
              ))}
            </div>
          </div>
        </div>
      </header>
      <main className="container main">
        <section className="intro">
          <div><h1>{role === "reviewer" ? "Review queue" : "Requests"}</h1>
            <p>{role === "reviewer" ? "Review submitted requests and record a decision." : "Create, submit, and track requests through review."}</p>
          </div>
          {role === "creator" && <button className="button primary" type="button" onClick={startDraft}>+ New request</button>}
        </section>
        {error && <p role="alert" className="feedback error">{error}</p>}
        {notice && <p role="status" className="feedback success">{notice}</p>}
        {!role ? (
          <section className="welcome card">
            <span className="empty-mark" aria-hidden="true">↗</span>
            <h2>Start a demo workspace</h2>
            <p>Create a request, then switch to Reviewer to see how it moves through the queue.</p>
            <button type="button" className="button primary" disabled={busy} onClick={() => switchRole("creator")}>
              {busy ? "Opening workspace…" : "Continue as Creator"}
            </button>
          </section>
        ) : (
          <>
            <section className="metrics" aria-label="Request overview">
              {(role === "creator" ? ["draft", "submitted", "approved"] as const : ["submitted", "approved", "rejected"] as const).map((status) => (
                <article key={status} className="metric card">
                  <span>{status === "submitted" ? "Awaiting review" : statusNames[status]}</span>
                  <strong>{count(status).toLocaleString()}</strong>
                </article>
              ))}
            </section>
            <div className="columns" aria-busy={busy}>
              <section className="card queue" aria-labelledby="queue-heading">
                <div className="panel-heading"><h2 id="queue-heading">Request queue</h2>
                  <button className="quiet" type="button" onClick={() => void run(refresh)} disabled={busy}>Refresh</button>
                </div>
                <div className="filters" role="group" aria-label="Filter requests">
                  <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
                  {statuses.filter((status) => role === "creator" || (status !== "draft" && status !== "cancelled")).map((status) => (
                    <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{statusNames[status]}</button>
                  ))}
                </div>
                {visible.length ? (
                  <ul className="rows">
                    {visible.map((request) => (
                      <li key={request.id}>
                        <button type="button" className="request-row" aria-pressed={selectedId === request.id}
                          onClick={() => setSelectedId(request.id)}>
                          <span><small>{shortId(request.id)}</small><strong>{request.title}</strong></span>
                          <StatusBadge status={request.status} />
                          <span className="chevron" aria-hidden="true">›</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="empty">
                    <span className="empty-mark" aria-hidden="true">≡</span>
                    <h3>{busy ? "Loading requests" : filter === "all" ? "No requests yet" : `No ${filter} requests`}</h3>
                    <p>{role === "reviewer" ? "Requests appear here after a creator submits them." : "Create a draft to start tracking a request."}</p>
                  </div>
                )}
              </section>
              <section className="card inspector" aria-label={selected ? "Request details" : "New request panel"}>
                {selected ? (
                  <>
                    <div className="panel-heading"><span className="request-id">{shortId(selected.id)}</span>
                      <button type="button" className="quiet" onClick={() => setSelectedId(null)}>Close</button>
                    </div>
                    <div className="inspector-content">
                      <StatusBadge status={selected.status} />
                      <h2 className="request-title">{selected.title}</h2>
                      <p className="request-description">{selected.description}</p>
                      {selected.actions.length > 0 && <div className="actions">
                        {selected.actions.map((action) => (
                          <button type="button" key={action} disabled={busy} onClick={() => transition(selected, action)}
                            className={`button ${action === "submit" || action === "approve" ? "primary" : "secondary"}`}>{actionNames[action]}</button>
                        ))}
                      </div>}
                    </div>
                  </>
                ) : role === "creator" ? (
                  <>
                    <div className="panel-heading"><h2>New request</h2></div>
                    <form className="inspector-content form" onSubmit={create}>
                      <div><label htmlFor="title">Title</label>
                        <input id="title" value={title} required maxLength={100} onChange={(event) => setTitle(event.target.value)}
                          placeholder="e.g. Renew our design subscription" />
                      </div>
                      <div><label htmlFor="description">Description</label>
                        <textarea id="description" value={description} required maxLength={3000} rows={5}
                          onChange={(event) => setDescription(event.target.value)} placeholder="Describe what you need and why." />
                      </div>
                      <button className="button primary" type="submit" disabled={busy}>{busy ? "Working…" : "Save draft"}</button>
                    </form>
                  </>
                ) : (
                  <div className="empty"><span className="empty-mark" aria-hidden="true">›</span>
                    <h3>Select a request</h3>
                    <p>Open a request from the queue to read its details and review it.</p>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
