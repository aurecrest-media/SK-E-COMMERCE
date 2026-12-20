import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { cn } from '@/lib/cn';
import { change } from './metrics';

/**
 * WooCommerce's row of summary numbers: each tile shows the number for the
 * range, how it changed against the comparison, and the earlier number.
 * Tapping a tile shows that number in the chart below.
 * @param {{tiles: {id: string, label: string, value: number, previous: number|null,
 *   format: Function, lowerIsBetter?: boolean, chartable?: boolean}[],
 *   selected?: string, onSelect?: Function, compareLabel: string}} props
 */
export function SummaryTiles({ tiles, selected, onSelect, compareLabel }) {
  return (
    <ul className="rounded-card border-border bg-border grid grid-cols-2 gap-px overflow-hidden border sm:grid-cols-3 lg:grid-cols-4">
      {tiles.map((tile) => {
        const delta = tile.previous == null ? null : change(tile.value, tile.previous);
        const good = delta != null && (tile.lowerIsBetter ? delta < 0 : delta > 0);
        const bad = delta != null && (tile.lowerIsBetter ? delta > 0 : delta < 0);
        const isSelected = selected === tile.id;
        const content = (
          <>
            <span className="text-content-muted block text-xs font-semibold sm:text-sm">
              {tile.label}
            </span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-xl font-semibold tabular-nums sm:text-2xl">
                {tile.format(tile.value)}
              </span>
              {delta != null && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                    good && 'bg-success-50 text-success-600',
                    bad && 'bg-danger-50 text-danger-600',
                    !good && !bad && 'bg-ink-100 text-content-muted',
                  )}
                >
                  {delta > 0 && <FiArrowUpRight aria-hidden />}
                  {delta < 0 && <FiArrowDownRight aria-hidden />}
                  {Math.round(Math.abs(delta) * 100)}%
                </span>
              )}
            </span>
            {tile.previous != null && (
              <span className="text-content-muted mt-1 block text-xs">
                {compareLabel}: {tile.format(tile.previous)}
              </span>
            )}
          </>
        );
        return (
          <li key={tile.id} className="bg-surface-raised">
            {tile.chartable === false || !onSelect ? (
              <div className="h-full p-3 sm:p-4">{content}</div>
            ) : (
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(tile.id)}
                className={cn(
                  'h-full w-full border-t-4 p-3 text-left sm:p-4',
                  isSelected
                    ? 'border-brand-600 bg-brand-50/40'
                    : 'hover:bg-ink-50 border-transparent',
                )}
              >
                {content}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
