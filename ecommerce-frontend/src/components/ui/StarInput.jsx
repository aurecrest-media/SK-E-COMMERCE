import { useState } from 'react';
import { FiStar } from 'react-icons/fi';
import { cn } from '@/lib/cn';

const STARS = [1, 2, 3, 4, 5];

/**
 * Pick 1 to 5 stars. Five real radio buttons under the icons, so it works
 * with a thumb, a keyboard and a screen reader alike. Starts empty: a preset
 * rating would nudge people.
 *
 * @param {object} props
 * @param {string} props.id goes on the first radio, for focus on an error
 * @param {string} props.legend
 * @param {(stars: number) => string} props.optionLabel e.g. "4 out of 5 stars"
 * @param {number} props.value 0 when nothing is picked
 * @param {(stars: number) => void} props.onChange
 * @param {string|null} [props.error]
 */
export function StarInput({ id, legend, optionLabel, value, onChange, error }) {
  const [hovered, setHovered] = useState(0);
  const lit = hovered || value;

  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-1 -ml-2 inline-flex" onMouseLeave={() => setHovered(0)}>
        {STARS.map((stars) => (
          <label
            key={stars}
            onMouseEnter={() => setHovered(stars)}
            className="rounded-field has-focus-visible:outline-brand-600 grid size-12 cursor-pointer place-items-center has-focus-visible:outline-2"
          >
            <input
              id={stars === 1 ? id : undefined}
              type="radio"
              name={id}
              value={stars}
              checked={value === stars}
              onChange={() => {
                setHovered(0);
                onChange(stars);
              }}
              className="sr-only"
            />
            <span className="sr-only">{optionLabel(stars)}</span>
            <FiStar
              aria-hidden="true"
              className={cn(
                'size-7 transition-colors',
                stars <= lit ? 'fill-gold-500 text-gold-500' : 'text-ink-300',
              )}
            />
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-danger-600 text-xs font-medium">
          {error}
        </p>
      )}
    </fieldset>
  );
}
