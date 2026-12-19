import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Bookmark, Check, ShoppingBag, Star } from 'lucide-react';
import type { Book, BookReview } from '../types';
import { formatPrice } from '../utils/catalog';
import { validateReview } from '../utils/validation';
import { getBookPhotos } from '../utils/bookMedia';
import { BookCover } from './BookCover';
import { StarRating } from './StarRating';

type DetailTab = 'description' | 'author' | 'reviews' | 'related';

interface BookDetailPageProps {
  book: Book;
  relatedBooks: Book[];
  isWishlisted: boolean;
  defaultReviewerName?: string;
  onBack: () => void;
  onBuyNow: (book: Book) => void;
  onToggleWishlist: (bookId: string) => void;
  onSelectRelatedBook: (book: Book) => void;
  onAddReview: (
    bookId: string,
    review: Omit<BookReview, 'id' | 'date'>,
  ) => Promise<{ ok: boolean; error?: string }> | void;
}

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'description', label: 'Description' },
  { id: 'author', label: 'Author Information' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'related', label: 'Related Books' },
];

export function BookDetailPage({
  book,
  relatedBooks,
  isWishlisted,
  defaultReviewerName = '',
  onBack,
  onBuyNow,
  onToggleWishlist,
  onSelectRelatedBook,
  onAddReview,
}: BookDetailPageProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [reviewerName, setReviewerName] = useState(defaultReviewerName);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewErrors, setReviewErrors] = useState<
    Partial<Record<'reviewerName' | 'rating' | 'comment', string>>
  >({});
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFormError, setReviewFormError] = useState<string | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const photos = getBookPhotos(book);
  const activePhotoSrc = photos[activePhotoIndex] ?? book.coverImage;

  useEffect(() => {
    setActiveTab('description');
    setActivePhotoIndex(0);
    setReviewErrors({});
    setReviewSubmitted(false);
    setReviewFormError(null);
    setReviewComment('');
    setReviewRating(5);
  }, [book.id]);

  useEffect(() => {
    if (defaultReviewerName && !reviewerName) {
      setReviewerName(defaultReviewerName);
    }
  }, [defaultReviewerName, reviewerName]);

  const handleReviewSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReviewFormError(null);
    const validation = validateReview({
      reviewerName,
      rating: reviewRating,
      comment: reviewComment,
    });

    if (!validation.valid) {
      setReviewErrors(validation.errors);
      return;
    }

    setReviewErrors({});
    setReviewSubmitting(true);
    const result = await onAddReview(book.id, {
      reviewerName: reviewerName.trim(),
      rating: reviewRating,
      comment: reviewComment.trim(),
      verifiedPurchase: false,
    });
    setReviewSubmitting(false);

    if (result && !result.ok) {
      setReviewFormError(result.error ?? 'Could not save your review.');
      return;
    }

    setReviewComment('');
    setReviewRating(5);
    setReviewSubmitted(true);
  };

  return (
    <article className="bg-white py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb / Back Navigation */}
        <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] rounded-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Book Catalog
          </button>
          <p className="hidden text-xs text-slate-500 sm:block">
            BI Books Publisher <span aria-hidden="true" className="mx-1.5">/</span> {book.category}
          </p>
        </div>

        {/* Main 2-Column Book Description & Purchase Module */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Side: Large Book Cover Image */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-lg border border-slate-200 bg-slate-50 p-6 sm:p-10">
              <div className="mx-auto max-w-[340px]">
                <BookCover
                  src={activePhotoSrc}
                  title={book.title}
                  author={book.author}
                  category={book.category}
                  priority
                  className="shadow-md"
                />
              </div>
              {photos.length > 1 && (
                <div
                  role="group"
                  aria-label="Book photos"
                  className="mt-4 flex items-center justify-center gap-3"
                >
                  {photos.map((photoSrc, idx) => {
                    const isActive = idx === activePhotoIndex;
                    return (
                      <button
                        key={`${book.id}-photo-${idx}`}
                        type="button"
                        onClick={() => setActivePhotoIndex(idx)}
                        aria-pressed={isActive}
                        aria-label={`View photo ${idx + 1} of ${book.title}`}
                        className={`relative h-16 w-12 overflow-hidden rounded-sm border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] ${
                          isActive
                            ? 'border-[#D4A017] ring-1 ring-[#D4A017]'
                            : 'border-slate-300 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={photoSrc}
                          alt={`${book.title} photo ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-6 flex items-center justify-center gap-3 border-t border-slate-200 pt-4 text-xs text-slate-500">
                <span>{book.format}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{book.pages} pages</span>
                <span aria-hidden="true">·</span>
                <span>{book.language}</span>
              </div>
            </div>
          </div>

          {/* Right Side: Book Information & Purchase Actions */}
          <div className="lg:col-span-7">
            <p className="text-sm font-medium text-amber-700">{book.category}</p>

            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {book.title}
            </h1>

            <p className="mt-2 text-base text-slate-600">
              By <span className="font-semibold text-slate-900">{book.author}</span>
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <StarRating rating={book.rating} count={book.reviewCount} size="md" />
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="text-xs font-medium text-emerald-700">In Stock — Ready to Ship</span>
            </div>

            <div className="mt-6 border-y border-slate-200 py-5">
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-3xl font-semibold text-slate-900 tabular-nums">
                  {formatPrice(book.price)}
                </span>
                <span className="text-xs text-slate-500">
                  Inclusive of all taxes · Free delivery on orders above ₹499
                </span>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="font-sans text-sm font-semibold text-slate-900">Description</h2>
              <p className="mt-2 text-base leading-relaxed text-slate-700">
                {book.shortDescription}
              </p>
            </div>

            {/* Structured Publisher Metadata */}
            <dl className="mt-7 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-5 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Publisher</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{book.publisher}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Release Date</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{book.releaseDate}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">ISBN</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {book.isbn}
                </dd>
              </div>
            </dl>

            {/* Primary CTA Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onBuyNow(book)}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-md bg-[#D4A017] px-6 py-3 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2 sm:flex-none sm:min-w-[190px]"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Buy Now
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(book.id)}
                aria-pressed={isWishlisted}
                className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-md border px-6 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2 sm:flex-none sm:min-w-[200px] ${
                  isWishlisted
                    ? 'border-[#0F172A] bg-[#0F172A] text-white hover:bg-slate-800'
                    : 'border-slate-300 bg-white text-slate-900 hover:border-slate-500 hover:bg-slate-50'
                }`}
              >
                {isWishlisted ? (
                  <>
                    <Check className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    Saved in Wishlist
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                    Add to Wishlist
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Tabbed Information Area */}
        <div className="mt-10 border-t border-slate-200 pt-8">
          <div
            role="tablist"
            aria-label="Book details tabs"
            className="flex flex-wrap gap-2 border-b border-slate-200"
          >
            {TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              const tabLabel =
                tab.id === 'reviews' ? `${tab.label} (${book.reviews.length})` : tab.label;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative -mb-px px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] ${
                    isSelected
                      ? 'border-b-2 border-[#0F172A] text-[#0F172A]'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tabLabel}
                </button>
              );
            })}
          </div>

          {/* Tab Panel: Description */}
          {activeTab === 'description' && (
            <div
              id="panel-description"
              role="tabpanel"
              aria-labelledby="tab-description"
              className="grid grid-cols-1 gap-10 py-8 lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-7">
                <h2 className="font-serif text-2xl font-semibold text-slate-900">
                  About This Edition
                </h2>
                {book.fullDescription.map((paragraph, index) => (
                  <p key={index} className="text-base leading-relaxed text-slate-700">
                    {paragraph}
                  </p>
                ))}
              </div>
              <div className="lg:col-span-5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-6">
                  <h3 className="font-serif text-lg font-semibold text-slate-900">
                    Inside the Book
                  </h3>
                  <ol className="mt-4 space-y-3 text-sm text-slate-700">
                    {book.chapters.map((chapter, idx) => (
                      <li
                        key={chapter}
                        className="flex items-start gap-3 border-b border-slate-200/80 pb-3 last:border-b-0 last:pb-0"
                      >
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{chapter}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Tab Panel: Author Information */}
          {activeTab === 'author' && (
            <div
              id="panel-author"
              role="tabpanel"
              aria-labelledby="tab-author"
              className="max-w-3xl py-8"
            >
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                <div
                  aria-hidden="true"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-[#0F172A] font-serif text-2xl font-semibold text-amber-400"
                >
                  {book.author
                    .split(' ')
                    .filter((part) => !part.endsWith('.'))
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join('')}
                </div>
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">
                    {book.author}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-amber-700">{book.authorRole}</p>
                  <p className="mt-4 text-base leading-relaxed text-slate-700">
                    {book.authorBio}
                  </p>
                  <p className="mt-4 text-sm text-slate-500">
                    Published exclusively with <strong className="text-slate-800">{book.publisher}</strong>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Tab Panel: Reviews */}
          {activeTab === 'reviews' && (
            <div
              id="panel-reviews"
              role="tabpanel"
              aria-labelledby="tab-reviews"
              className="grid grid-cols-1 gap-10 py-8 lg:grid-cols-12"
            >
              {/* Existing Reviews */}
              <div className="space-y-6 lg:col-span-7">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">
                    Reader Reviews
                  </h2>
                  <StarRating rating={book.rating} count={book.reviewCount} size="md" />
                </div>

                <div className="divide-y divide-slate-200 border-t border-slate-200">
                  {book.reviews.map((review) => (
                    <div key={review.id} className="py-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-semibold text-slate-900">
                            {review.reviewerName}
                          </span>
                          {review.verifiedPurchase && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="text-xs text-emerald-700">Verified Reader</span>
                            </>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">{review.date}</span>
                      </div>
                      <div className="mt-2">
                        <StarRating rating={review.rating} showNumeric={false} />
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700">
                        {review.comment}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Review Form */}
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleReviewSubmit}
                  noValidate
                  className="rounded-lg border border-slate-200 bg-slate-50 p-6"
                >
                  <h3 className="font-serif text-xl font-semibold text-slate-900">
                    Write a Review
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Share your reading impression with other BI Book readers.
                  </p>

                  {reviewSubmitted && (
                    <p
                      role="status"
                      className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                    >
                      Thank you — your review has been published.
                    </p>
                  )}

                  {reviewFormError && (
                    <p
                      role="alert"
                      className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                    >
                      {reviewFormError}
                    </p>
                  )}

                  <div className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="review-name"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Your Name
                      </label>
                      <input
                        id="review-name"
                        type="text"
                        value={reviewerName}
                        onChange={(e) => {
                          setReviewerName(e.target.value);
                          setReviewSubmitted(false);
                        }}
                        placeholder="e.g., Arjun Sen"
                        className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                      {reviewErrors.reviewerName && (
                        <p className="mt-1 text-xs text-red-700">{reviewErrors.reviewerName}</p>
                      )}
                    </div>

                    <div>
                      <span className="block text-sm font-medium text-slate-700">Rating</span>
                      <div className="mt-1.5 flex items-center gap-1" role="radiogroup" aria-label="Select star rating">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={reviewRating === star}
                            aria-label={`${star} star${star > 1 ? 's' : ''}`}
                            onClick={() => setReviewRating(star)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                star <= reviewRating
                                  ? 'fill-amber-500 text-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="review-comment"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Your Review
                      </label>
                      <textarea
                        id="review-comment"
                        rows={4}
                        value={reviewComment}
                        onChange={(e) => {
                          setReviewComment(e.target.value);
                          setReviewSubmitted(false);
                        }}
                        placeholder="What stood out to you about this book?"
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                      {reviewErrors.comment && (
                        <p className="mt-1 text-xs text-red-700">{reviewErrors.comment}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="h-11 w-full rounded-md bg-[#0F172A] px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                    >
                      {reviewSubmitting ? 'Publishing Review...' : 'Submit Review'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Tab Panel: Related Books */}
          {activeTab === 'related' && (
            <div
              id="panel-related"
              role="tabpanel"
              aria-labelledby="tab-related"
              className="py-8"
            >
              <h2 className="font-serif text-2xl font-semibold text-slate-900">
                Related Books You May Enjoy
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {relatedBooks.map((item) => (
                  <article key={item.id} className="group flex flex-col justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('description');
                        onSelectRelatedBook(item);
                      }}
                      className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A017] rounded-sm"
                    >
                      <div className="rounded-md bg-slate-100 p-4">
                        <BookCover
                          src={item.coverImage}
                          title={item.title}
                          author={item.author}
                          category={item.category}
                        />
                      </div>
                      <p className="mt-3 text-xs font-medium text-slate-500">{item.category}</p>
                      <h3 className="mt-1 font-serif text-base font-semibold text-slate-900 group-hover:text-amber-700">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-sm text-slate-600">{item.author}</p>
                    </button>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <StarRating rating={item.rating} showNumeric />
                      <span className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatPrice(item.price)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
