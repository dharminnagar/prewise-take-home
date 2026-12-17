create table public.prewise_requests (
    id uuid primary key,
    workspace_id uuid not null,
    created_by text not null,
    title text not null check (char_length(btrim(title)) between 1 and 100),
    description text not null check (char_length(btrim(description)) between 1 and 3000),
    status text not null default 'draft'
        check (status in ('draft', 'submitted', 'approved', 'rejected', 'cancelled')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index prewise_requests_workspace_created_idx
    on public.prewise_requests (workspace_id, created_at desc, id desc);

alter table public.prewise_requests enable row level security;
revoke all on table public.prewise_requests from anon, authenticated;
grant select, insert, update on table public.prewise_requests to service_role;
