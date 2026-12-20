import { useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { longDay, monthLabel, shortDay, weekday } from './dates';

const W = 640;
const H = 220;
const PAD = { top: 12, right: 12, bottom: 26, left: 56 };

const INTERVALS = [
  { id: 'day', label: 'By day' },
  { id: 'week', label: 'By week' },
  { id: 'month', label: 'By month' },
];

/** A "nice" top for the y axis: 1, 2 or 5 times a power of ten. */
function niceMax(value) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value);
  return step * power;
}

const pointLabel = (key, interval) =>
  interval === 'month'
    ? monthLabel(key)
    : interval === 'week'
      ? `Week of ${shortDay(key)}`
      : `${weekday(key)}, ${longDay(key)}`;

/**
 * WooCommerce's chart: the picked number over the range as a line, with the
 * comparison range as a dashed line, and day / week / month grouping.
 * Tap or hover anywhere on it to read a point.
 */
export function TrendChart({
  title,
  current,
  previous,
  format,
  interval,
  onIntervalChange,
  currentLabel,
  previousLabel,
}) {
  const svgRef = useRef(null);
  const [active, setActive] = useState(null);
  const count = Math.max(current.length, 1);

  const { max, x, y } = useMemo(() => {
    const top = niceMax(
      Math.max(0, ...current.map((p) => p.value), ...(previous ?? []).map((p) => p.value)),
    );
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    return {
      max: top,
      x: (i) => PAD.left + (count === 1 ? innerW / 2 : (i / (count - 1)) * innerW),
      y: (v) => PAD.top + innerH - (v / top) * innerH,
    };
  }, [current, previous, count]);

  const path = (points) =>
    points
      .slice(0, count)
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
      .join(' ');

  const pick = (event) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    const innerW = W - PAD.left - PAD.right;
    const index = count === 1 ? 0 : Math.round(((px - PAD.left) / innerW) * (count - 1));
    setActive(Math.min(count - 1, Math.max(0, index)));
  };

  const labelEvery = Math.max(1, Math.ceil(count / 6));
  const shown = active ?? count - 1;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);

  return (
    <section className="rounded-card border-border bg-surface-raised border p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="ml-auto flex gap-1" role="group" aria-label="Group by">
          {INTERVALS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={interval === option.id}
              onClick={() => onIntervalChange(option.id)}
              className={cn(
                'rounded-field px-2.5 py-1 text-xs font-semibold',
                interval === option.id ? 'bg-ink-100 text-content' : 'text-content-muted',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="text-content-muted mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="bg-brand-500 inline-block h-0.5 w-5 rounded-full" />
          {currentLabel}
        </span>
        {previous && (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="border-ink-400 inline-block w-5 border-t-2 border-dashed"
            />
            {previousLabel}
          </span>
        )}
      </div>

      {current[shown] && (
        <p className="mt-2 text-sm" aria-live="polite">
          <span className="font-semibold">{pointLabel(current[shown].key, interval)}:</span>{' '}
          {format(current[shown].value)}
          {previous?.[shown] && (
            <span className="text-content-muted"> · before: {format(previous[shown].value)}</span>
          )}
        </p>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 block h-auto w-full touch-pan-y select-none"
        role="img"
        aria-label={`${title}, ${currentLabel}`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--color-border)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize="11"
              fill="var(--color-content-muted)"
            >
              {format(t)}
            </text>
          </g>
        ))}
        {current.map((p, i) =>
          i % labelEvery === 0 || i === count - 1 ? (
            <text
              key={p.key}
              x={x(i)}
              y={H - 8}
              textAnchor={i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle'}
              fontSize="11"
              fill="var(--color-content-muted)"
            >
              {interval === 'month' ? monthLabel(p.key) : shortDay(p.key)}
            </text>
          ) : null,
        )}
        {previous && previous.length > 0 && (
          <path
            d={path(previous)}
            fill="none"
            stroke="var(--color-ink-400)"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
        )}
        <path
          d={path(current)}
          fill="none"
          stroke="var(--color-brand-500)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {active != null && (
          <line
            x1={x(shown)}
            x2={x(shown)}
            y1={PAD.top}
            y2={H - PAD.bottom}
            stroke="var(--color-border-strong)"
            strokeWidth="1"
          />
        )}
        {current[shown] && (
          <circle
            cx={x(shown)}
            cy={y(current[shown].value)}
            r="5"
            fill="var(--color-brand-500)"
            stroke="var(--color-surface-raised)"
            strokeWidth="2"
          />
        )}
      </svg>
    </section>
  );
}
