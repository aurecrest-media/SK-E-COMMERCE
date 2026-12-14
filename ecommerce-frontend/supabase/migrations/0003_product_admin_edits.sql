-- Admins can mark a product out of stock and change its price from /admin.
alter table public.products add column if not exists in_stock boolean not null default true;

-- Who changed what, for every edit made in /admin.
create table if not exists public.product_changes (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id),
  field text not null check (field in ('price_cents', 'in_stock')),
  old_value text,
  new_value text,
  changed_by text not null,
  changed_at timestamptz not null default now()
);
create index if not exists product_changes_changed_at_idx on public.product_changes (changed_at desc);
alter table public.product_changes enable row level security;
revoke all on public.product_changes from anon, authenticated;
grant all on public.product_changes to service_role;
