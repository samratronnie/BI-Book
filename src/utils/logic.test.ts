import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS_CATALOG } from '../data/books';
import { DEFAULT_CONTACT_INFO } from '../types';
import {
  calculateRatingSummary,
  filterBooks,
  formatParagraphs,
  getEditionPrice,
  getRelatedBooks,
  getUniqueAuthors,
  parseChapters,
  parseParagraphs,
  removeCategoryAndReassign,
  slugifyId,
} from './catalog';
import { buildContactMailtoUrl, DEFAULT_PUBLISHER_EMAIL } from './contactMail';
import {
  enforcePhotoSlotLimit,
  getBookPhotos,
  isSafeBookPhotoSrc,
  MAX_BOOK_PHOTOS,
  validatePhotoFile,
} from './bookMedia';
import {
  ADMIN_EMAILS,
  isAuthorizedAdminEmail,
  validateBookEditor,
  validateCategoryName,
  validateCheckout,
  validateContact,
  validateContactNumber,
  validateReview,
  validateSignIn,
  validateSignUp,
  validateSiteContactDetails,
} from './validation';

test('filterBooks matches by title, author, and hyphen-insensitive ISBN', () => {
  const byTitle = filterBooks(BOOKS_CATALOG, {
    query: 'Resilient',
    category: 'All',
    author: 'All',
  });
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].id, 'bk-02');

  const byAuthor = filterBooks(BOOKS_CATALOG, {
    query: 'Anirban Sen',
    category: 'All',
    author: 'All',
  });
  assert.equal(byAuthor.length, 1);
  assert.equal(byAuthor[0].category, 'Fiction');

  const byIsbnNoHyphens = filterBooks(BOOKS_CATALOG, {
    query: '9788194820459',
    category: 'All',
    author: 'All',
  });
  assert.equal(byIsbnNoHyphens.length, 1);
  assert.equal(byIsbnNoHyphens[0].slug, 'atlas-of-celestial-mechanics');
});

test('filterBooks combines category and author filters accurately', () => {
  const techOnly = filterBooks(BOOKS_CATALOG, {
    query: '',
    category: 'Technology',
    author: 'All',
  });
  assert.equal(techOnly.length, 1);
  assert.equal(techOnly[0].author, 'Dr. Meera Krishnan');

  const mismatch = filterBooks(BOOKS_CATALOG, {
    query: '',
    category: 'History',
    author: 'Dr. Meera Krishnan',
  });
  assert.equal(mismatch.length, 0);
});

test('getUniqueAuthors returns sorted distinct author list', () => {
  const authors = getUniqueAuthors(BOOKS_CATALOG);
  assert.equal(authors.length, BOOKS_CATALOG.length);
  const sortedCopy = [...authors].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(authors, sortedCopy);
});

test('getRelatedBooks excludes current book and returns complementary titles', () => {
  const techBook = BOOKS_CATALOG.find((b) => b.category === 'Technology')!;
  const related = getRelatedBooks(BOOKS_CATALOG, techBook, 4);
  assert.equal(related.length, 4);
  assert.equal(
    related.some((b) => b.id === techBook.id),
    false,
  );
  assert.equal(related[0].category, 'Science');
});

test('calculateRatingSummary computes rounded average and count', () => {
  const summary = calculateRatingSummary([
    {
      id: '1',
      reviewerName: 'A',
      rating: 5,
      date: 'Today',
      comment: 'Great book',
      verifiedPurchase: true,
    },
    {
      id: '2',
      reviewerName: 'B',
      rating: 4,
      date: 'Today',
      comment: 'Solid read',
      verifiedPurchase: false,
    },
  ]);
  assert.equal(summary.average, 4.5);
  assert.equal(summary.count, 2);
});

test('getEditionPrice scales price across hardcover, paperback, and e-book', () => {
  assert.equal(getEditionPrice(800, 'Hardcover'), 800);
  assert.ok(getEditionPrice(800, 'Paperback') < 800);
  assert.ok(getEditionPrice(800, 'E-Book') < getEditionPrice(800, 'Paperback'));
});

test('validateSignUp rejects mismatched passwords and accepts valid payload', () => {
  const invalid = validateSignUp({
    fullName: 'A',
    email: 'not-an-email',
    password: '123',
    confirmPassword: '456',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.password);
  assert.ok(invalid.errors.confirmPassword);

  const valid = validateSignUp({
    fullName: 'Samrat Chowdhury',
    email: 'samrat@example.com',
    password: 'securepassword',
    confirmPassword: 'securepassword',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('validateSignIn, validateContact, validateReview, and validateCheckout enforce required fields', () => {
  assert.equal(validateSignIn({ email: 'bad', password: '' }).valid, false);
  assert.equal(validateSignIn({ email: 'reader@bibook.com', password: 'secret' }).valid, true);

  assert.equal(
    validateContact({ fullName: '', email: 'x', subject: '', message: 'short' }).valid,
    false,
  );
  assert.equal(
    validateContact({
      fullName: 'Asha Sen',
      email: 'asha@example.com',
      subject: 'Bulk order inquiry',
      message: 'We would like to order 25 copies for our college library.',
    }).valid,
    true,
  );

  assert.equal(validateReview({ reviewerName: '', rating: 0, comment: 'ok' }).valid, false);
  assert.equal(
    validateReview({ reviewerName: 'Riya', rating: 5, comment: 'Clear and thoughtful chapters.' })
      .valid,
    true,
  );

  assert.equal(
    validateCheckout({
      customerName: 'Riya',
      phone: '9830011223',
      address: '14 Park Street',
      city: 'Kolkata',
      postalCode: '700016',
    }).valid,
    true,
  );
});

test('validateCategoryName rejects empty, short, and duplicate categories case-insensitively', () => {
  const existing = ['Fiction', 'Technology'];
  assert.equal(validateCategoryName('', existing).valid, false);
  assert.equal(validateCategoryName('A', existing).valid, false);
  assert.equal(validateCategoryName('fiction', existing).valid, false);
  assert.equal(validateCategoryName('Philosophy', existing).valid, true);
});

test('validateContactNumber and validateSiteContactDetails validate Contact Us admin edits', () => {
  assert.equal(validateContactNumber({ label: 'A', phone: '123' }).valid, false);
  assert.equal(validateContactNumber({ label: 'Sales Desk', phone: 'invalid!@#' }).valid, false);
  assert.equal(
    validateContactNumber({ label: 'Kolkata Sales Desk', phone: '+91 33 4012 8890' }).valid,
    true,
  );

  assert.equal(validateSiteContactDetails({ officeLocation: 'K', email: 'bad' }).valid, false);
  assert.equal(
    validateSiteContactDetails({ officeLocation: 'Kolkata, India', email: 'desk@bibook.com' })
      .valid,
    true,
  );
});

test('validateBookEditor enforces description, pricing, and metadata boundaries', () => {
  const invalid = validateBookEditor({
    title: 'A',
    author: '',
    category: '',
    price: 10,
    isbn: '123',
    releaseDate: '',
    publisher: '',
    pages: 0,
    shortDescription: 'Too short',
    fullDescriptionText: 'Short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.price);
  assert.ok(invalid.errors.shortDescription);
  assert.ok(invalid.errors.fullDescriptionText);

  const valid = validateBookEditor({
    title: 'Modern Economic Thought',
    author: 'Dr. S. Sen',
    category: 'Business',
    price: 599,
    isbn: '978-81-94820-99-2',
    releaseDate: 'April 12, 2026',
    publisher: 'BI Books Publisher',
    pages: 310,
    shortDescription: 'A lucid overview of institutional economics and trade policy across Asia.',
    fullDescriptionText:
      'First paragraph introducing the core economic frameworks in clear editorial prose.\n\nSecond paragraph exploring regional case studies and policy outcomes.',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('parseParagraphs, formatParagraphs, parseChapters, slugifyId, and removeCategoryAndReassign work deterministically', () => {
  const paragraphs = parseParagraphs('Para one here.\n\nPara two here.\n\n\nPara three.');
  assert.deepEqual(paragraphs, ['Para one here.', 'Para two here.', 'Para three.']);
  assert.equal(formatParagraphs(paragraphs), 'Para one here.\n\nPara two here.\n\nPara three.');

  const chapters = parseChapters('Chapter 1 — Intro\n\nChapter 2 — Methods\n');
  assert.deepEqual(chapters, ['Chapter 1 — Intro', 'Chapter 2 — Methods']);

  assert.equal(slugifyId('Modern Philosophy & Ethics!'), 'modern-philosophy-ethics');

  const result = removeCategoryAndReassign(
    ['Fiction', 'Technology', 'Philosophy'],
    BOOKS_CATALOG.slice(0, 2),
    'Fiction',
    'Philosophy',
  );
  assert.deepEqual(result.categories, ['Technology', 'Philosophy']);
  assert.equal(result.books[0].category, 'Philosophy');
  assert.equal(result.books[1].category, 'Technology');
});

test('isAuthorizedAdminEmail restricts admin panel access strictly to the two designated emails', () => {
  assert.equal(ADMIN_EMAILS.length, 2);
  assert.equal(isAuthorizedAdminEmail('samratchowdhury070@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('bibookpresspublication@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('  SAMRATCHOWDHURY070@GMAIL.COM  '), true);
  assert.equal(isAuthorizedAdminEmail('BiBookPressPublication@gmail.com'), true);

  assert.equal(isAuthorizedAdminEmail('reader@bibook.com'), false);
  assert.equal(isAuthorizedAdminEmail('admin@bibook.com'), false);
  assert.equal(isAuthorizedAdminEmail('samratchowdhury070@gmail.com.evil.com'), false);
  assert.equal(isAuthorizedAdminEmail(''), false);
  assert.equal(isAuthorizedAdminEmail(null), false);
  assert.equal(isAuthorizedAdminEmail(undefined), false);
});

test('DEFAULT_CONTACT_INFO includes the official phone number and publisher email', () => {
  assert.equal(DEFAULT_CONTACT_INFO.email, 'bibookpresspublication@gmail.com');
  assert.equal(
    DEFAULT_CONTACT_INFO.phoneNumbers.some((entry) => entry.phone === '+91 70011 27572'),
    true,
  );
});

test('all seeded BOOKS_CATALOG entries satisfy Firestore schema and rules constraints', () => {
  for (const book of BOOKS_CATALOG) {
    assert.match(book.id, /^[a-zA-Z0-9_-]{1,64}$/);
    assert.match(book.slug, /^[a-z0-9-]{2,120}$/);
    assert.ok(book.coverImage.length <= 300);
    const result = validateBookEditor({
      title: book.title,
      author: book.author,
      category: book.category,
      price: book.price,
      isbn: book.isbn,
      releaseDate: book.releaseDate,
      publisher: book.publisher,
      pages: book.pages,
      shortDescription: book.shortDescription,
      fullDescriptionText: formatParagraphs(book.fullDescription),
    });
    assert.equal(result.valid, true, `Book "${book.title}" failed validation: ${JSON.stringify(result.errors)}`);
  }
});

test('buildContactMailtoUrl builds a safely encoded mailto link with reference ID and fallback email', () => {
  const url = buildContactMailtoUrl('  ', {
    referenceId: 'BIB-123456',
    fullName: 'Ananya Roy',
    email: 'ananya@example.com',
    subject: 'Bulk order & pricing',
    message: 'Requesting 15 copies.\nPlease share invoice details.',
  });

  assert.ok(url.startsWith(`mailto:${encodeURIComponent(DEFAULT_PUBLISHER_EMAIL)}?`));
  assert.ok(url.includes('subject=%5BBI%20Book%20Inquiry%20BIB-123456%5D%20Bulk%20order%20%26%20pricing'));
  assert.ok(url.includes('Reference%3A%20BIB-123456'));
  assert.ok(url.includes('Ananya%20Roy'));
  assert.ok(!url.includes('+'));
});

test('bookMedia enforces max 2 photos, safe image sources, and allowed MIME types', () => {
  assert.equal(MAX_BOOK_PHOTOS, 2);

  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 120_000 }).ok, true);
  assert.equal(validatePhotoFile({ type: 'image/png', size: 120_000 }).ok, true);
  assert.equal(validatePhotoFile({ type: 'image/webp', size: 120_000 }).ok, true);
  assert.equal(validatePhotoFile({ type: 'image/svg+xml', size: 1024 }).ok, false);
  assert.equal(validatePhotoFile({ type: 'application/pdf', size: 1024 }).ok, false);
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 9 * 1024 * 1024 }).ok, false);

  assert.deepEqual(enforcePhotoSlotLimit(0, 2), { allowed: 2, rejected: 0 });
  const overflow = enforcePhotoSlotLimit(1, 3);
  assert.equal(overflow.allowed, 1);
  assert.equal(overflow.rejected, 2);
  assert.ok(overflow.error?.includes('2 photos'));

  const full = enforcePhotoSlotLimit(2, 1);
  assert.equal(full.allowed, 0);
  assert.equal(full.rejected, 1);
  assert.ok(full.error?.includes('2 photos'));

  assert.equal(isSafeBookPhotoSrc('/assets/aistudio/BI_books_logo_2873988f.jpeg'), true);
  assert.equal(isSafeBookPhotoSrc('https://example.com/cover.jpg'), true);
  assert.equal(isSafeBookPhotoSrc('data:image/jpeg;base64,AAAA'), true);
  assert.equal(isSafeBookPhotoSrc('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeBookPhotoSrc('javascript:alert(1)'), false);

  const capped = getBookPhotos({
    coverImage: '/assets/one.jpg',
    galleryImages: [
      'data:image/jpeg;base64,AAA=',
      'data:image/png;base64,BBB=',
      'data:image/webp;base64,CCC=',
    ],
  });
  assert.equal(capped.length, 2);
  assert.deepEqual(capped, ['data:image/jpeg;base64,AAA=', 'data:image/png;base64,BBB=']);

  const fallback = getBookPhotos({ coverImage: '/assets/only.jpg' });
  assert.deepEqual(fallback, ['/assets/only.jpg']);
});
