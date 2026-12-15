-- Spin first, email after (John, Dec 15). Each spin is drawn and kept here
-- before any email is known, so a refresh or a second spin from the same
-- browser or network returns the same prize for 72 hours. Claiming with an
-- email turns the spin into a spin_codes row. Service role only.
create table if not exists public.spin_attempts (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  prize text not null check (prize in ('pct10', 'freeship', 'pct15', 'pct20')),
  created_at timestamptz not null default now(),
  claimed_email text,
  claimed_at timestamptz
);
create index if not exists spin_attempts_ip_recent on public.spin_attempts (ip_hash, created_at desc);
alter table public.spin_attempts enable row level security;
revoke all on public.spin_attempts from anon, authenticated;
