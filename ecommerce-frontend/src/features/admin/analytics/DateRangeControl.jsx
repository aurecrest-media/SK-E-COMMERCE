import { useState } from 'react';
import { FiCalendar, FiChevronDown } from 'react-icons/fi';
import { cn } from '@/lib/cn';
import { COMPARE, PRESETS, compareRange, presetRange, rangeLabel, todayPacific } from './dates';

/**
 * WooCommerce's "Date range" box: shows the range and what it is compared
 * with; tap to pick a preset or your own dates and the comparison.
 * @param {{value: {preset: string, from: string, to: string, compare: string}, onChange: Function}} props
 */
export function DateRangeControl({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const presetLabel = PRESETS.find((p) => p.id === value.preset)?.label ?? 'Custom';
  const compareLabel = COMPARE.find((c) => c.id === value.compare)?.label;
  const compared = compareRange(value, value.compare);
  const today = todayPacific();
  const draftValid = draft.from && draft.to && draft.from <= draft.to && draft.to <= today;

  const pickPreset = (preset) => {
    setDraft((d) =>
      preset === 'custom' ? { ...d, preset } : { ...d, preset, ...presetRange(preset) },
    );
  };

  return (
    <div className="rounded-card border-border bg-surface-raised border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setDraft(value);
          setOpen((o) => !o);
        }}
        className="flex w-full items-start gap-3 p-3 text-left sm:p-4"
      >
        <FiCalendar aria-hidden className="text-content-muted mt-0.5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="text-content-muted block text-xs font-semibold tracking-[0.1em] uppercase">
            Date range
          </span>
          <span className="block text-sm font-semibold sm:text-base">
            {presetLabel} ({rangeLabel(value)})
          </span>
          <span className="text-content-muted block text-sm">
            vs. {compareLabel} ({rangeLabel(compared)})
          </span>
        </span>
        <FiChevronDown
          aria-hidden
          className={cn(
            'text-content-muted mt-1 shrink-0 transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <div className="border-border space-y-4 border-t p-3 sm:p-4">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Show</legend>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={draft.preset === preset.id}
                  onClick={() => pickPreset(preset.id)}
                  className={cn(
                    'rounded-field border px-3 py-1.5 text-sm',
                    draft.preset === preset.id
                      ? 'border-brand-600 bg-brand-600 text-content-inverse font-semibold'
                      : 'border-border hover:border-brand-400',
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </fieldset>

          {draft.preset === 'custom' && (
            <div className="flex flex-wrap gap-3">
              <label className="text-sm">
                <span className="mb-1 block font-semibold">From</span>
                <input
                  type="date"
                  value={draft.from}
                  max={today}
                  onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
                  className="rounded-field border-border bg-surface border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-semibold">To</span>
                <input
                  type="date"
                  value={draft.to}
                  max={today}
                  onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
                  className="rounded-field border-border bg-surface border px-3 py-2"
                />
              </label>
            </div>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Compare to</legend>
            <div className="flex flex-wrap gap-4">
              {COMPARE.map((option) => (
                <label key={option.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="compare"
                    checked={draft.compare === option.id}
                    onChange={() => setDraft((d) => ({ ...d, compare: option.id }))}
                    className="accent-brand-600 size-4"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!draftValid}
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
              className="rounded-field bg-brand-600 text-content-inverse px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              Update
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-field text-content-muted px-4 py-2 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
