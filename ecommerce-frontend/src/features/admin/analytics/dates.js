/**
 * Date ranges for the Analytics tab, as in WooCommerce Analytics: a preset
 * (Month to date, Last week...) or custom dates, compared with the previous
 * period or the same dates a year before. Every date is a Pacific-time day
 * written YYYY-MM-DD, the same days the reports count in.
 */

const TZ = 'America/Los_Angeles';
const ISO = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's Pacific date as YYYY-MM-DD. */
export const todayPacific = () => ISO.format(new Date());

const toDate = (iso) => new Date(`${iso}T00:00:00Z`);
const toIso = (date) => date.toISOString().slice(0, 10);

export function addDays(iso, days) {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

export const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86400000);

function addYears(iso, years) {
  const date = toDate(iso);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return toIso(date);
}

/** Monday of the week holding this day. */
function weekStart(iso) {
  const date = toDate(iso);
  return addDays(iso, -((date.getUTCDay() + 6) % 7));
}

const monthStart = (iso) => `${iso.slice(0, 7)}-01`;

export const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'Week to date' },
  { id: 'last_week', label: 'Last week' },
  { id: 'month', label: 'Month to date' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_7', label: 'Last 7 days' },
  { id: 'last_30', label: 'Last 30 days' },
  { id: 'last_90', label: 'Last 90 days' },
  { id: 'year', label: 'Year to date' },
  { id: 'custom', label: 'Custom' },
];

export const COMPARE = [
  { id: 'period', label: 'Previous period' },
  { id: 'year', label: 'Previous year' },
];

/** The days a preset covers, ending today at the latest. */
export function presetRange(id, today = todayPacific()) {
  switch (id) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday': {
      const day = addDays(today, -1);
      return { from: day, to: day };
    }
    case 'week':
      return { from: weekStart(today), to: today };
    case 'last_week': {
      const from = addDays(weekStart(today), -7);
      return { from, to: addDays(from, 6) };
    }
    case 'last_month': {
      const to = addDays(monthStart(today), -1);
      return { from: monthStart(to), to };
    }
    case 'last_7':
      return { from: addDays(today, -6), to: today };
    case 'last_30':
      return { from: addDays(today, -29), to: today };
    case 'last_90':
      return { from: addDays(today, -89), to: today };
    case 'year':
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case 'month':
    default:
      return { from: monthStart(today), to: today };
  }
}

function addMonths(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay));
  return toIso(first);
}

/**
 * The range to compare against, as WooCommerce does it: "Previous year" is
 * the same dates a year back; "Previous period" is the month before for the
 * month presets (Dec 1 – 20 against Nov 1 – 20), the year before for Year to
 * date, and otherwise the same number of days just before.
 */
export function compareRange({ from, to, preset }, compare) {
  if (compare === 'year' || preset === 'year') {
    return { from: addYears(from, -1), to: addYears(to, -1) };
  }
  if (preset === 'month') return { from: addMonths(from, -1), to: addMonths(to, -1) };
  if (preset === 'last_month') {
    const start = addMonths(from, -1);
    return { from: start, to: addDays(from, -1) };
  }
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}

const SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const LONG = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const shortDay = (iso) => SHORT.format(toDate(iso));
export const longDay = (iso) => LONG.format(toDate(iso));
export const weekday = (iso) => WEEKDAY.format(toDate(iso));
export const monthLabel = (iso) => MONTH.format(toDate(iso));

/** "Dec 1 – 20, 2026" in the WooCommerce style. */
export function rangeLabel({ from, to }) {
  if (from === to) return longDay(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const sameMonth = sameYear && from.slice(0, 7) === to.slice(0, 7);
  if (sameMonth) return `${SHORT.format(toDate(from))} – ${Number(to.slice(8))}, ${to.slice(0, 4)}`;
  if (sameYear) return `${shortDay(from)} – ${longDay(to)}`;
  return `${longDay(from)} – ${longDay(to)}`;
}

/** Which bucket a day belongs to when the chart shows weeks or months. */
export function bucketKey(iso, interval) {
  if (interval === 'week') return weekStart(iso);
  if (interval === 'month') return monthStart(iso);
  return iso;
}
