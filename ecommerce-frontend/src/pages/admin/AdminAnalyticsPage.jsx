import { useCallback, useMemo, useState } from 'react';
import { FiBarChart2 } from 'react-icons/fi';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/formatCurrency';
import { AdminError, getAdminAnalytics } from '@/features/admin';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

const SHORT_DAY = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const dayLabel = (iso) => SHORT_DAY.format(new Date(`${iso}T00:00:00Z`));
const weekdayLabel = (iso) => WEEKDAY.format(new Date(`${iso}T00:00:00Z`));

const number = (n) => Number(n ?? 0).toLocaleString('en-US');
const percent = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–');

const DEVICE_LABEL = { phone: 'Phone', computer: 'Computer', tablet: 'Tablet', unknown: 'Unknown' };

/** Groups the daily rows into weeks (Monday to Sunday) for the sales table. */
function byWeek(daily) {
  const weeks = new Map();
  for (const row of daily) {
    const date = new Date(`${row.day}T00:00:00Z`);
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const key = monday.toISOString().slice(0, 10);
    const week = weeks.get(key) ?? { start: key, visitors: 0, orders: 0, revenueCents: 0 };
    week.visitors += row.visitors;
    week.orders += row.orders;
    week.revenueCents += row.revenueCents;
    weeks.set(key, week);
  }
  return [...weeks.values()].reverse();
}

function Card({ title, hint, children, className }) {
  return (
    <section
      className={cn('rounded-card border-border bg-surface-raised border p-4 sm:p-5', className)}
    >
      <h2 className="text-base font-semibold sm:text-lg">{title}</h2>
      {hint && <p className="text-content-muted mt-0.5 text-sm">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function BigNumber({ label, value, sub }) {
  return (
    <div className="rounded-card border-border bg-surface-raised border p-4">
      <p className="text-content-muted text-xs font-semibold tracking-[0.12em] uppercase">
        {label}
      </p>
      <p className="font-display mt-1 text-3xl tabular-nums sm:text-4xl">{value}</p>
      {sub && <p className="text-content-muted mt-1 text-xs">{sub}</p>}
    </div>
  );
}

/** One labelled horizontal bar: name, count and share on top, bar under it. */
function BarRow({ label, value, max, right, tone = 'brand' }) {
  const width = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <li>
      <div className="flex items-baseline gap-3 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
        <span className="tabular-nums">{right ?? number(value)}</span>
      </div>
      <div className="bg-ink-100 mt-1.5 h-2.5 overflow-hidden rounded-full">
        <div
          className={cn(
            'h-full rounded-full',
            tone === 'gold' ? 'bg-gold-400' : 'bg-brand-500',
          )}
          style={{ width: `${width}%` }}
        />
      </div>
    </li>
  );
}

/** Visitors per day as simple columns; tap or hover a column for its numbers. */
function DailyChart({ daily }) {
  const [picked, setPicked] = useState(null);
  const max = Math.max(1, ...daily.map((d) => d.visitors));
  const shown = picked ?? daily[daily.length - 1];
  const labelEvery = daily.length <= 7 ? 1 : daily.length <= 30 ? 7 : 15;

  return (
    <div>
      {shown && (
        <p className="text-sm" aria-live="polite">
          <span className="font-semibold">
            {weekdayLabel(shown.day)}, {dayLabel(shown.day)}:
          </span>{' '}
          {number(shown.visitors)} visitors · {number(shown.orders)} orders ·{' '}
          {formatCurrency(shown.revenueCents)}
        </p>
      )}
      <div
        className="mt-3 flex h-40 items-end gap-[2px]"
        role="img"
        aria-label="Visitors per day"
        onMouseLeave={() => setPicked(null)}
      >
        {daily.map((d) => (
          <button
            key={d.day}
            type="button"
            title={`${dayLabel(d.day)}: ${d.visitors} visitors, ${d.orders} orders`}
            onClick={() => setPicked(d)}
            onMouseEnter={() => setPicked(d)}
            onFocus={() => setPicked(d)}
            className="group flex h-full min-w-0 flex-1 items-end"
          >
            <span
              className={cn(
                'block w-full rounded-t-[4px]',
                shown?.day === d.day ? 'bg-gold-400' : 'bg-brand-500 group-hover:bg-brand-400',
              )}
              style={{ height: `${d.visitors ? Math.max(3, (d.visitors / max) * 100) : 0}%` }}
            />
          </button>
        ))}
      </div>
      <div className="border-border text-content-muted flex border-t pt-1 text-[0.6875rem]">
        {daily.map((d, i) => (
          <span key={d.day} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {i % labelEvery === 0 ? (daily.length <= 7 ? weekdayLabel(d.day) : dayLabel(d.day)) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Visitors, where they come from, sales, buying steps and top products. */
export default function AdminAnalyticsPage() {
  usePageMeta({ title: 'Analytics · Admin' });
  const [days, setDays] = useState(7);
  const fetchStats = useCallback(() => getAdminAnalytics(days), [days]);
  const { data, loading, error, refetch } = useAsync(fetchStats);

  const totals = useMemo(() => {
    const daily = data?.daily ?? [];
    return daily.reduce(
      (sum, d) => ({
        visitors: sum.visitors + d.visitors,
        orders: sum.orders + d.orders,
        revenueCents: sum.revenueCents + d.revenueCents,
      }),
      { visitors: 0, orders: 0, revenueCents: 0 },
    );
  }, [data]);

  const funnel = data?.funnel;
  const steps = funnel
    ? [
        { label: 'Visited the site', value: funnel.visitors },
        { label: 'Looked at a product', value: funnel.productViews },
        { label: 'Added to bag', value: funnel.addedToCart },
        { label: 'Opened checkout', value: funnel.checkoutStarted },
        { label: 'Paid', value: funnel.paid },
      ]
    : [];
  // The step that loses the most shoppers, so the tab says where to look.
  const biggestDrop = steps.slice(1).reduce((worst, step, i) => {
    const before = steps[i].value;
    const lost = before - step.value;
    if (before <= 0 || lost <= 0) return worst;
    return !worst || lost / before > worst.share ? { from: steps[i], to: step, share: lost / before } : worst;
  }, null);

  const sources = data?.sources ?? [];
  const sourceMax = Math.max(0, ...sources.map((s) => s.visitors));
  const viewed = data?.topViewed ?? [];
  const bought = data?.topBought ?? [];
  const devices = data?.devices ?? [];
  const weeks = byWeek(data?.daily ?? []);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">Analytics</h1>
          <p className="text-content-muted mt-1 text-sm">
            Visitors, sales and where shoppers stop. Pacific time, today included.
          </p>
        </div>
        <div
          className="rounded-field border-border bg-surface-raised flex border p-1"
          role="group"
          aria-label="Date range"
        >
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              aria-pressed={days === range.days}
              onClick={() => setDays(range.days)}
              className={cn(
                'rounded-field px-3 py-1.5 text-sm font-semibold',
                days === range.days ? 'bg-ink-100 text-content' : 'text-content-muted',
              )}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {data && data.env !== 'production' && (
        <p className="rounded-card bg-gold-50 text-gold-700 mt-4 p-3 text-sm">
          This is a test copy of the site, so it only counts visits to this test copy. Orders
          and sales are the real ones.
        </p>
      )}

      <div className="mt-5 space-y-4">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} radius="card" className="h-24 w-full" />
              ))}
            </div>
            <Skeleton radius="card" className="h-56 w-full" />
            <Skeleton radius="card" className="h-56 w-full" />
          </div>
        )}

        {error && <AdminError error={error} onRetry={refetch} />}

        {!loading && !error && data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <BigNumber label="Visitors" value={number(totals.visitors)} sub="one per person per day" />
              <BigNumber label="Orders" value={number(totals.orders)} sub="paid or shipped" />
              <BigNumber
                label="Sales"
                value={formatCurrency(totals.revenueCents, { compact: true })}
                sub="incl. shipping and tax"
              />
              <BigNumber
                label="Buy rate"
                value={percent(totals.orders, totals.visitors)}
                sub="orders ÷ visitors"
              />
            </div>

            {data.firstDay && data.firstDay > data.from && (
              <p className="text-content-muted text-xs">
                Visitor counting started {dayLabel(data.firstDay)}, so earlier days show no
                visitors. Orders and sales go back further.
              </p>
            )}

            <Card title="Visitors by day" hint="Tap a day to see its numbers.">
              {totals.visitors === 0 && totals.orders === 0 ? (
                <EmptyState icon={FiBarChart2} title="No visits counted yet in these days." />
              ) : (
                <DailyChart daily={data.daily} />
              )}
            </Card>

            <Card
              title="Buying steps"
              hint="How many visitors reached each step. Each step counts a person once a day."
            >
              <ul className="space-y-3">
                {steps.map((step, i) => (
                  <BarRow
                    key={step.label}
                    label={step.label}
                    value={step.value}
                    max={steps[0].value || 1}
                    tone={i === steps.length - 1 ? 'gold' : 'brand'}
                    right={`${number(step.value)}${i > 0 ? ` · ${percent(step.value, steps[0].value)}` : ''}`}
                  />
                ))}
              </ul>
              {biggestDrop && (
                <p className="bg-ink-50 mt-4 rounded-field p-3 text-sm">
                  Most shoppers stop between <strong>{biggestDrop.from.label.toLowerCase()}</strong>{' '}
                  and <strong>{biggestDrop.to.label.toLowerCase()}</strong>: {Math.round(biggestDrop.share * 100)}% go
                  no further.
                </p>
              )}
              <p className="text-content-muted mt-3 text-xs">
                Paid counts real orders, so a buyer counted on a phone and paying on a computer
                still shows up here.
              </p>
            </Card>

            <Card title="Where visitors come from" hint="Direct means they typed the address, used a bookmark, or came from an app that hides the link.">
              {sources.length === 0 ? (
                <p className="text-content-muted text-sm">No visits counted yet.</p>
              ) : (
                <ul className="space-y-3">
                  {sources.map((s) => (
                    <BarRow
                      key={s.source}
                      label={s.source}
                      value={s.visitors}
                      max={sourceMax}
                      right={`${number(s.visitors)} · ${percent(s.visitors, totals.visitors)}`}
                    />
                  ))}
                </ul>
              )}
              {devices.length > 0 && (
                <p className="text-content-muted mt-4 text-sm">
                  {devices
                    .map((d) => `${DEVICE_LABEL[d.device] ?? d.device} ${percent(d.visitors, totals.visitors)}`)
                    .join(' · ')}
                </p>
              )}
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Most looked at" hint="Visitors who opened each product.">
                {viewed.length === 0 ? (
                  <p className="text-content-muted text-sm">No product views yet.</p>
                ) : (
                  <ol className="space-y-2 text-sm">
                    {viewed.map((p, i) => (
                      <li key={p.productId} className="flex gap-3">
                        <span className="text-content-muted w-5 tabular-nums">{i + 1}.</span>
                        <span className="min-w-0 flex-1">{p.title}</span>
                        <span className="tabular-nums">{number(p.visitors)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
              <Card title="Most bought" hint="Units in paid orders (free gifts left out).">
                {bought.length === 0 ? (
                  <p className="text-content-muted text-sm">No paid orders in these days.</p>
                ) : (
                  <ol className="space-y-2 text-sm">
                    {bought.map((p, i) => (
                      <li key={p.productId} className="flex gap-3">
                        <span className="text-content-muted w-5 tabular-nums">{i + 1}.</span>
                        <span className="min-w-0 flex-1">{p.title}</span>
                        <span className="tabular-nums">
                          {number(p.quantity)} · {formatCurrency(p.revenueCents)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            </div>

            <Card title="Sales by week" hint="Weeks start on Monday.">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-content-muted text-left text-xs uppercase">
                      <th className="py-2 pr-3 font-semibold">Week of</th>
                      <th className="py-2 pr-3 text-right font-semibold">Visitors</th>
                      <th className="py-2 pr-3 text-right font-semibold">Orders</th>
                      <th className="py-2 text-right font-semibold">Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeks.map((w) => (
                      <tr key={w.start} className="border-border border-t">
                        <td className="py-2 pr-3">{dayLabel(w.start)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{number(w.visitors)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{number(w.orders)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {formatCurrency(w.revenueCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
