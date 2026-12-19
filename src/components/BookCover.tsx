import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeBookPhotoSrc } from '../utils/bookMedia';

interface BookCoverProps {
  src: string;
  title: string;
  author: string;
  category?: string;
  className?: string;
  priority?: boolean;
}

export function BookCover({
  src,
  title,
  author,
  category,
  className = '',
  priority = false,
}: BookCoverProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const showImage = Boolean(src) && isSafeBookPhotoSrc(src) && !hasError;

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-sm bg-slate-900 shadow-sm ${className}`}
    >
      {showImage ? (
        <>
          <img
            src={src}
            alt={`Cover artwork for ${title} by ${author}`}
            referrerPolicy="no-referrer"
            loading={priority ? 'eager' : 'lazy'}
            onError={() => setHasError(true)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
          {/* Subtle physical book spine crease & light sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 via-white/10 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10"
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 p-6 text-white">
          <div className="flex items-center justify-between text-xs text-amber-400">
            <span>{category ?? 'BI Books Publisher'}</span>
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-serif text-lg font-semibold leading-snug text-white">{title}</p>
            <p className="mt-2 text-xs text-slate-300">{author}</p>
          </div>
          <p className="border-t border-white/15 pt-3 text-[11px] text-slate-400">
            BI Books Publisher
          </p>
        </div>
      )}
    </div>
  );
}
