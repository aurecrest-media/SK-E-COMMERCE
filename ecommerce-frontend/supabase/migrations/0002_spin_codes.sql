-- First-order welcome codes from the spin wheel: one per email, single use,
-- 72 hour expiry. Only the server (service role) reads or writes it.
create table if not exists public.spin_codes (
  code text primary key,
  email text not null,
  prize text not null check (prize in ('pct10', 'freeship', 'pct15', 'pct20')),
  percent_off integer not null default 0 check (percent_off between 0 and 100),
  free_shipping boolean not null default false,
  min_subtotal_cents integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  reserved_order_id uuid references public.orders(id) on delete set null,
  redeemed_order_id uuid references public.orders(id) on delete set null,
  redeemed_at timestamptz
);
create unique index if not exists spin_codes_email_key on public.spin_codes (lower(email));
alter table public.spin_codes enable row level security;
revoke all on public.spin_codes from anon, authenticated;
