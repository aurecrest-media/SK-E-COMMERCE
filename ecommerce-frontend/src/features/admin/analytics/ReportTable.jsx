import { FiDownload } from 'react-icons/fi';
import { cn } from '@/lib/cn';
import { downloadCsv } from './metrics';

/**
 * WooCommerce's report table: a title, a Download button (CSV for a
 * spreadsheet), and rows that scroll sideways on a phone.
 * @param {{title: string, columns: {key: string, label: string, align?: 'right',
 *   render?: Function, csv?: Function}[], rows: object[], filename: string,
 *   empty?: string, toolbar?: any, footer?: any}} props
 */
export function ReportTable({
  title,
  columns,
  rows,
  filename,
  empty = 'Nothing in this range.',
  toolbar,
  footer,
}) {
  return (
    <section className="rounded-card border-border bg-surface-raised border">
      <div className="border-border flex flex-wrap items-center gap-3 border-b p-3 sm:p-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {toolbar}
          <button
            type="button"
            disabled={!rows.length}
            onClick={() => downloadCsv(filename, columns, rows)}
            className="rounded-field border-border hover:border-brand-400 inline-flex items-center gap-1.5 border px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
          >
            <FiDownload aria-hidden /> Download
          </button>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="text-content-muted p-4 text-sm">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-ink-50 text-content-muted text-left text-xs">
                {columns.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn(
                      'px-3 py-2 font-semibold whitespace-nowrap',
                      c.align === 'right' && 'text-right',
                    )}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.key ?? i} className="border-border border-t">
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        'px-3 py-2 align-top',
                        c.align === 'right' ? 'text-right whitespace-nowrap tabular-nums' : '',
                      )}
                    >
                      {c.render ? c.render(row) : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer && (
        <div className="border-border text-content-muted border-t p-3 text-xs sm:p-4">{footer}</div>
      )}
    </section>
  );
}
