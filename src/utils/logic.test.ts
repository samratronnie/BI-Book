import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS_CATALOG } from '../data/books';
import { DEFAULT_CONTACT_INFO, type Book } from '../types';
import {
  calculateRatingSummary,
  chunkArray,
  filterBooks,
  formatParagraphs,
  getEditionPrice,
  getRelatedBooks,
  getUniqueAuthors,
  isLegacyDummyBook,
  LEGACY_DUMMY_BOOK_IDS,
  parseChapters,
  parseParagraphs,
  removeCategoryAndReassign,
  slugifyId,
  stripLegacyDummyBooks,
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

const SAMPLE_FIXTURE_BOOKS: Book[] = [
  {
    id: 'bk-adm-01',
    slug: 'bengal-philosophy-reader',
    title: 'Bengal Philosophy Reader',
    subtitle: 'Essays in Thought',
    author: 'Anirban Sen',
    authorRole: 'Author',
    authorBio: 'Writer from Kolkata.',
    category: 'Fiction',
    price: 499,
    rating: 4.8,
    reviewCount: 2,
    publisher: 'BI Books Publisher',
    releaseDate: 'October 14, 2025',
    isbn: '978-93-00001-01-1',
    pages: 342,
    format: 'Hardcover & E-Book',
    language: 'English',
    coverImage: '/assets/real-cover-1.jpg',
    shortDescription: 'A thoughtfully edited literary work published by BI Books.',
    fullDescription: ['A thoughtfully edited literary work published by BI Books in Kolkata.'],
    chapters: ['Part I — Opening'],
    reviews: [],
  },
  {
    id: 'bk-adm-02',
    slug: 'architecting-resilient-code',
    title: 'Architecting Resilient Code',
    subtitle: 'Distributed Systems Guide',
    author: 'Dr. Meera Krishnan',
    authorRole: 'Architect',
    authorBio: 'Educator.',
    category: 'Technology',
    price: 899,
    rating: 4.9,
    reviewCount: 2,
    publisher: 'BI Books Publisher',
    releaseDate: 'January 22, 2026',
    isbn: '978-93-00001-02-8',
    pages: 486,
    format: 'Hardcover & Digital PDF',
    language: 'English',
    coverImage: '/assets/real-cover-2.jpg',
    shortDescription: 'Engineering handbook on distributed fault tolerance and backpressure.',
    fullDescription: ['Engineering handbook on distributed fault tolerance and backpressure.'],
    chapters: ['Chapter 1 — Failure Modes'],
    reviews: [],
  },
  {
    id: 'bk-adm-03',
    slug: 'celestial-navigation-notes',
    title: 'Celestial Navigation Notes',
    subtitle: 'Astronomy Primer',
    author: 'Prof. Soumya Banerjee',
    authorRole: 'Physicist',
    authorBio: 'Historian.',
    category: 'Science',
    price: 799,
    rating: 4.9,
    reviewCount: 1,
    publisher: 'BI Books Publisher',
    releaseDate: 'November 30, 2025',
    isbn: '978-93-00001-03-5',
    pages: 392,
    format: 'Illustrated Hardcover',
    language: 'English',
    coverImage: '/assets/real-cover-3.jpg',
    shortDescription: 'Illustrated study of orbital physics and classical instruments.',
    fullDescription: ['Illustrated study of orbital physics and classical instruments.'],
    chapters: ['Chapter 1 — Reading the Sky'],
    reviews: [],
  },
  {
    id: 'bk-adm-04',
    slug: 'modern-bengali-poetry',
    title: 'Modern Bengali Poetry',
    subtitle: 'Selected Poems',
    author: 'Nandini Mukherjee',
    authorRole: 'Editor',
    authorBio: 'Translator.',
    category: 'Literature',
    price: 549,
    rating: 4.7,
    reviewCount: 1,
    publisher: 'BI Books Publisher',
    releaseDate: 'July 4, 2025',
    isbn: '978-93-00001-04-2',
    pages: 296,
    format: 'Paperback',
    language: 'Bengali',
    coverImage: '/assets/real-cover-4.jpg',
    shortDescription: 'Curated selection of contemporary Bengali poetry and translations.',
    fullDescription: ['Curated selection of contemporary Bengali poetry and translations.'],
    chapters: ['Section I — Early Verses'],
    reviews: [],
  },
  {
    id: 'bk-adm-05',
    slug: 'history-of-print-guilds',
    title: 'History of Print Guilds',
    subtitle: 'Monograph',
    author: 'Dr. Kavita Deshmukh',
    authorRole: 'Historian',
    authorBio: 'Researcher.',
    category: 'History',
    price: 749,
    rating: 4.8,
    reviewCount: 1,
    publisher: 'BI Books Publisher',
    releaseDate: 'August 19, 2025',
    isbn: '978-93-00001-05-9',
    pages: 416,
    format: 'Hardcover Edition',
    language: 'English',
    coverImage: '/assets/real-cover-5.jpg',
    shortDescription: 'Historical study of print workshops and independent presses.',
    fullDescription: ['Historical study of print workshops and independent presses.'],
    chapters: ['Chapter 1 — College Street Presses'],
    reviews: [],
  },
];

test('filterBooks matches by title, author, and hyphen-insensitive ISBN', () => {
  const byTitle = filterBooks(SAMPLE_FIXTURE_BOOKS, {
    query: 'Resilient',
    category: 'All',
    author: 'All',
  });
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].id, 'bk-adm-02');

  const byAuthor = filterBooks(SAMPLE_FIXTURE_BOOKS, {
    query: 'Anirban Sen',
    category: 'All',
    author: 'All',
  });
  assert.equal(byAuthor.length, 1);
  assert.equal(byAuthor[0].category, 'Fiction');

  const byIsbnNoHyphens = filterBooks(SAMPLE_FIXTURE_BOOKS, {
    query: '9789300001035',
    category: 'All',
    author: 'All',
  });
  assert.equal(byIsbnNoHyphens.length, 1);
  assert.equal(byIsbnNoHyphens[0].slug, 'celestial-navigation-notes');
});

test('filterBooks combines category and author filters accurately', () => {
  const techOnly = filterBooks(SAMPLE_FIXTURE_BOOKS, {
    query: '',
    category: 'Technology',
    author: 'All',
  });
  assert.equal(techOnly.length, 1);
  assert.equal(techOnly[0].author, 'Dr. Meera Krishnan');

  const mismatch = filterBooks(SAMPLE_FIXTURE_BOOKS, {
    query: '',
    category: 'History',
    author: 'Dr. Meera Krishnan',
  });
  assert.equal(mismatch.length, 0);
});

test('getUniqueAuthors returns sorted distinct author list', () => {
  const authors = getUniqueAuthors(SAMPLE_FIXTURE_BOOKS);
  assert.equal(authors.length, SAMPLE_FIXTURE_BOOKS.length);
  const sortedCopy = [...authors].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(authors, sortedCopy);
});

test('getRelatedBooks excludes current book and returns complementary titles', () => {
  const techBook = SAMPLE_FIXTURE_BOOKS.find((b) => b.category === 'Technology')!;
  const related = getRelatedBooks(SAMPLE_FIXTURE_BOOKS, techBook, 4);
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
    SAMPLE_FIXTURE_BOOKS.slice(0, 2),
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

test('BOOKS_CATALOG starts empty so only admin-added books are shown', () => {
  assert.deepEqual(BOOKS_CATALOG, []);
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

test('stripLegacyDummyBooks removes legacy dummy records by id, slug, ISBN, or cover path while preserving admin-added books', () => {
  assert.equal(LEGACY_DUMMY_BOOK_IDS.size, 8);
  assert.equal(isLegacyDummyBook({ id: 'bk-01' }), true);
  assert.equal(isLegacyDummyBook({ id: 'custom-copy', slug: 'lanterns-on-the-hooghly' }), true);
  assert.equal(isLegacyDummyBook({ id: 'custom-copy', isbn: '978-81-94820-89-3' }), true);
  assert.equal(
    isLegacyDummyBook({
      id: 'custom-copy',
      coverImage: '/src/assets/images/cover_history_empires_1795251387144.jpg',
    }),
    true,
  );
  assert.equal(isLegacyDummyBook(SAMPLE_FIXTURE_BOOKS[0]), false);

  const mixed = [
    { ...SAMPLE_FIXTURE_BOOKS[0], id: 'bk-01' },
    { ...SAMPLE_FIXTURE_BOOKS[1], id: 'reimported-slug', slug: 'stone-and-monsoon' },
    { ...SAMPLE_FIXTURE_BOOKS[2], id: 'reimported-isbn', isbn: '978-81-94820-11-4' },
    SAMPLE_FIXTURE_BOOKS[0],
  ];
  const cleaned = stripLegacyDummyBooks(mixed);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].id, 'bk-adm-01');
  assert.equal(cleaned[0].title, 'Bengal Philosophy Reader');
});

test('chunkArray splits Firestore batch operations safely under the chunk limit', () => {
  assert.deepEqual(chunkArray([], 400), []);
  assert.deepEqual(chunkArray([1, 2, 3], 0), []);
  assert.deepEqual(chunkArray([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

