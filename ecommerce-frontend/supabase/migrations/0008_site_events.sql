-- First-party site statistics for the Analytics tab in /admin.
--
-- One row per page view or buying step (product view, add to bag, checkout
-- opened). Written only by /api/track and read only by /api/admin/analytics,
-- both with the service role; row level security is on with no policies, so
-- the browser can never read or write this table.
--
-- No IP address, email or account is stored. visitor_hash is a one-way hash
-- of a daily salt + IP + browser, so it counts one visitor per day without
-- following anyone across days. Rows older than 14 months are deleted by
-- /api/cron/analytics-cleanup.
create table if not exists public.site_events (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  day           date not null default (now() at time zone 'America/Los_Angeles')::date,
  env           text not null default 'production',
  visitor_hash  text not null,
  kind          text not null
                  check (kind in ('pageview', 'product_view', 'add_to_cart', 'checkout_start')),
  path          text,
  source        text,
  referrer_host text,
  utm_source    text,
  utm_medium    text,
  utm_campaign  text,
  product_id    text,
  device        text,
  country       text
);

create index if not exists site_events_day_idx on public.site_events (env, day);
create index if not exists site_events_created_idx on public.site_events (created_at);

alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;

-- Everything the Analytics tab shows for one date range, in one call.
-- Days are Pacific time. Sales count paid and shipped orders (not pending,
-- refunded or cancelled), by the day they were paid.
create or replace function public.admin_site_analytics(p_env text, p_from date, p_to date)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with ev as (
    select * from site_events
    where env = p_env and day between p_from and p_to
  ),
  visits as (
    -- One row per visitor per day, with where that visit came from: the
    -- first event of the day that has a source, else Direct.
    select day, visitor_hash,
      coalesce(
        (array_agg(source order by created_at) filter (where source is not null))[1],
        'Direct'
      ) as source,
      (array_agg(device order by created_at))[1] as device
    from ev
    group by day, visitor_hash
  ),
  paid as (
    select o.id, o.total_cents,
      (coalesce(o.paid_at, o.created_at) at time zone 'America/Los_Angeles')::date as day
    from orders o
    where o.status in ('paid', 'fulfilled')
      and (coalesce(o.paid_at, o.created_at) at time zone 'America/Los_Angeles')::date
          between p_from and p_to
  ),
  days as (
    select d::date as day from generate_series(p_from, p_to, interval '1 day') d
  )
  select jsonb_build_object(
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', days.day,
        'visitors', (select count(*) from visits v where v.day = days.day),
        'pageviews', (select count(*) from ev where ev.day = days.day and ev.kind = 'pageview'),
        'orders', (select count(*) from paid p where p.day = days.day),
        'revenueCents', (select coalesce(sum(total_cents), 0) from paid p where p.day = days.day)
      ) order by days.day), '[]'::jsonb)
      from days
    ),
    'sources', (
      select coalesce(jsonb_agg(jsonb_build_object('source', source, 'visitors', n) order by n desc), '[]'::jsonb)
      from (select source, count(*) as n from visits group by source) s
    ),
    'devices', (
      select coalesce(jsonb_agg(jsonb_build_object('device', device, 'visitors', n) order by n desc), '[]'::jsonb)
      from (select coalesce(device, 'unknown') as device, count(*) as n from visits group by 1) s
    ),
    'funnel', jsonb_build_object(
      'visitors', (select count(*) from visits),
      'productViews', (select count(distinct (day, visitor_hash)) from ev where kind = 'product_view'),
      'addedToCart', (select count(distinct (day, visitor_hash)) from ev where kind = 'add_to_cart'),
      'checkoutStarted', (select count(distinct (day, visitor_hash)) from ev where kind = 'checkout_start'),
      'paid', (select count(*) from paid)
    ),
    'topViewed', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'productId', t.product_id, 'title', coalesce(p.title, t.product_id),
        'slug', p.slug, 'visitors', t.n) order by t.n desc), '[]'::jsonb)
      from (
        select product_id, count(distinct (day, visitor_hash)) as n
        from ev where kind = 'product_view' and product_id is not null
        group by product_id order by n desc limit 8
      ) t
      left join products p on p.id = t.product_id
    ),
    'topBought', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'productId', t.product_id, 'title', t.title, 'slug', t.slug,
        'quantity', t.qty, 'revenueCents', t.revenue) order by t.qty desc, t.revenue desc), '[]'::jsonb)
      from (
        select oi.product_id, max(oi.title) as title, max(oi.slug) as slug,
          sum(oi.quantity) as qty, sum(oi.line_total_cents) as revenue
        from order_items oi join paid on paid.id = oi.order_id
        where not oi.is_gift
        group by oi.product_id order by qty desc limit 8
      ) t
    )
  );
$$;

revoke all on function public.admin_site_analytics(text, date, date) from public, anon, authenticated;
grant execute on function public.admin_site_analytics(text, date, date) to service_role;
