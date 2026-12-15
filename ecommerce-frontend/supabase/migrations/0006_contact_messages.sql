-- Messages sent from the Contact page. Written only by /api/contact with the
-- service role; read only by admins through /api/admin/messages.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  ip_hash text,
  emailed_at timestamptz,
  email_error text
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);
create index if not exists contact_messages_ip_hash_idx
  on public.contact_messages (ip_hash, created_at desc);

alter table public.contact_messages enable row level security;
