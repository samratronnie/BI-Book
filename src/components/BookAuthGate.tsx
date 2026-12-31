import { ArrowLeft, Lock } from 'lucide-react';
import type { Book } from '../types';
import { formatPrice } from '../utils/catalog';
import { BookCover } from './BookCover';

interface BookAuthGateProps {
  book: Book;
  onSignUp: () => void;
  onSignIn: () => void;
  onBackToBooks: () => void;
}

export function BookAuthGate({ book, onSignUp, onSignIn, onBackToBooks }: BookAuthGateProps) {
  return (
    <section
      data-testid="book-details-auth-gate"
      className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="mx-auto w-32 shrink-0 rounded-md bg-slate-100 p-2.5 sm:mx-0 sm:w-36">
            <BookCover
              src={book.coverImage}
              title={book.title}
              author={book.author}
              category={book.category}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-800">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>

            <p className="mt-4 text-xs font-semibold tracking-wide text-amber-800">
              Reader Account Required
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Sign up to view full book details
            </h1>

            <p className="mt-2 text-sm font-medium text-slate-800">
              {book.title}{' '}
              <span className="font-normal text-slate-500">by {book.author}</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {book.category}
              <span aria-hidden="true" className="mx-1.5 text-slate-300">
                ·
              </span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {formatPrice(book.price)}
              </span>
            </p>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Create a free BI Book account or sign in to read the full description, chapter
              outline, author biography, and reader reviews, and to order this edition.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onSignUp}
                className="inline-flex h-11 items-center justify-center rounded-md bg-[#D4A017] px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2 whitespace-nowrap"
              >
                Sign Up to View Details
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] whitespace-nowrap"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onBackToBooks}
                className="inline-flex h-11 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Books
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
