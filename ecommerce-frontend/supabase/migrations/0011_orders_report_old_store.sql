-- The Orders report also lists the old WooCommerce store's orders (from
-- legacy_orders), marked status 'old', so orders before Dec 14, 2026 show up.
create or replace function public.admin_orders_report(p_from date, p_to date)
returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t."paidAt" desc), '[]'::jsonb)
  from (
    (select o.number, o.status, coalesce(o.paid_at, o.created_at) as "paidAt",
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
      and (coalesce(o.paid_at, o.created_at) at time zone 'America/Los_Angeles')::date between p_from and p_to)
    union all
    (select '#' || coalesce(l.order_number, l.id), 'old', l.placed_at,
      trim(coalesce(l.first_name, '') || ' ' || coalesce(l.last_name, '')), l.email, null,
      l.total_cents - l.shipping_cents - l.tax_cents, l.total_cents,
      case when exists (select 1 from customer_orders() co
                        where co.email = lower(trim(l.email)) and co.at < l.placed_at)
           then 'Returning' else 'New' end,
      (select coalesce(sum((i ->> 'quantity')::numeric), 0) from jsonb_array_elements(l.items) i),
      (select coalesce(jsonb_agg(jsonb_build_object('title', i ->> 'name', 'quantity', (i ->> 'quantity')::numeric)), '[]'::jsonb)
         from jsonb_array_elements(l.items) i)
    from legacy_orders l
    where (l.placed_at at time zone 'America/Los_Angeles')::date between p_from and p_to)
    order by 3 desc
    limit 500
  ) t;
$$;
revoke all on function public.admin_orders_report(date, date) from public, anon, authenticated;
grant execute on function public.admin_orders_report(date, date) to service_role;
