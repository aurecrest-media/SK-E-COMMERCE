-- WooCommerce-style reports for the Analytics tab in /admin, plus the old
-- WooCommerce store's order history (copied once from Klaviyo's Placed Order
-- events by /api/admin/analytics), so customers who bought before the new
-- store opened on Dec 14, 2026 count as returning.
--
-- Read and written only by the API with the service role; row level
-- security on with no policies.

create table if not exists public.legacy_orders (
  id              text primary key,          -- 'woo-<order id>'
  order_number    text,
  email           text,
  first_name      text,
  last_name       text,
  placed_at       timestamptz not null,
  total_cents     integer not null default 0,
  shipping_cents  integer not null default 0,
  tax_cents       integer not null default 0,
  discount_cents  integer not null default 0,
  items           jsonb not null default '[]'::jsonb,
  imported_at     timestamptz not null default now()
);
create index if not exists legacy_orders_email_idx on public.legacy_orders (lower(email));
alter table public.legacy_orders enable row level security;
revoke all on public.legacy_orders from anon, authenticated;

drop function if exists public.admin_site_analytics(text, date, date);

-- Every order a customer has placed, old store and new, one row each.
-- New-store orders count once paid (refunded and cancelled ones are left out).
create or replace function public.customer_orders()
returns table (email text, first_name text, last_name text, at timestamptz,
               total_cents integer, source text, ref text)
language sql stable security invoker set search_path = public as $$
  select lower(trim(o.email)), o.first_name, o.last_name, coalesce(o.paid_at, o.created_at),
         o.total_cents, 'store', o.number
  from orders o
  where o.status in ('paid', 'fulfilled') and o.email is not null
  union all
  select lower(trim(l.email)), l.first_name, l.last_name, l.placed_at, l.total_cents, 'old', l.id
  from legacy_orders l
  where l.email like '%@%'
$$;

-- Revenue, products, coupons, visitors and buying steps for one date range
-- (Pacific days). Woo's definitions: orders counted on the day they were paid
-- (refunded ones too); returns counted on the day of the refund.
--   gross = items before discounts, coupons = discounts, net = gross - coupons
--   - returns, total = net + shipping + taxes (shipping and taxes net of refunds).
create or replace function public.admin_sales_report(p_env text, p_from date, p_to date)
returns jsonb
language sql stable security invoker set search_path = public as $$
  with
  pdays as (select d::date as day from generate_series(p_from, p_to, interval '1 day') d),
  paid as (
    select o.*, (coalesce(o.paid_at, o.created_at) at time zone 'America/Los_Angeles')::date as day
    from orders o
    where o.status in ('paid', 'fulfilled', 'refunded')
      and (coalesce(o.paid_at, o.created_at) at time zone 'America/Los_Angeles')::date between p_from and p_to
  ),
  refunds as (
    select o.*, (o.refunded_at at time zone 'America/Los_Angeles')::date as day
    from orders o
    where o.status = 'refunded' and o.refunded_at is not null
      and (o.refunded_at at time zone 'America/Los_Angeles')::date between p_from and p_to
  ),
  items as (
    select paid.day, oi.order_id, oi.product_id, oi.title, oi.slug, oi.quantity,
           oi.line_total_cents, oi.is_gift
    from order_items oi join paid on paid.id = oi.order_id
  ),
  ev as (select * from site_events where env = p_env and day between p_from and p_to),
  visits as (
    select day, visitor_hash,
      coalesce((array_agg(source order by created_at) filter (where source is not null))[1], 'Direct') as source,
      (array_agg(device order by created_at))[1] as device
    from ev group by day, visitor_hash
  ),
  daily as (
    select pdays.day,
      (select count(*) from visits v where v.day = pdays.day) as visitors,
      (select count(*) from ev where ev.day = pdays.day and ev.kind = 'pageview') as pageviews,
      (select count(*) from paid p where p.day = pdays.day) as orders,
      (select coalesce(sum(quantity), 0) from items i where i.day = pdays.day and not i.is_gift) as items_sold,
      (select coalesce(sum(subtotal_cents), 0) from paid p where p.day = pdays.day) as gross,
      (select coalesce(sum(discount_cents), 0) from paid p where p.day = pdays.day) as coupons,
      (select coalesce(sum(subtotal_cents - discount_cents), 0) from refunds r where r.day = pdays.day) as returns,
      (select coalesce(sum(shipping_cents), 0) from paid p where p.day = pdays.day)
        - (select coalesce(sum(shipping_cents), 0) from refunds r where r.day = pdays.day) as shipping,
      (select coalesce(sum(tax_cents), 0) from paid p where p.day = pdays.day)
        - (select coalesce(sum(tax_cents), 0) from refunds r where r.day = pdays.day) as taxes,
      (select count(*) from paid p where p.day = pdays.day and p.discount_cents > 0) as discounted_orders
    from pdays
  ),
  cust as (
    -- Customers who paid in the range; returning = bought before (old store too).
    select lower(trim(p.email)) as email, min(coalesce(p.paid_at, p.created_at)) as first_in_range
    from paid p where p.status in ('paid', 'fulfilled') and p.email is not null
    group by 1
  ),
  cust_typed as (
    select c.email,
      exists (select 1 from customer_orders() co
              where co.email = c.email and co.at < c.first_in_range) as is_returning
    from cust c
  )
  select jsonb_build_object(
    'daily', (select coalesce(jsonb_agg(jsonb_build_object(
        'day', day, 'visitors', visitors, 'pageviews', pageviews, 'orders', orders,
        'itemsSold', items_sold, 'grossCents', gross, 'couponsCents', coupons,
        'returnsCents', returns, 'netCents', gross - coupons - returns,
        'shippingCents', shipping, 'taxesCents', taxes,
        'totalCents', gross - coupons - returns + shipping + taxes,
        'discountedOrders', discounted_orders) order by day), '[]'::jsonb) from daily),
    'customers', jsonb_build_object(
      'total', (select count(*) from cust_typed),
      'returning', (select count(*) from cust_typed where is_returning),
      'new', (select count(*) from cust_typed where not is_returning)),
    'products', (select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t."itemsSold" desc, t."netCents" desc), '[]'::jsonb)
      from (select i.product_id as "productId", max(i.title) as title, max(i.slug) as slug,
                   sum(i.quantity) as "itemsSold", sum(i.line_total_cents) as "netCents",
                   count(distinct i.order_id) as orders
            from items i where not i.is_gift group by i.product_id) t),
    'coupons', (select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.orders desc), '[]'::jsonb)
      from (select upper(promo_code) as code, count(*) as orders, sum(discount_cents) as "discountCents"
            from paid where promo_code is not null and promo_code <> '' group by 1) t),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', source, 'visitors', n) order by n desc), '[]'::jsonb)
      from (select source, count(*) as n from visits group by source) s),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('device', device, 'visitors', n) order by n desc), '[]'::jsonb)
      from (select coalesce(device, 'unknown') as device, count(*) as n from visits group by 1) s),
    'funnel', jsonb_build_object(
      'visitors', (select count(*) from visits),
      'productViews', (select count(distinct (day, visitor_hash)) from ev where kind = 'product_view'),
      'addedToCart', (select count(distinct (day, visitor_hash)) from ev where kind = 'add_to_cart'),
      'checkoutStarted', (select count(distinct (day, visitor_hash)) from ev where kind = 'checkout_start'),
      'paid', (select count(*) from paid)),
    'topViewed', (select coalesce(jsonb_agg(jsonb_build_object(
        'productId', t.product_id, 'title', coalesce(p.title, t.product_id), 'slug', p.slug,
        'visitors', t.n) order by t.n desc), '[]'::jsonb)
      from (select product_id, count(distinct (day, visitor_hash)) as n from ev
            where kind = 'product_view' and product_id is not null
            group by product_id order by n desc limit 20) t
      left join products p on p.id = t.product_id)
  );
$$;

-- Orders paid in a date range, newest first, with Woo's "customer type".
create or replace function public.admin_orders_report(p_from date, p_to date)
returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t."paidAt" desc), '[]'::jsonb)
  from (
    select o.number, o.status, coalesce(o.paid_at, o.created_at) as "paidAt",
      trim(coalesce(o.first_name, '') || ' ' || coalesce(o.last_name, '')) as name,
      o.email, upper(nullif(o.promo_code, '')) as coupon,
      o.subtotal_cents - o.discount_cents as "netCents", o.total_cents as "totalCents",
      case when exists (select 1 from customer_orders() co
                        where co.email = lower(trim(o.email))
                          and co.at < coalesce(o.paid_at, o.created_at))
           then 'Returning' else 'New' end as "customerType",
      (select coalesce(sum(quantity), 0) from order_items oi where oi.order_id = o.id and not oi.is_gift) as "itemsSold",
      (select coalesce(jsonb_agg(jsonb_build_object('title', oi.title, 'quantity', oi.quantity) order by oi.title), '[]'::jsonb)
         from order_items oi where oi.order_id = o.id and not oi.is_gift) as products
    from orders o
    where o.status in ('paid', 'fulfilled', 'refunded')
      and (coalesce(o.paid_at, o.created_at) at time zone 'America/Los_Angeles')::date between p_from and p_to
    order by coalesce(o.paid_at, o.created_at) desc
    limit 500
  ) t;
$$;

-- Customers: everyone who ever bought (old store included), one row per
-- email, with orders, total spend and first and last order. p_all false keeps
-- only those who bought in the range.
create or replace function public.admin_customers_report(p_from date, p_to date, p_all boolean)
returns jsonb
language sql stable security invoker set search_path = public as $$
  with co as (select * from customer_orders()),
  per as (
    select email,
      (array_agg(nullif(trim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')), '') order by at desc))[1] as name,
      count(*) as orders, sum(total_cents) as spent, min(at) as first_at, max(at) as last_at,
      count(*) filter (where source = 'old') as old_orders,
      count(*) filter (where (at at time zone 'America/Los_Angeles')::date between p_from and p_to) as orders_in_range,
      coalesce(sum(total_cents) filter (where (at at time zone 'America/Los_Angeles')::date between p_from and p_to), 0) as spent_in_range
    from co group by email
  )
  select jsonb_build_object(
    'totalCustomers', (select count(*) from per),
    'returningAllTime', (select count(*) from per where orders > 1),
    'oldStoreOrders', (select count(*) from legacy_orders),
    'customers', (select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t."lastOrderAt" desc), '[]'::jsonb) from (
      select name, email, orders, spent as "spentCents", first_at as "firstOrderAt", last_at as "lastOrderAt",
             old_orders as "oldStoreOrders", orders_in_range as "ordersInRange", spent_in_range as "spentInRangeCents"
      from per where p_all or orders_in_range > 0
      order by last_at desc limit 1000) t)
  );
$$;

revoke all on function public.customer_orders() from public, anon, authenticated;
revoke all on function public.admin_sales_report(text, date, date) from public, anon, authenticated;
revoke all on function public.admin_orders_report(date, date) from public, anon, authenticated;
revoke all on function public.admin_customers_report(date, date, boolean) from public, anon, authenticated;
grant execute on function public.customer_orders() to service_role;
grant execute on function public.admin_sales_report(text, date, date) to service_role;
grant execute on function public.admin_orders_report(date, date) to service_role;
grant execute on function public.admin_customers_report(date, date, boolean) to service_role;
