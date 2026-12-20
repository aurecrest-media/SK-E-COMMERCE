-- Counts the old WooCommerce store's orders (legacy_orders) in the daily
-- sales numbers too, so "Previous year" in the Analytics tab compares with
-- what the old store sold. Klaviyo did not record the old store's refunds, so
-- old orders show no returns. Products, coupons and buying steps stay
-- new-store only (old product names do not match the new catalog).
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
  old as (
    select l.*, (l.placed_at at time zone 'America/Los_Angeles')::date as day,
      l.total_cents - l.shipping_cents - l.tax_cents as lines_cents,
      (select coalesce(sum((i ->> 'quantity')::numeric), 0) from jsonb_array_elements(l.items) i) as qty
    from legacy_orders l
    where (l.placed_at at time zone 'America/Los_Angeles')::date between p_from and p_to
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
      (select count(*) from paid p where p.day = pdays.day)
        + (select count(*) from old where old.day = pdays.day) as orders,
      (select coalesce(sum(quantity), 0) from items i where i.day = pdays.day and not i.is_gift)
        + (select coalesce(sum(qty), 0) from old where old.day = pdays.day) as items_sold,
      (select coalesce(sum(subtotal_cents), 0) from paid p where p.day = pdays.day)
        + (select coalesce(sum(lines_cents + discount_cents), 0) from old where old.day = pdays.day) as gross,
      (select coalesce(sum(discount_cents), 0) from paid p where p.day = pdays.day)
        + (select coalesce(sum(discount_cents), 0) from old where old.day = pdays.day) as coupons,
      (select coalesce(sum(subtotal_cents - discount_cents), 0) from refunds r where r.day = pdays.day) as returns,
      (select coalesce(sum(shipping_cents), 0) from paid p where p.day = pdays.day)
        - (select coalesce(sum(shipping_cents), 0) from refunds r where r.day = pdays.day)
        + (select coalesce(sum(shipping_cents), 0) from old where old.day = pdays.day) as shipping,
      (select coalesce(sum(tax_cents), 0) from paid p where p.day = pdays.day)
        - (select coalesce(sum(tax_cents), 0) from refunds r where r.day = pdays.day)
        + (select coalesce(sum(tax_cents), 0) from old where old.day = pdays.day) as taxes,
      (select count(*) from paid p where p.day = pdays.day and p.discount_cents > 0)
        + (select count(*) from old where old.day = pdays.day and old.discount_cents > 0) as discounted_orders,
      (select count(*) from old where old.day = pdays.day) as old_orders
    from pdays
  ),
  cust as (
    select email, min(at) as first_in_range from (
      select lower(trim(p.email)) as email, coalesce(p.paid_at, p.created_at) as at
      from paid p where p.status in ('paid', 'fulfilled') and p.email is not null
      union all
      select lower(trim(o.email)), o.placed_at from old o where o.email like '%@%'
    ) x group by email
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
        'discountedOrders', discounted_orders, 'oldStoreOrders', old_orders) order by day), '[]'::jsonb) from daily),
    'oldStoreOrders', (select count(*) from old),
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
revoke all on function public.admin_sales_report(text, date, date) from public, anon, authenticated;
grant execute on function public.admin_sales_report(text, date, date) to service_role;
