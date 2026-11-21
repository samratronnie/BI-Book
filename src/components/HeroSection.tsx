import { useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { HERO_IMAGE } from '../data/books';

interface HeroSectionProps {
  categoryCount?: number;
  onExploreBooks: () => void;
  onJoinNow: () => void;
}

export function HeroSection({
  categoryCount = 8,
  onExploreBooks,
  onJoinNow,
}: HeroSectionProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[#0F172A] text-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Side Content */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium tracking-wide text-amber-400">
              BI Book <span aria-hidden="true" className="mx-2 text-slate-500">·</span>{' '}
              <span className="text-slate-300">BI Books Publisher</span>
            </p>

            <h1 className="mt-4 font-serif text-[clamp(2.25rem,4vw,3.65rem)] font-semibold leading-[1.12] tracking-tight text-white">
              Discover, Read &amp; Explore Amazing Books
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Browse a wide collection of books from trusted publishers. Find your next
              favorite book and enjoy an easy reading experience.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreBooks}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-md bg-[#D4A017] px-6 py-3 text-sm font-semibold text-[#0F172A] transition-colors duration-150 hover:bg-[#e5b530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A] whitespace-nowrap"
              >
                Explore Books
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onJoinNow}
                className="inline-flex min-h-[46px] items-center rounded-md border border-slate-500 px-6 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:border-amber-400 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A] whitespace-nowrap"
              >
                Join Now
              </button>
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-800 pt-7 sm:mt-12 sm:gap-6">
              <div className="flex flex-col justify-between">
                <dt className="text-xs text-slate-400">Categories</dt>
                <dd className="mt-1 font-serif text-lg font-semibold text-white tabular-nums sm:text-2xl">
                  {categoryCount} {categoryCount === 1 ? 'Subject' : 'Subjects'}
                </dd>
              </div>
              <div className="flex flex-col justify-between">
                <dt className="text-xs text-slate-400">Editions</dt>
                <dd className="mt-1 font-serif text-lg font-semibold text-white sm:text-2xl">
                  Worldwide
                </dd>
              </div>
              <div className="flex flex-col justify-between">
                <dt className="text-xs text-slate-400">Publisher</dt>
                <dd className="mt-1 font-serif text-lg font-semibold text-white sm:text-2xl">
                  Kolkata
                </dd>
              </div>
            </dl>
          </div>

          {/* Right Side Library & Book Stack Visual */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-lg border border-slate-800 bg-slate-900 sm:min-h-[380px]">
              {!imgError ? (
                <img
                  src={HERO_IMAGE}
                  alt="Curated stack of hardcover books beside a warm brass library reading lamp on a walnut table"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 p-10 text-center">
                  <BookOpen className="h-12 w-12 text-amber-400" aria-hidden="true" />
                  <p className="mt-4 font-serif text-xl text-white">BI Books Publisher</p>
                  <p className="mt-1 text-sm text-slate-400">Curated Print &amp; Digital Editions</p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F172A]/45 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
