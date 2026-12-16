# Request Desk

A small Next.js app for creating requests, submitting them for review, and recording decisions. The dashboard provides separate Creator and Reviewer views of the same demo workspace.

## Local setup

Use Node.js 22.18 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Choose **Creator**, save a draft, and submit it for review. Switch to **Reviewer**, open the submitted request, and approve or reject it.

```sh
npm test
npm run typecheck
npm run build
```

## Workflow

| Current state | Action | Who | Result |
| --- | --- | --- | --- |
| Draft | Submit | Owner | Submitted |
| Draft | Cancel | Owner | Cancelled |
| Submitted | Cancel | Owner | Cancelled |
| Submitted | Approve | Reviewer | Approved |
| Submitted | Reject | Reviewer | Rejected |

Approved, rejected, and cancelled requests are terminal. Each browser gets a private demo workspace. Creators see their own requests. Reviewers see submitted requests and review decisions. The demo role selector is intentionally open inside that workspace so an evaluator can try both roles with one browser.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/session` | Read the current demo role |
| POST | `/api/session` | Choose a role using `{"role":"creator"}` or `{"role":"reviewer"}` |
| GET | `/api/requests` | List requests visible to the current actor |
| POST | `/api/requests` | Create a draft with `title` and `description` |
| GET | `/api/requests/:id` | Read one visible request |
| PATCH | `/api/requests/:id` | Apply `submit`, `approve`, `reject`, or `cancel` using the `action` field |

The API derives identity from a signed, HTTP-only cookie. Zod validates the JSON payload. Errors include a machine-readable code and a message. Status updates compare the stored state to the state read by the workflow service, so simultaneous conflicting actions cannot both succeed.

## Local storage and configuration

The local repository stores requests in memory. It requires no credentials and resets when the process stops. Set `DEMO_SESSION_SECRET` to a long, random value to keep demo cookies valid across server processes. Keep this value server-side.
