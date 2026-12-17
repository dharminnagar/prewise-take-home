# Request Desk

A small Next.js app for creating requests, submitting them for review, and recording decisions. The dashboard provides separate Creator and Reviewer views of the same demo workspace. Creators can write a request from scratch or turn rough notes into an editable draft.

[Live demo](https://prewise-take-home.vercel.app) · [Captioned walkthrough](https://github.com/dharminnagar/prewise-take-home/releases/tag/v1.0.0)

The public demo starts in no-credentials mode. It stores a small, encrypted workspace snapshot in your browser and uses local extraction rules. Supabase and model extraction can be enabled using the setup below.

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
| POST | `/api/requests/extract` | Suggest a draft from `notes` in Creator mode |
| GET | `/api/requests/:id` | Read one visible request |
| PATCH | `/api/requests/:id` | Apply `submit`, `approve`, `reject`, or `cancel` using the `action` field |

The API derives identity from a signed, HTTP-only cookie. Zod validates the JSON payload. Errors include a machine-readable code and a message. Status updates compare the stored state to the state read by the workflow service, so simultaneous conflicting actions cannot both succeed.

## Supabase and deployment

1. Open your Supabase project and run [the migration](supabase/migrations/20261217000000_create_requests.sql) in the SQL editor or with your migration workflow.
2. Copy `.env.example` to `.env.local`. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` to the project's API URL and server-side secret. A legacy service-role JWT is also accepted. Generate a fresh `DEMO_SESSION_SECRET` of at least 32 characters, for example with `openssl rand -hex 32`.
3. Import this repository as a Next.js project on Vercel and set the same variables in the production environment. Deploy and check that a request still appears after refreshing or reopening the same browser session.

The application server is the only database client. The table has row-level security enabled and browser roles lack table access. The server scopes each read by the signed browser workspace before applying creator ownership or reviewer visibility. The write matches the workspace, request ID, and expected status in one operation.

With both Supabase variables blank, local development uses in-memory storage and resets when the process stops. On Vercel the demo uses a size-limited encrypted cookie, so requests survive a reload without a hosted database. The cookie mode is intended for one evaluator at a time. Supabase provides shared, durable storage and protects concurrent updates across browser tabs and server instances. The local role selector exists for evaluation. A production system with separate real users would replace it with a trusted authentication provider and a server-side membership lookup.

## Draft suggestions

Open **Draft from notes**, generate a suggestion, and choose **Use this suggestion** to populate the editable form fields. The response contains a title, description, category, and optional clarification questions. Suggestions never change a request or its status. Saving still goes through the standard Creator-only endpoint.

Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL` to enable model extraction. The backend requests a strict JSON Schema response and validates it again before returning it to the UI. The external call runs only when the creator clicks **Generate suggestion**. Without an API key, local rules suggest a title and category while preserving the source notes as the description. The UI identifies which mode is active.

## Code layout

- `lib/workflow.ts` defines the transition rules and role checks.
- `lib/requests.ts` applies those rules before calling the repository.
- `lib/repository.ts` and `lib/supabase.ts` implement the in-memory and persistent storage paths.
- `lib/extraction.ts` handles model responses and local suggestions.
- `app/api` handles HTTP validation, session lookup, responses, and error codes.
