import type { Book, BookCategory, BookEdition, BookReview } from '../types';

export interface BookFilterCriteria {
  query: string;
  category: BookCategory | 'All';
  author: string;
}

export function normalizeIsbn(value: string): string {
  return value.replace(/[^0-9a-z]/gi, '').toLowerCase();
}

export function filterBooks(books: Book[], criteria: BookFilterCriteria): Book[] {
  const trimmedQuery = criteria.query.trim().toLowerCase();
  const normalizedQueryIsbn = normalizeIsbn(criteria.query);

  return books.filter((book) => {
    if (criteria.category !== 'All' && book.category !== criteria.category) {
      return false;
    }

    if (criteria.author !== 'All' && criteria.author !== '' && book.author !== criteria.author) {
      return false;
    }

    if (!trimmedQuery) {
      return true;
    }

    const matchesTitle = book.title.toLowerCase().includes(trimmedQuery);
    const matchesSubtitle = book.subtitle.toLowerCase().includes(trimmedQuery);
    const matchesAuthor = book.author.toLowerCase().includes(trimmedQuery);
    const matchesCategory = book.category.toLowerCase().includes(trimmedQuery);
    const matchesIsbnRaw = book.isbn.toLowerCase().includes(trimmedQuery);
    const matchesIsbnNormalized =
      normalizedQueryIsbn.length >= 3 &&
      normalizeIsbn(book.isbn).includes(normalizedQueryIsbn);

    return (
      matchesTitle ||
      matchesSubtitle ||
      matchesAuthor ||
      matchesCategory ||
      matchesIsbnRaw ||
      matchesIsbnNormalized
    );
  });
}

export function getUniqueAuthors(books: Book[]): string[] {
  return Array.from(new Set(books.map((book) => book.author))).sort((a, b) =>
    a.localeCompare(b),
  );
}

const COMPLEMENTARY_CATEGORIES: Record<string, string[]> = {
  Fiction: ['Literature', 'History', 'Non-Fiction'],
  'Non-Fiction': ['History', 'Literature', 'Business'],
  Educational: ['Science', 'Technology', 'Non-Fiction'],
  Technology: ['Science', 'Educational', 'Business'],
  Business: ['Non-Fiction', 'Technology', 'Educational'],
  Literature: ['Fiction', 'History', 'Non-Fiction'],
  History: ['Literature', 'Non-Fiction', 'Fiction'],
  Science: ['Technology', 'Educational', 'History'],
};

export function getRelatedBooks(books: Book[], currentBook: Book, limit = 4): Book[] {
  const candidates = books.filter((item) => item.id !== currentBook.id);
  const complementary = COMPLEMENTARY_CATEGORIES[currentBook.category] ?? [];

  const scored = candidates.map((item) => {
    let score = 0;
    if (item.category === currentBook.category) score += 100;
    if (item.author === currentBook.author) score += 80;
    const compIndex = complementary.indexOf(item.category);
    if (compIndex !== -1) {
      score += 40 - compIndex * 10;
    }
    score += item.rating;
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}

export function calculateRatingSummary(reviews: BookReview[]): {
  average: number;
  count: number;
} {
  if (reviews.length === 0) {
    return { average: 0, count: 0 };
  }
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  const average = Math.round((total / reviews.length) * 10) / 10;
  return { average, count: reviews.length };
}

export function getEditionPrice(basePrice: number, edition: BookEdition): number {
  switch (edition) {
    case 'Hardcover':
      return basePrice;
    case 'Paperback':
      return Math.max(199, Math.round(basePrice * 0.78));
    case 'E-Book':
      return Math.max(149, Math.round(basePrice * 0.55));
  }
}

export function formatPrice(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function slugifyId(value: string, prefix = 'item'): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || `${prefix}-${Date.now()}`;
}

export function parseParagraphs(rawText: string, maxItems = 12): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  const byBlankLine = trimmed
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (byBlankLine.length > 0) {
    return byBlankLine.slice(0, maxItems);
  }
  return [trimmed];
}

export function formatParagraphs(paragraphs: string[]): string {
  return paragraphs.join('\n\n');
}

export function parseChapters(rawText: string, maxItems = 20): string[] {
  return rawText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

export function removeCategoryAndReassign(
  categories: string[],
  books: Book[],
  categoryToRemove: string,
  replacementCategory?: string,
): { categories: string[]; books: Book[] } {
  const nextCategories = categories.filter((c) => c !== categoryToRemove);
  const targetCategory =
    replacementCategory && nextCategories.includes(replacementCategory)
      ? replacementCategory
      : nextCategories[0] ?? 'General';

  const nextBooks = books.map((book) =>
    book.category === categoryToRemove ? { ...book, category: targetCategory } : book,
  );

  return { categories: nextCategories, books: nextBooks };
}
