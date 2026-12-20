import { formatCurrency } from '@/lib/formatCurrency';
import { bucketKey } from './dates';

/**
 * The numbers the Analytics tab shows, worked out from the daily rows the
 * server sends, with WooCommerce's names and meanings:
 *   Gross sales: items before discounts. Coupons: discounts.
 *   Returns: refunds (items part). Net sales: gross - coupons - returns.
 *   Total sales: net sales + shipping + taxes. Average order value: net sales / orders.
 */

const sum = (rows, key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);

const money = (cents) => formatCurrency(cents);
const count = (n) => Number(n ?? 0).toLocaleString('en-US');
const decimal = (n) => (Number.isFinite(n) ? n.toFixed(2) : '0.00');

/**
 * Every metric: how to total it over some days, how to show it, and whether
 * a rise is good (for the green or red change badge).
 */
export const METRICS = {
  totalSales: { label: 'Total sales', format: money, total: (r) => sum(r, 'totalCents') },
  netSales: { label: 'Net sales', format: money, total: (r) => sum(r, 'netCents') },
  grossSales: { label: 'Gross sales', format: money, total: (r) => sum(r, 'grossCents') },
  orders: { label: 'Orders', format: count, total: (r) => sum(r, 'orders') },
  aov: {
    label: 'Average order value',
    format: money,
    total: (r) => {
      const orders = sum(r, 'orders');
      return orders ? sum(r, 'netCents') / orders : 0;
    },
  },
  itemsSold: { label: 'Items sold', format: count, total: (r) => sum(r, 'itemsSold') },
  itemsPerOrder: {
    label: 'Average items per order',
    format: decimal,
    total: (r) => {
      const orders = sum(r, 'orders');
      return orders ? sum(r, 'itemsSold') / orders : 0;
    },
  },
  returns: {
    label: 'Returns',
    format: money,
    total: (r) => sum(r, 'returnsCents'),
    lowerIsBetter: true,
  },
  coupons: { label: 'Coupons', format: money, total: (r) => sum(r, 'couponsCents') },
  discountedOrders: {
    label: 'Discounted orders',
    format: count,
    total: (r) => sum(r, 'discountedOrders'),
  },
  taxes: { label: 'Taxes', format: money, total: (r) => sum(r, 'taxesCents') },
  shipping: { label: 'Shipping', format: money, total: (r) => sum(r, 'shippingCents') },
  visitors: { label: 'Visitors', format: count, total: (r) => sum(r, 'visitors') },
  pageviews: { label: 'Page views', format: count, total: (r) => sum(r, 'pageviews') },
  conversion: {
    label: 'Buy rate',
    format: (n) => `${(n * 100).toFixed(1)}%`,
    total: (r) => {
      const visitors = sum(r, 'visitors');
      return visitors ? sum(r, 'orders') / visitors : 0;
    },
  },
};

/** Change from before to now, as a fraction, or null when there is nothing to compare. */
export function change(now, before) {
  if (!Number.isFinite(now) || !Number.isFinite(before)) return null;
  if (before === 0) return now === 0 ? 0 : null;
  return (now - before) / Math.abs(before);
}

/**
 * Groups daily rows into chart points (day, week or month) and totals the
 * metric for each.
 * @returns {{key: string, value: number}[]}
 */
export function series(daily, metricId, interval) {
  const metric = METRICS[metricId];
  const groups = new Map();
  for (const row of daily ?? []) {
    const key = bucketKey(row.day, interval);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.entries()].map(([key, rows]) => ({ key, value: metric.total(rows) }));
}

/** A CSV file from table rows, for the Download button. */
export function downloadCsv(filename, columns, rows) {
  const escape = (value) => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    columns.map((c) => escape(c.label)).join(','),
    ...rows.map((row) => columns.map((c) => escape(c.csv ? c.csv(row) : row[c.key])).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
