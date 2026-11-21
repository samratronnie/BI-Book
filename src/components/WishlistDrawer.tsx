import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Book } from '../types';
import { formatPrice } from '../utils/catalog';
import { BookCover } from './BookCover';

interface WishlistDrawerProps {
  open: boolean;
  books: Book[];
  onClose: () => void;
  onSelectBook: (book: Book) => void;
  onRemoveBook: (bookId: string) => void;
  onBuyBook: (book: Book) => void;
}

export function WishlistDrawer({
  open,
  books,
  onClose,
  onSelectBook,
  onRemoveBook,
  onBuyBook,
}: WishlistDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-drawer-title"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="wishlist-drawer-title" className="font-serif text-xl font-semibold text-slate-900">
            Saved Wishlist ({books.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {books.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-lg font-semibold text-slate-900">
                Your wishlist is empty
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Bookmark any title while browsing to keep it ready for later.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {books.map((book) => (
                <li key={book.id} className="flex gap-4 py-4 first:pt-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectBook(book);
                    }}
                    className="w-16 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] rounded-sm"
                  >
                    <BookCover
                      src={book.coverImage}
                      title={book.title}
                      author={book.author}
                      category={book.category}
                    />
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectBook(book);
                        }}
                        className="text-left font-serif text-base font-semibold text-slate-900 hover:text-amber-700"
                      >
                        {book.title}
                      </button>
                      <p className="text-xs text-slate-600">{book.author}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                        {formatPrice(book.price)}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onBuyBook(book);
                        }}
                        className="rounded-md bg-[#D4A017] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#e5b530]"
                      >
                        Buy Now
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBook(book.id)}
                        aria-label={`Remove ${book.title} from wishlist`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
