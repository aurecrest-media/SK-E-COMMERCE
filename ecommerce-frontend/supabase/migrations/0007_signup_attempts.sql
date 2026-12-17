-- One row per newsletter signup or spin-wheel email claim, by hashed network,
-- so /api/subscribe and /api/promo/claim can cap how many a network sends in
-- an hour. Written and read only by the API with the service role.
create table if not exists public.signup_attempts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null,
  ip_hash text not null
);

create index if not exists signup_attempts_lookup_idx
  on public.signup_attempts (kind, ip_hash, created_at desc);

alter table public.signup_attempts enable row level security;
revoke all on public.signup_attempts from anon, authenticated;
