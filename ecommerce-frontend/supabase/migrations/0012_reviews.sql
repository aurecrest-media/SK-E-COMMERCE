-- Product reviews written on the site, plus real reviews staff collected in
-- person. Written and read only by /api/reviews and /api/admin/reviews with
-- the service role; the public endpoint never returns email or network data.
-- The 151 reviews from the old store stay in src/data/reviews.json.
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id text not null,
  rating smallint not null check (rating between 1 and 5),
  name text not null check (char_length(name) between 1 and 60),
  body text not null check (char_length(body) between 3 and 2000),
  -- The day the review was written (for in-store ones, the day it was given).
  review_date date not null default (now() at time zone 'America/Los_Angeles')::date,
  source text not null default 'website' check (source in ('website', 'store')),
  -- Private: only for matching an order and one review per product.
  email text,
  language text,
  ip_hash text,
  -- True only when the email matches a paid order that holds this product.
  verified boolean not null default false,
  order_ref text,
  status text not null default 'pending' check (status in ('pending', 'published', 'removed')),
  -- A low rating is not on this list on purpose: honest negative reviews stay
  -- up (FTC rule on reviews, 16 CFR 465.7).
  removed_reason text check (
    removed_reason in ('spam', 'abusive', 'off_topic', 'private_info', 'duplicate')
  ),
  moderated_by text,
  moderated_at timestamptz,
  constraint reviews_removed_needs_reason check ((status = 'removed') = (removed_reason is not null)),
  constraint reviews_website_needs_email check (source = 'store' or email is not null),
  constraint reviews_store_not_verified check (source = 'website' or not verified)
);

create index if not exists reviews_status_idx on public.reviews (status, created_at desc);
-- One review per product per email. A removed one frees the email again, so
-- spam sent under someone's address cannot block the real person.
create unique index if not exists reviews_one_per_email_idx
  on public.reviews (product_id, email)
  where source = 'website' and status <> 'removed';

alter table public.reviews enable row level security;
revoke all on table public.reviews from anon, authenticated;
grant select, insert, update on table public.reviews to service_role;
