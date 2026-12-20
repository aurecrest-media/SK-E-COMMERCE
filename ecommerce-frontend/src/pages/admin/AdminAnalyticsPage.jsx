import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/formatCurrency';
import {
  AdminError,
  COMPARE,
  compareRange,
  DateRangeControl,
  getAdminAnalytics,
  longDay,
  METRICS,
  PRESETS,
  presetRange,
  rangeLabel,
  ReportTable,
  series,
  shortDay,
  STATUS,
  SummaryTiles,
  TrendChart,
} from '@/features/admin';

const REPORTS = [
  { id: 'overview', label: 'Overview' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'orders', label: 'Orders' },
  { id: 'products', label: 'Products' },
  { id: 'customers', label: 'Customers' },
  { id: 'visitors', label: 'Visitors' },
];

// The summary numbers each report shows, as in WooCommerce Analytics.
const TILES = {
  overview: [
    'totalSales',
    'netSales',
    'orders',
    'aov',
    'itemsSold',
    'returns',
    'visitors',
    'returningCustomers',
  ],
  revenue: ['grossSales', 'returns', 'coupons', 'netSales', 'taxes', 'shipping', 'totalSales'],
  orders: ['orders', 'netSales', 'aov', 'itemsPerOrder'],
  products: ['itemsSold', 'netSales', 'orders'],
  customers: ['customersInRange', 'newCustomers', 'returningCustomers', 'returningShare'],
  visitors: ['visitors', 'pageviews', 'orders', 'conversion'],
};

const money = (cents) => formatCurrency(cents);
const number = (n) => Number(n ?? 0).toLocaleString('en-US');
const percent = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–');
const DEVICE = { phone: 'Phone', computer: 'Computer', tablet: 'Tablet', unknown: 'Unknown' };

/** Reads the report and date range from the address, so a refresh keeps them. */
function useReportState() {
  const [params, setParams] = useSearchParams();
  const preset = PRESETS.some((p) => p.id === params.get('period'))
    ? params.get('period')
    : 'month';
  const custom = preset === 'custom' && params.get('from') && params.get('to');
  const dates = custom ? { from: params.get('from'), to: params.get('to') } : presetRange(preset);
  const state = {
    report: REPORTS.some((r) => r.id === params.get('report')) ? params.get('report') : 'overview',
    preset: custom ? 'custom' : preset === 'custom' ? 'month' : preset,
    ...dates,
    compare: COMPARE.some((c) => c.id === params.get('compare')) ? params.get('compare') : 'period',
    interval: ['day', 'week', 'month'].includes(params.get('interval'))
      ? params.get('interval')
      : 'day',
  };
  const update = (changes) => {
    const next = { ...state, ...changes };
    const query = {
      report: next.report,
      period: next.preset,
      compare: next.compare,
      interval: next.interval,
    };
    if (next.preset === 'custom') Object.assign(query, { from: next.from, to: next.to });
    setParams(query, { replace: true });
  };
  return [state, update];
}

function Panel({ title, hint, children }) {
  return (
    <section className="rounded-card border-border bg-surface-raised border p-3 sm:p-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {hint && <p className="text-content-muted mt-0.5 text-sm">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function BarRow({ label, value, max, right, highlight }) {
  const width = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <li>
      <div className="flex items-baseline gap-3 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
        <span className="tabular-nums">{right}</span>
      </div>
      <div className="bg-ink-100 mt-1.5 h-2.5 overflow-hidden rounded-full">
        <div
          className={cn('h-full rounded-full', highlight ? 'bg-gold-400' : 'bg-brand-500')}
          style={{ width: `${width}%` }}
        />
      </div>
    </li>
  );
}

/** Visitors through each buying step, and where most of them stop. */
function BuyingSteps({ funnel }) {
  const steps = [
    { label: 'Visited the site', value: funnel.visitors },
    { label: 'Looked at a product', value: funnel.productViews },
    { label: 'Added to bag', value: funnel.addedToCart },
    { label: 'Opened checkout', value: funnel.checkoutStarted },
    { label: 'Paid', value: funnel.paid },
  ];
  let worst = null;
  steps.slice(1).forEach((step, i) => {
    const before = steps[i].value;
    if (before > 0 && before > step.value) {
      const share = (before - step.value) / before;
      if (!worst || share > worst.share) worst = { from: steps[i], to: step, share };
    }
  });
  return (
    <Panel
      title="Buying steps"
      hint="How many visitors reached each step. A person counts once a day."
    >
      <ul className="space-y-3">
        {steps.map((step, i) => (
          <BarRow
            key={step.label}
            label={step.label}
            value={step.value}
            max={steps[0].value || 1}
            highlight={i === steps.length - 1}
            right={`${number(step.value)}${i > 0 ? ` · ${percent(step.value, steps[0].value)}` : ''}`}
          />
        ))}
      </ul>
      {worst && (
        <p className="bg-ink-50 rounded-field mt-4 p-3 text-sm">
          Most shoppers stop between <strong>{worst.from.label.toLowerCase()}</strong> and{' '}
          <strong>{worst.to.label.toLowerCase()}</strong>: {Math.round(worst.share * 100)}% go no
          further.
        </p>
      )}
    </Panel>
  );
}

function Sources({ sources, devices, visitors }) {
  const max = Math.max(0, ...sources.map((s) => s.visitors));
  return (
    <Panel
      title="Where visitors come from"
      hint="Direct means they typed the address, used a bookmark, or came from an app that hides the link."
    >
      {sources.length === 0 ? (
        <p className="text-content-muted text-sm">No visits counted in this range.</p>
      ) : (
        <ul className="space-y-3">
          {sources.map((s) => (
            <BarRow
              key={s.source}
              label={s.source}
              value={s.visitors}
              max={max}
              right={`${number(s.visitors)} · ${percent(s.visitors, visitors)}`}
            />
          ))}
        </ul>
      )}
      {devices.length > 0 && (
        <p className="text-content-muted mt-4 text-sm">
          {devices
            .map((d) => `${DEVICE[d.device] ?? d.device} ${percent(d.visitors, visitors)}`)
            .join(' · ')}
        </p>
      )}
    </Panel>
  );
}

function Leaderboard({ title, columns, rows, empty }) {
  return (
    <section className="rounded-card border-border bg-surface-raised border">
      <h2 className="border-border border-b p-3 text-base font-semibold sm:p-4">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-content-muted p-4 text-sm">{empty}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-content-muted text-left text-xs">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={cn('px-3 py-2 font-semibold', c.align === 'right' && 'text-right')}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 5).map((row, i) => (
              <tr key={i} className="border-border border-t">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn('px-3 py-2', c.align === 'right' && 'text-right tabular-nums')}
                  >
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** WooCommerce-style Analytics: Overview, Revenue, Orders, Products, Customers, plus Visitors. */
export default function AdminAnalyticsPage() {
  usePageMeta({ title: 'Analytics · Admin' });
  const [state, update] = useReportState();
  const [chartMetric, setChartMetric] = useState({});
  const [allCustomers, setAllCustomers] = useState(false);
  const [search, setSearch] = useState('');
  const compared = compareRange(state, state.compare);
  const compareName = COMPARE.find((c) => c.id === state.compare)?.label ?? 'Before';

  const fetchOverview = useCallback(
    () =>
      getAdminAnalytics({
        report: 'overview',
        from: state.from,
        to: state.to,
        compareFrom: compared.from,
        compareTo: compared.to,
      }),
    [state.from, state.to, compared.from, compared.to],
  );
  const overview = useAsync(fetchOverview);

  const needsList = state.report === 'orders' || state.report === 'customers';
  const fetchList = useCallback(
    () =>
      needsList
        ? getAdminAnalytics({
            report: state.report,
            from: state.from,
            to: state.to,
            all: state.report === 'customers' && allCustomers ? '1' : undefined,
          })
        : Promise.resolve(null),
    [needsList, state.report, state.from, state.to, allCustomers],
  );
  const list = useAsync(fetchList);

  const data = overview.data;
  const now = data?.current;
  const before = data?.previous;

  const tiles = useMemo(() => {
    if (!now) return [];
    const custNow = now.customers ?? { total: 0, new: 0, returning: 0 };
    const custBefore = before?.customers;
    const extra = {
      returningCustomers: {
        label: 'Returning customers',
        value: custNow.returning,
        previous: custBefore?.returning ?? null,
        format: number,
        chartable: false,
      },
      customersInRange: {
        label: 'Customers',
        value: custNow.total,
        previous: custBefore?.total ?? null,
        format: number,
        chartable: false,
      },
      newCustomers: {
        label: 'New customers',
        value: custNow.new,
        previous: custBefore?.new ?? null,
        format: number,
        chartable: false,
      },
      returningShare: {
        label: 'Returning share',
        value: custNow.total ? custNow.returning / custNow.total : 0,
        previous: custBefore
          ? custBefore.total
            ? custBefore.returning / custBefore.total
            : 0
          : null,
        format: (n) => `${Math.round(n * 100)}%`,
        chartable: false,
      },
    };
    return TILES[state.report].map((id) => {
      if (extra[id]) return { id, ...extra[id] };
      const metric = METRICS[id];
      return {
        id,
        label: metric.label,
        value: metric.total(now.daily),
        previous: before ? metric.total(before.daily) : null,
        format: metric.format,
        lowerIsBetter: metric.lowerIsBetter,
      };
    });
  }, [now, before, state.report]);

  const firstChartable = tiles.find((t) => t.chartable !== false)?.id;
  const metricId =
    chartMetric[state.report] ?? (state.report === 'customers' ? 'orders' : firstChartable);
  const metric = METRICS[metricId] ?? METRICS.totalSales;

  const loading = overview.loading && !data;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl">Analytics</h1>
        <p className="text-content-muted mt-1 text-sm">
          Sales, orders, products, customers and visitors. Days are Pacific time.
        </p>
      </div>

      <nav aria-label="Reports" className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {REPORTS.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-current={state.report === r.id ? 'page' : undefined}
            onClick={() => update({ report: r.id })}
            className={cn(
              'rounded-field shrink-0 px-3 py-2 text-sm font-semibold',
              state.report === r.id
                ? 'bg-brand-600 text-content-inverse'
                : 'text-content-muted hover:text-content',
            )}
          >
            {r.label}
          </button>
        ))}
      </nav>

      <DateRangeControl
        value={{ preset: state.preset, from: state.from, to: state.to, compare: state.compare }}
        onChange={(next) => update(next)}
      />

      {data && data.env !== 'production' && (
        <p className="rounded-card bg-gold-50 text-gold-700 p-3 text-sm">
          This is a test copy of the site: visitor numbers count visits to this test copy only.
          Orders and sales are the real ones.
        </p>
      )}

      {overview.error && <AdminError error={overview.error} onRetry={overview.refetch} />}

      {loading && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton radius="card" className="h-40 w-full" />
          <Skeleton radius="card" className="h-64 w-full" />
        </div>
      )}

      {now && (
        <>
          <section aria-label="Performance">
            <h2 className="mb-2 text-base font-semibold">Performance</h2>
            <SummaryTiles
              tiles={tiles}
              selected={metricId}
              onSelect={(id) => setChartMetric((m) => ({ ...m, [state.report]: id }))}
              compareLabel={compareName}
            />
          </section>

          {(now.oldStoreOrders > 0 || before?.oldStoreOrders > 0) && (
            <p className="text-content-muted text-xs">
              Sales before Dec 14, 2026 are from the old WooCommerce store, as it reported them to
              Klaviyo. Its refunds were not recorded there, so they don&apos;t show as returns.
            </p>
          )}

          {data.visitsCountedFrom && data.visitsCountedFrom > state.from && (
            <p className="text-content-muted text-xs">
              Visitor counting started {longDay(data.visitsCountedFrom)}, so days before it show no
              visitors.
            </p>
          )}

          <TrendChart
            title={metric.label}
            current={series(now.daily, metricId, state.interval)}
            previous={before ? series(before.daily, metricId, state.interval) : null}
            format={metric.format}
            interval={state.interval}
            onIntervalChange={(interval) => update({ interval })}
            currentLabel={rangeLabel(state)}
            previousLabel={`${compareName} (${rangeLabel(compared)})`}
          />

          {state.report === 'overview' && (
            <div className="grid gap-4 md:grid-cols-2">
              <Leaderboard
                title="Top products – items sold"
                empty="No sales in this range."
                rows={now.products}
                columns={[
                  { key: 'title', label: 'Product' },
                  {
                    key: 'itemsSold',
                    label: 'Items sold',
                    align: 'right',
                    render: (r) => number(r.itemsSold),
                  },
                  {
                    key: 'netCents',
                    label: 'Net sales',
                    align: 'right',
                    render: (r) => money(r.netCents),
                  },
                ]}
              />
              <Leaderboard
                title="Top coupons – number of orders"
                empty="No coupons used in this range."
                rows={now.coupons}
                columns={[
                  { key: 'code', label: 'Coupon code' },
                  {
                    key: 'orders',
                    label: 'Orders',
                    align: 'right',
                    render: (r) => number(r.orders),
                  },
                  {
                    key: 'discountCents',
                    label: 'Amount discounted',
                    align: 'right',
                    render: (r) => money(r.discountCents),
                  },
                ]}
              />
              <BuyingSteps funnel={now.funnel} />
              <Sources
                sources={now.sources}
                devices={now.devices}
                visitors={METRICS.visitors.total(now.daily)}
              />
            </div>
          )}

          {state.report === 'revenue' && (
            <ReportTable
              title="Revenue by date"
              filename={`revenue-${state.from}-to-${state.to}.csv`}
              rows={[...now.daily].reverse().map((d) => ({ ...d, key: d.day }))}
              columns={[
                { key: 'day', label: 'Date', render: (r) => longDay(r.day), csv: (r) => r.day },
                { key: 'orders', label: 'Orders', align: 'right' },
                {
                  key: 'grossCents',
                  label: 'Gross sales',
                  align: 'right',
                  render: (r) => money(r.grossCents),
                  csv: (r) => (r.grossCents / 100).toFixed(2),
                },
                {
                  key: 'returnsCents',
                  label: 'Returns',
                  align: 'right',
                  render: (r) => money(r.returnsCents),
                  csv: (r) => (r.returnsCents / 100).toFixed(2),
                },
                {
                  key: 'couponsCents',
                  label: 'Coupons',
                  align: 'right',
                  render: (r) => money(r.couponsCents),
                  csv: (r) => (r.couponsCents / 100).toFixed(2),
                },
                {
                  key: 'netCents',
                  label: 'Net sales',
                  align: 'right',
                  render: (r) => money(r.netCents),
                  csv: (r) => (r.netCents / 100).toFixed(2),
                },
                {
                  key: 'taxesCents',
                  label: 'Taxes',
                  align: 'right',
                  render: (r) => money(r.taxesCents),
                  csv: (r) => (r.taxesCents / 100).toFixed(2),
                },
                {
                  key: 'shippingCents',
                  label: 'Shipping',
                  align: 'right',
                  render: (r) => money(r.shippingCents),
                  csv: (r) => (r.shippingCents / 100).toFixed(2),
                },
                {
                  key: 'totalCents',
                  label: 'Total sales',
                  align: 'right',
                  render: (r) => money(r.totalCents),
                  csv: (r) => (r.totalCents / 100).toFixed(2),
                },
              ]}
            />
          )}

          {state.report === 'products' && (
            <ReportTable
              title="Products"
              filename={`products-${state.from}-to-${state.to}.csv`}
              empty="No products sold in this range."
              rows={now.products.map((p) => ({
                ...p,
                key: p.productId,
                views: now.topViewed.find((v) => v.productId === p.productId)?.visitors ?? 0,
              }))}
              columns={[
                { key: 'title', label: 'Product title' },
                { key: 'itemsSold', label: 'Items sold', align: 'right' },
                {
                  key: 'netCents',
                  label: 'Net sales',
                  align: 'right',
                  render: (r) => money(r.netCents),
                  csv: (r) => (r.netCents / 100).toFixed(2),
                },
                { key: 'orders', label: 'Orders', align: 'right' },
                { key: 'views', label: 'Viewed by', align: 'right' },
              ]}
              footer="Viewed by counts visitors who opened the product page (since visitor counting started)."
            />
          )}

          {state.report === 'products' && now.topViewed.length > 0 && (
            <Leaderboard
              title="Most looked at"
              empty=""
              rows={now.topViewed}
              columns={[
                { key: 'title', label: 'Product' },
                {
                  key: 'visitors',
                  label: 'Visitors',
                  align: 'right',
                  render: (r) => number(r.visitors),
                },
              ]}
            />
          )}

          {state.report === 'visitors' && (
            <div className="grid gap-4 md:grid-cols-2">
              <BuyingSteps funnel={now.funnel} />
              <Sources
                sources={now.sources}
                devices={now.devices}
                visitors={METRICS.visitors.total(now.daily)}
              />
            </div>
          )}

          {needsList && list.error && <AdminError error={list.error} onRetry={list.refetch} />}
          {needsList && list.loading && !list.data && (
            <Skeleton radius="card" className="h-64 w-full" />
          )}

          {state.report === 'orders' && list.data?.orders && (
            <ReportTable
              title="Orders"
              footer="Orders marked Old store came from the old WooCommerce store, as it reported them to Klaviyo."
              filename={`orders-${state.from}-to-${state.to}.csv`}
              empty="No orders in this range."
              rows={list.data.orders.map((o) => ({ ...o, key: o.number }))}
              columns={[
                {
                  key: 'paidAt',
                  label: 'Date',
                  render: (r) => shortDay(r.paidAt.slice(0, 10)),
                  csv: (r) => r.paidAt,
                },
                {
                  key: 'number',
                  label: 'Order #',
                  render: (r) =>
                    r.status === 'old' ? (
                      r.number
                    ) : (
                      <Link
                        to={`/admin/orders/${encodeURIComponent(r.number)}`}
                        className="text-brand-600 font-semibold hover:underline"
                      >
                        {r.number}
                      </Link>
                    ),
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (r) => {
                    const status = STATUS[r.status] ?? { label: 'Old store', variant: 'neutral' };
                    return <Badge variant={status.variant}>{status.label}</Badge>;
                  },
                  csv: (r) => STATUS[r.status]?.label ?? 'Old store',
                },
                { key: 'name', label: 'Customer', render: (r) => r.name || r.email },
                {
                  key: 'customerType',
                  label: 'Customer type',
                  render: (r) => (
                    <Badge variant={r.customerType === 'Returning' ? 'gold' : 'neutral'}>
                      {r.customerType}
                    </Badge>
                  ),
                },
                {
                  key: 'products',
                  label: 'Product(s)',
                  render: (r) =>
                    r.products
                      .map((p) => `${p.title}${p.quantity > 1 ? ` ×${p.quantity}` : ''}`)
                      .join(', '),
                  csv: (r) => r.products.map((p) => `${p.title} x${p.quantity}`).join('; '),
                },
                { key: 'itemsSold', label: 'Items sold', align: 'right' },
                { key: 'coupon', label: 'Coupon(s)', render: (r) => r.coupon ?? '' },
                {
                  key: 'netCents',
                  label: 'Net sales',
                  align: 'right',
                  render: (r) => money(r.netCents),
                  csv: (r) => (r.netCents / 100).toFixed(2),
                },
              ]}
            />
          )}

          {state.report === 'customers' && list.data?.customers && (
            <ReportTable
              title={allCustomers ? 'All customers' : 'Customers who bought in this range'}
              filename={`customers-${allCustomers ? 'all' : `${state.from}-to-${state.to}`}.csv`}
              empty="No customers found."
              toolbar={
                <>
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name or email"
                    aria-label="Search customers"
                    className="rounded-field border-border bg-surface w-44 border px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setAllCustomers((a) => !a)}
                    className="rounded-field border-border hover:border-brand-400 border px-3 py-1.5 text-sm font-semibold"
                  >
                    {allCustomers ? 'Only this range' : 'Show all customers'}
                  </button>
                </>
              }
              rows={list.data.customers
                .filter((c) => {
                  const q = search.trim().toLowerCase();
                  return !q || `${c.name ?? ''} ${c.email}`.toLowerCase().includes(q);
                })
                .map((c) => ({ ...c, key: c.email }))}
              columns={[
                { key: 'name', label: 'Name', render: (r) => r.name || '–' },
                { key: 'email', label: 'Email' },
                {
                  key: 'type',
                  label: 'Type',
                  render: (r) => (
                    <Badge variant={r.orders > 1 ? 'gold' : 'neutral'}>
                      {r.orders > 1 ? 'Returning' : 'New'}
                    </Badge>
                  ),
                  csv: (r) => (r.orders > 1 ? 'Returning' : 'New'),
                },
                { key: 'orders', label: 'Orders', align: 'right' },
                {
                  key: 'spentCents',
                  label: 'Total spend',
                  align: 'right',
                  render: (r) => money(r.spentCents),
                  csv: (r) => (r.spentCents / 100).toFixed(2),
                },
                {
                  key: 'aov',
                  label: 'AOV',
                  align: 'right',
                  render: (r) => money(r.orders ? r.spentCents / r.orders : 0),
                  csv: (r) => (r.orders ? r.spentCents / r.orders / 100 : 0).toFixed(2),
                },
                {
                  key: 'firstOrderAt',
                  label: 'First order',
                  render: (r) => longDay(r.firstOrderAt.slice(0, 10)),
                  csv: (r) => r.firstOrderAt.slice(0, 10),
                },
                {
                  key: 'lastOrderAt',
                  label: 'Last order',
                  render: (r) => longDay(r.lastOrderAt.slice(0, 10)),
                  csv: (r) => r.lastOrderAt.slice(0, 10),
                },
                { key: 'oldStoreOrders', label: 'Old store orders', align: 'right' },
              ]}
              footer={`${number(list.data.totalCustomers)} customers in total, ${number(list.data.returningAllTime)} of them returning (2 or more orders). Includes ${number(list.data.oldStoreOrders)} orders from the old WooCommerce store. Totals include shipping and tax.`}
            />
          )}
        </>
      )}
    </div>
  );
}
