import React, { useState } from 'react';
import { Star } from 'lucide-react';

export const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const SIZE_CLASSES = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
};

export default function StarRating({
  value = 0,
  onChange,
  readOnly = false,
  size = 'md',
  showLabel = false,
}) {
  const [hoverValue, setHoverValue] = useState(0);
  const numericValue = Number(value) || 0;
  const activeValue = !readOnly && hoverValue > 0 ? hoverValue : numericValue;
  const iconSize = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (readOnly) {
    const rounded = Math.round(numericValue);
    return (
      <div
        className="inline-flex items-center gap-1"
        aria-label={`Rated ${numericValue.toFixed(1)} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= rounded;
          return (
            <Star
              key={star}
              className={`${iconSize} ${
                filled
                  ? 'fill-amber-500 text-amber-500'
                  : 'fill-sand-dark/40 text-ink/25'
              }`}
            />
          );
        })}
        {showLabel && numericValue > 0 && (
          <span className="ml-1.5 text-xs font-semibold text-ink/80">
            {numericValue.toFixed(1)} / 5
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="inline-flex items-center gap-1.5"
        role="radiogroup"
        aria-label="Star rating from 1 to 5"
        onMouseLeave={() => setHoverValue(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= activeValue;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={numericValue === star}
              aria-label={`Rate ${star} out of 5 stars (${RATING_LABELS[star]})`}
              onMouseEnter={() => setHoverValue(star)}
              onFocus={() => setHoverValue(star)}
              onBlur={() => setHoverValue(0)}
              onClick={() => onChange?.(star)}
              className="p-1 rounded-lg transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-wine"
            >
              <Star
                className={`${iconSize} transition-colors ${
                  active
                    ? 'fill-amber-500 text-amber-500 drop-shadow-sm'
                    : 'fill-sand-dark/30 text-ink/30 hover:text-amber-400'
                }`}
              />
            </button>
          );
        })}
      </div>

      {showLabel && (
        <span className="text-xs font-heading uppercase tracking-wider text-wine min-w-[110px]">
          {activeValue > 0
            ? `${activeValue} / 5 • ${RATING_LABELS[activeValue]}`
            : 'Select stars'}
        </span>
      )}
    </div>
  );
}
