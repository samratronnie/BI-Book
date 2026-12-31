import type { FormEvent } from 'react';
import { Bookmark, Lock, Search, RotateCcw } from 'lucide-react';
import type { Book, BookCategory } from '../types';
import { formatPrice } from '../utils/catalog';
import { BookCover } from './BookCover';
import { StarRating } from './StarRating';

interface BookSearchSectionProps {
  categories: string[];
  query: string;
  selectedCategory: BookCategory | 'All';
  selectedAuthor: string;
  authors: string[];
  books: Book[];
  totalCatalogCount: number;
  wishlistIds: string[];
  isSignedIn?: boolean;
  onQueryChange: (value: string) => void;
  onCategoryChange: (value: BookCategory | 'All') => void;
  onAuthorChange: (value: string) => void;
  onSearchSubmit: () => void;
  onResetFilters: () => void;
  onSelectBook: (book: Book) => void;
  onToggleWishlist: (bookId: string) => void;
}

export function BookSearchSection({
  categories,
  query,
  selectedCategory,
  selectedAuthor,
  authors,
  books,
  totalCatalogCount,
  wishlistIds,
  isSignedIn = false,
  onQueryChange,
  onCategoryChange,
  onAuthorChange,
  onSearchSubmit,
  onResetFilters,
  onSelectBook,
  onToggleWishlist,
}: BookSearchSectionProps) {
  const hasActiveFilter =
    query.trim() !== '' || selectedCategory !== 'All' || selectedAuthor !== 'All';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearchSubmit();
  };

  return (
    <section id="search" className="border-b border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Search Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Search Books
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Explore titles from BI Books Publisher by title, author, ISBN, or subject category.
            </p>
          </div>
          <p className="text-sm text-slate-500 tabular-nums" data-testid="catalog-count">
            Showing <span className="font-semibold text-slate-900">{books.length}</span> of{' '}
            {totalCatalogCount} books
          </p>
        </div>

        {/* Search & Filter Bar */}
        <form
          onSubmit={handleSubmit}
          aria-label="Search books"
          className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label htmlFor="book-search-input" className="sr-only">
                Search by title, author, or ISBN
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="book-search-input"
                  type="search"
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder="Search by title, author, ISBN..."
                  className="h-11 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="book-category-select" className="sr-only">
                Filter by Category
              </label>
              <select
                id="book-category-select"
                value={selectedCategory}
                onChange={(e) => onCategoryChange(e.target.value as BookCategory | 'All')}
                className="h-11 w-full rounded-md border border-slate-300 bg-white pl-3 pr-8 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
              >
                <option value="All">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="book-author-select" className="sr-only">
                Filter by Author
              </label>
              <select
                id="book-author-select"
                value={selectedAuthor}
                onChange={(e) => onAuthorChange(e.target.value)}
                className="h-11 w-full rounded-md border border-slate-300 bg-white pl-3 pr-8 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
              >
                <option value="All">All Authors</option>
                {authors.map((author) => (
                  <option key={author} value={author}>
                    {author}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 md:col-span-2">
              <button
                type="submit"
                className="h-11 flex-1 rounded-md bg-[#0F172A] px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2 whitespace-nowrap"
              >
                Search
              </button>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  aria-label="Reset search filters"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Controls */}
          <div
            role="group"
            aria-label="Category Filters"
            className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-4"
          >
            <button
              type="button"
              onClick={() => onCategoryChange('All')}
              aria-pressed={selectedCategory === 'All'}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] ${
                selectedCategory === 'All'
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {categories.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onCategoryChange(category)}
                  aria-pressed={isSelected}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] ${
                    isSelected
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-slate-900'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </form>

        {/* Catalog Grid */}
        <div id="books" className="mt-10 scroll-mt-24">
          {books.length === 0 ? (
            totalCatalogCount === 0 ? (
              <div
                data-testid="empty-catalog-state"
                className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-14 text-center"
              >
                <p className="font-serif text-xl font-semibold text-slate-900">
                  Catalog coming soon
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  No books have been published yet. New editions from BI Books Publisher will
                  appear here shortly.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-14 text-center">
                <p className="font-serif text-xl font-semibold text-slate-900">
                  No matching books found
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Try adjusting your title, author, ISBN query, or category filter.
                </p>
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="mt-6 rounded-md bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                >
                  Clear All Filters
                </button>
              </div>
            )
          ) : (
            <div
              data-testid="books-grid"
              className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4"
            >
              {books.map((book) => {
                const isSaved = wishlistIds.includes(book.id);
                return (
                  <article
                    key={book.id}
                    className="group flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => onSelectBook(book)}
                          aria-label={
                            isSignedIn
                              ? `View details for ${book.title} by ${book.author}`
                              : `Sign up to view details for ${book.title} by ${book.author}`
                          }
                          className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A017] focus-visible:ring-offset-2 rounded-sm"
                        >
                          <div className="rounded-md bg-slate-100 p-4">
                            <BookCover
                              src={book.coverImage}
                              title={book.title}
                              author={book.author}
                              category={book.category}
                            />
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(book.id)}
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? `Remove ${book.title} from wishlist`
                              : `Add ${book.title} to wishlist`
                          }
                          className={`absolute right-6 top-6 inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] ${
                            isSaved
                              ? 'border-amber-400 bg-[#0F172A] text-amber-400'
                              : 'border-slate-200 bg-white/95 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${isSaved ? 'fill-amber-400' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-medium text-slate-500">
                          {book.category}
                          <span aria-hidden="true" className="mx-1.5 text-slate-300">
                            ·
                          </span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {book.isbn}
                          </span>
                        </p>

                        <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-slate-900">
                          <button
                            type="button"
                            onClick={() => onSelectBook(book)}
                            className="text-left hover:text-amber-700 transition-colors focus-visible:outline-none focus-visible:underline"
                          >
                            {book.title}
                          </button>
                        </h3>

                        <p className="mt-1 text-sm text-slate-600">{book.author}</p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between">
                        <StarRating rating={book.rating} count={book.reviewCount} />
                        <span className="text-base font-semibold text-slate-900 tabular-nums">
                          {formatPrice(book.price)}
                        </span>
                      </div>
                      {!isSignedIn && (
                        <button
                          type="button"
                          onClick={() => onSelectBook(book)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 hover:text-amber-950 hover:underline focus-visible:outline-none focus-visible:underline"
                        >
                          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Sign up to view details
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
