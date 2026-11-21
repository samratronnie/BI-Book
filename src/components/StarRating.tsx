import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  count?: number;
  size?: 'sm' | 'md';
  showNumeric?: boolean;
}

export function StarRating({
  rating,
  count,
  size = 'sm',
  showNumeric = true,
}: StarRatingProps) {
  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const rounded = Math.round(rating);

  return (
    <div
      className="inline-flex items-center gap-1.5"
      aria-label={`Rated ${rating.toFixed(1)} out of 5 stars${count !== undefined ? ` from ${count} reviews` : ''}`}
    >
      <div className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconClass} ${
              star <= rounded
                ? 'fill-amber-500 text-amber-500'
                : 'fill-slate-200 text-slate-300'
            }`}
          />
        ))}
      </div>
      {showNumeric && (
        <span className="text-xs font-medium text-slate-600 tabular-nums">
          {rating.toFixed(1)}
          {count !== undefined && (
            <span className="font-normal text-slate-500"> ({count})</span>
          )}
        </span>
      )}
    </div>
  );
}
