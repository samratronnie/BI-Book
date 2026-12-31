import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FolderKanban,
  ImagePlus,
  MailCheck,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ActiveSession, Book, ContactNumber, SiteContactInfo } from '../types';
import {
  compressBookPhotoToDataUrl,
  enforcePhotoSlotLimit,
  getBookPhotos,
  MAX_BOOK_PHOTOS,
  validatePhotoFile,
} from '../utils/bookMedia';
import {
  formatParagraphs,
  formatPrice,
  parseChapters,
  parseParagraphs,
  slugifyId,
} from '../utils/catalog';
import {
  FIELD_LIMITS,
  validateBookEditor,
  validateCategoryName,
  validateContactNumber,
  validateSiteContactDetails,
  type BookEditorField,
} from '../utils/validation';

export type AdminSectionTab = 'categories' | 'contact' | 'books';

export interface AdminActionResult {
  ok: boolean;
  message: string;
  cloudWarning?: string;
}

interface AdminPanelProps {
  categories: string[];
  contactInfo: SiteContactInfo;
  books: Book[];
  session: ActiveSession | null;
  onBackToStorefront: () => void;
  onNavigateSignIn: () => void;
  onPreviewBook: (book: Book) => void;
  onAddCategory: (name: string) => Promise<AdminActionResult>;
  onRemoveCategory: (category: string, replacementCategory?: string) => Promise<AdminActionResult>;
  onAddContactNumber: (label: string, phone: string) => Promise<AdminActionResult>;
  onRemoveContactNumber: (id: string) => Promise<AdminActionResult>;
  onUpdateContactDetails: (officeLocation: string, email: string) => Promise<AdminActionResult>;
  onSaveBook: (book: Book, isNew: boolean) => Promise<AdminActionResult>;
  onDeleteBook: (bookId: string) => Promise<AdminActionResult>;
  onDeleteAllBooks?: (bookIds: string[]) => Promise<AdminActionResult>;
  onSyncAllToFirestore?: () => Promise<AdminActionResult>;
  onResendVerification?: () => Promise<{ ok: boolean; error?: string }>;
  onRefreshVerification?: () => Promise<{ ok: boolean; verified?: boolean; error?: string }>;
  onResetDefaults: () => void;
}

interface BookDraft {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  authorRole: string;
  authorBio: string;
  category: string;
  price: string;
  publisher: string;
  releaseDate: string;
  isbn: string;
  pages: string;
  format: string;
  language: string;
  coverImage: string;
  galleryImages: string[];
  shortDescription: string;
  fullDescriptionText: string;
  chaptersText: string;
}

function bookToDraft(book: Book): BookDraft {
  const photos = getBookPhotos(book);
  return {
    id: book.id,
    slug: book.slug,
    title: book.title,
    subtitle: book.subtitle,
    author: book.author,
    authorRole: book.authorRole,
    authorBio: book.authorBio,
    category: book.category,
    price: String(book.price),
    publisher: book.publisher,
    releaseDate: book.releaseDate,
    isbn: book.isbn,
    pages: String(book.pages),
    format: book.format,
    language: book.language,
    coverImage: photos[0] ?? book.coverImage,
    galleryImages: photos,
    shortDescription: book.shortDescription,
    fullDescriptionText: formatParagraphs(book.fullDescription),
    chaptersText: book.chapters.join('\n'),
  };
}

function createEmptyBookDraft(defaultCategory: string): BookDraft {
  return {
    id: `bk-${Date.now().toString(36)}`,
    slug: '',
    title: '',
    subtitle: '',
    author: '',
    authorRole: 'Author & Researcher',
    authorBio: '',
    category: defaultCategory,
    price: '549',
    publisher: 'BI Books Publisher',
    releaseDate: new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    isbn: '978-81-94820-90-9',
    pages: '280',
    format: 'Hardcover & E-Book',
    language: 'English',
    coverImage: '',
    galleryImages: [],
    shortDescription: '',
    fullDescriptionText: '',
    chaptersText: '',
  };
}

export function AdminPanel({
  categories,
  contactInfo,
  books,
  session,
  onBackToStorefront,
  onNavigateSignIn,
  onPreviewBook,
  onAddCategory,
  onRemoveCategory,
  onAddContactNumber,
  onRemoveContactNumber,
  onUpdateContactDetails,
  onSaveBook,
  onDeleteBook,
  onDeleteAllBooks,
  onSyncAllToFirestore,
  onResendVerification,
  onRefreshVerification,
  onResetDefaults,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminSectionTab>('categories');
  const [statusNotice, setStatusNotice] = useState<{
    message: string;
    cloudWarning?: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'refresh' | null>(null);

  // --- Categories state ---
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [categorySubmitting, setCategorySubmitting] = useState(false);
  const [pendingRemoveCategory, setPendingRemoveCategory] = useState<string | null>(null);
  const [replacementCategory, setReplacementCategory] = useState<string>('');

  // --- Contact Us Numbers & Details state ---
  const [newPhoneLabel, setNewPhoneLabel] = useState('');
  const [newPhoneValue, setNewPhoneValue] = useState('');
  const [phoneErrors, setPhoneErrors] = useState<Partial<Record<'label' | 'phone', string>>>({});
  const [phoneSubmitting, setPhoneSubmitting] = useState(false);

  const [officeLocation, setOfficeLocation] = useState(contactInfo.officeLocation);
  const [contactEmail, setContactEmail] = useState(contactInfo.email);
  const [contactDetailsErrors, setContactDetailsErrors] = useState<
    Partial<Record<'officeLocation' | 'email', string>>
  >({});
  const [detailsSubmitting, setDetailsSubmitting] = useState(false);

  useEffect(() => {
    setOfficeLocation(contactInfo.officeLocation);
    setContactEmail(contactInfo.email);
  }, [contactInfo.officeLocation, contactInfo.email]);

  // --- Book Descriptions & Catalog state ---
  const [bookSearch, setBookSearch] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string | 'new'>(books[0]?.id ?? 'new');
  const [bookDraft, setBookDraft] = useState<BookDraft>(() =>
    books[0] ? bookToDraft(books[0]) : createEmptyBookDraft(categories[0] ?? 'Fiction'),
  );
  const [bookErrors, setBookErrors] = useState<Partial<Record<BookEditorField, string>>>({});
  const [bookSubmitting, setBookSubmitting] = useState(false);
  const [confirmingDeleteBook, setConfirmingDeleteBook] = useState(false);
  const [confirmingDeleteAllBooks, setConfirmingDeleteAllBooks] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const selectedBookObj = useMemo(
    () => (selectedBookId === 'new' ? null : books.find((b) => b.id === selectedBookId) ?? null),
    [books, selectedBookId],
  );

  // Keep book editor synced if the selected book was deleted or externally updated
  useEffect(() => {
    if (selectedBookId === 'new') return;
    const match = books.find((b) => b.id === selectedBookId);
    if (match) {
      setBookDraft(bookToDraft(match));
    } else if (books[0]) {
      setSelectedBookId(books[0].id);
      setBookDraft(bookToDraft(books[0]));
    } else {
      setSelectedBookId('new');
      setBookDraft(createEmptyBookDraft(categories[0] ?? 'Fiction'));
    }
  }, [selectedBookId, books, categories]);

  const booksCountByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const book of books) {
      counts[book.category] = (counts[book.category] ?? 0) + 1;
    }
    return counts;
  }, [books]);

  const filteredAdminBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q),
    );
  }, [books, bookSearch]);

  const handleSelectBookToEdit = (book: Book) => {
    setSelectedBookId(book.id);
    setBookDraft(bookToDraft(book));
    setBookErrors({});
    setPhotoError(null);
    setConfirmingDeleteBook(false);
    setStatusNotice(null);
  };

  const handleStartNewBook = () => {
    setSelectedBookId('new');
    setBookDraft(createEmptyBookDraft(categories[0] ?? 'Fiction'));
    setBookErrors({});
    setPhotoError(null);
    setConfirmingDeleteBook(false);
    setStatusNotice(null);
  };

  const handleBookPhotoFilesChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    if (fileList.length === 0) return;

    setPhotoError(null);
    const currentPhotos = bookDraft.galleryImages.slice(0, MAX_BOOK_PHOTOS);
    const limitCheck = enforcePhotoSlotLimit(currentPhotos.length, fileList.length);
    if (limitCheck.allowed === 0) {
      setPhotoError(limitCheck.error ?? `Only ${MAX_BOOK_PHOTOS} photos are permitted per book.`);
      return;
    }

    const filesToProcess = fileList.slice(0, limitCheck.allowed);
    const errors: string[] = [];
    if (limitCheck.error) {
      errors.push(limitCheck.error);
    }

    setPhotoUploading(true);
    const uploaded: string[] = [];
    for (const file of filesToProcess) {
      const check = validatePhotoFile(file);
      if (!check.ok) {
        errors.push(`${file.name}: ${check.error}`);
        continue;
      }
      try {
        const compressed = await compressBookPhotoToDataUrl(file);
        uploaded.push(compressed);
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : 'Unable to process photo.'}`,
        );
      }
    }
    setPhotoUploading(false);

    if (uploaded.length > 0) {
      setBookDraft((prev) => {
        const nextPhotos = [...prev.galleryImages, ...uploaded].slice(0, MAX_BOOK_PHOTOS);
        return {
          ...prev,
          galleryImages: nextPhotos,
          coverImage: nextPhotos[0] ?? '',
        };
      });
    }
    if (errors.length > 0) {
      setPhotoError(errors.join(' '));
    }
  };

  const handleRemoveBookPhoto = (index: number) => {
    setPhotoError(null);
    setBookDraft((prev) => {
      const nextPhotos = prev.galleryImages.filter((_, idx) => idx !== index);
      return {
        ...prev,
        galleryImages: nextPhotos,
        coverImage: nextPhotos[0] ?? '',
      };
    });
  };

  const handlePromotePhotoToCover = (index: number) => {
    if (index <= 0) return;
    setBookDraft((prev) => {
      const selected = prev.galleryImages[index];
      if (!selected) return prev;
      const others = prev.galleryImages.filter((_, idx) => idx !== index);
      const nextPhotos = [selected, ...others].slice(0, MAX_BOOK_PHOTOS);
      return {
        ...prev,
        galleryImages: nextPhotos,
        coverImage: nextPhotos[0] ?? '',
      };
    });
  };

  // --- Handlers: Categories ---
  const handleAddCategorySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusNotice(null);
    const validation = validateCategoryName(newCategoryName, categories);
    if (!validation.valid) {
      setCategoryError(validation.errors.name ?? 'Invalid category name.');
      return;
    }
    setCategoryError(null);
    setCategorySubmitting(true);
    const result = await onAddCategory(newCategoryName.trim());
    setCategorySubmitting(false);
    if (result.ok) {
      setNewCategoryName('');
      setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
    } else {
      setCategoryError(result.message);
    }
  };

  const handleRequestRemoveCategory = async (categoryName: string) => {
    setStatusNotice(null);
    const assignedCount = booksCountByCategory[categoryName] ?? 0;
    const otherCategories = categories.filter((c) => c !== categoryName);
    if (otherCategories.length === 0) return;

    if (assignedCount > 0) {
      setPendingRemoveCategory(categoryName);
      setReplacementCategory(otherCategories[0]);
      return;
    }

    const result = await onRemoveCategory(categoryName);
    setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
  };

  const handleConfirmRemoveCategory = async () => {
    if (!pendingRemoveCategory) return;
    const result = await onRemoveCategory(pendingRemoveCategory, replacementCategory);
    setPendingRemoveCategory(null);
    setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
  };

  // --- Handlers: Contact Numbers & Details ---
  const handleAddPhoneSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusNotice(null);
    const validation = validateContactNumber({ label: newPhoneLabel, phone: newPhoneValue });
    if (!validation.valid) {
      setPhoneErrors(validation.errors);
      return;
    }
    setPhoneErrors({});
    setPhoneSubmitting(true);
    const result = await onAddContactNumber(newPhoneLabel.trim(), newPhoneValue.trim());
    setPhoneSubmitting(false);
    if (result.ok) {
      setNewPhoneLabel('');
      setNewPhoneValue('');
      setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
    }
  };

  const handleRemovePhone = async (entry: ContactNumber) => {
    setStatusNotice(null);
    const result = await onRemoveContactNumber(entry.id);
    setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
  };

  const handleSaveContactDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusNotice(null);
    const validation = validateSiteContactDetails({
      officeLocation,
      email: contactEmail,
    });
    if (!validation.valid) {
      setContactDetailsErrors(validation.errors);
      return;
    }
    setContactDetailsErrors({});
    setDetailsSubmitting(true);
    const result = await onUpdateContactDetails(officeLocation.trim(), contactEmail.trim());
    setDetailsSubmitting(false);
    if (result.ok) {
      setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
    }
  };

  // --- Handlers: Books ---
  const handleSaveBookSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusNotice(null);

    const parsedPrice = Number(bookDraft.price);
    const parsedPages = Number(bookDraft.pages);

    const validation = validateBookEditor({
      title: bookDraft.title,
      author: bookDraft.author,
      category: bookDraft.category,
      price: parsedPrice,
      isbn: bookDraft.isbn,
      releaseDate: bookDraft.releaseDate,
      publisher: bookDraft.publisher,
      pages: parsedPages,
      shortDescription: bookDraft.shortDescription,
      fullDescriptionText: bookDraft.fullDescriptionText,
    });

    if (!validation.valid) {
      setBookErrors(validation.errors);
      return;
    }

    setBookErrors({});
    setBookSubmitting(true);

    const isNew = selectedBookId === 'new';
    const existingBook = selectedBookObj;
    const computedSlug = isNew
      ? slugifyId(bookDraft.title, 'book')
      : existingBook?.slug || slugifyId(bookDraft.title, 'book');

    const updatedBook: Book = {
      id: isNew ? `bk-${Date.now().toString(36)}` : bookDraft.id,
      slug: computedSlug,
      title: bookDraft.title.trim(),
      subtitle: bookDraft.subtitle.trim() || `${bookDraft.category} Edition`,
      author: bookDraft.author.trim(),
      authorRole: bookDraft.authorRole.trim() || 'BI Books Publisher Author',
      authorBio:
        bookDraft.authorBio.trim() ||
        `${bookDraft.author.trim()} publishes with ${bookDraft.publisher.trim()}.`,
      category: bookDraft.category.trim(),
      price: Math.round(parsedPrice),
      rating: existingBook?.rating ?? 5,
      reviewCount: existingBook?.reviewCount ?? 0,
      publisher: bookDraft.publisher.trim(),
      releaseDate: bookDraft.releaseDate.trim(),
      isbn: bookDraft.isbn.trim(),
      pages: Math.round(parsedPages),
      format: bookDraft.format.trim() || 'Hardcover & E-Book',
      language: bookDraft.language.trim() || 'English',
      coverImage: bookDraft.galleryImages[0] ?? bookDraft.coverImage.trim(),
      galleryImages: bookDraft.galleryImages.slice(0, MAX_BOOK_PHOTOS),
      shortDescription: bookDraft.shortDescription.trim(),
      fullDescription: parseParagraphs(
        bookDraft.fullDescriptionText,
        FIELD_LIMITS.fullDescriptionMaxItems,
      ),
      chapters: parseChapters(bookDraft.chaptersText, FIELD_LIMITS.chaptersMaxItems),
      reviews: existingBook?.reviews ?? [],
    };

    const result = await onSaveBook(updatedBook, isNew);
    setBookSubmitting(false);

    if (result.ok) {
      setSelectedBookId(updatedBook.id);
      setBookDraft(bookToDraft(updatedBook));
      setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
    }
  };

  const handleConfirmDeleteBook = async () => {
    if (!selectedBookObj) return;
    setBookSubmitting(true);
    const result = await onDeleteBook(selectedBookObj.id);
    setBookSubmitting(false);
    setConfirmingDeleteBook(false);
    if (result.ok) {
      const remaining = books.filter((b) => b.id !== selectedBookObj.id);
      if (remaining[0]) {
        setSelectedBookId(remaining[0].id);
        setBookDraft(bookToDraft(remaining[0]));
      } else {
        handleStartNewBook();
      }
      setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
    }
  };

  const handleConfirmDeleteAllBooks = async () => {
    if (!onDeleteAllBooks || books.length === 0) return;
    setBookSubmitting(true);
    const result = await onDeleteAllBooks(books.map((b) => b.id));
    setBookSubmitting(false);
    setConfirmingDeleteAllBooks(false);
    if (result.ok) {
      setSelectedBookId('new');
      setBookDraft(createEmptyBookDraft(categories[0] ?? 'Fiction'));
      setBookErrors({});
      setPhotoError(null);
      setConfirmingDeleteBook(false);
      setStatusNotice({ message: result.message, cloudWarning: result.cloudWarning });
    }
  };

  const activeSectionLabel =
    activeTab === 'categories'
      ? 'Categories'
      : activeTab === 'contact'
        ? 'Contact Us Numbers'
        : 'Books & Publish';

  return (
    <section aria-label="BI Book Admin Console" className="min-h-[calc(100vh-4rem)] bg-slate-50">
      {/* Workspace Top Bar (Breadcrumb + Storefront Action) */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-xs font-medium text-slate-500">
              BI Book <span aria-hidden="true" className="mx-1.5">/</span> Admin Console{' '}
              <span aria-hidden="true" className="mx-1.5">/</span>{' '}
              <span className="text-slate-900">{activeSectionLabel}</span>
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-slate-900">
              Publisher Administration
            </h1>
          </div>

          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-[#0F172A] hover:text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Storefront
          </button>
        </div>
      </div>

      {/* Main Workspace Canvas: Sidebar + Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Navigation Sidebar */}
          <aside className="flex flex-col gap-4 lg:col-span-3">
            <nav
              aria-label="Admin sections"
              className="rounded-lg border border-slate-200 bg-white p-2 sm:p-3"
            >
              <div className="grid grid-cols-3 gap-1.5 lg:flex lg:flex-col lg:gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('categories');
                    setStatusNotice(null);
                  }}
                  aria-current={activeTab === 'categories' ? 'page' : undefined}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:text-sm lg:justify-between lg:px-3.5 ${
                    activeTab === 'categories'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 lg:gap-2.5">
                    <FolderKanban className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
                    Categories
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeTab === 'categories' ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {categories.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('contact');
                    setStatusNotice(null);
                  }}
                  aria-current={activeTab === 'contact' ? 'page' : undefined}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:text-sm lg:justify-between lg:px-3.5 ${
                    activeTab === 'contact'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 lg:gap-2.5">
                    <Phone className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
                    <span className="lg:hidden">Contact</span>
                    <span className="hidden lg:inline">Contact Us Numbers</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeTab === 'contact' ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {contactInfo.phoneNumbers.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('books');
                    setStatusNotice(null);
                  }}
                  aria-current={activeTab === 'books' ? 'page' : undefined}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:text-sm lg:justify-between lg:px-3.5 ${
                    activeTab === 'books'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 lg:gap-2.5">
                    <BookOpen className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
                    <span className="lg:hidden">Books</span>
                    <span className="hidden lg:inline">Books &amp; Publish</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeTab === 'books' ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {books.length}
                  </span>
                </button>
              </div>
            </nav>

            {/* Sync & Maintenance Utility Block (Desktop sidebar; rendered below content on mobile) */}
            <div className="hidden rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600 lg:block">
              <p className="font-semibold text-slate-900">Firebase Sync</p>
              {session ? (
                <>
                  <p className="mt-1.5 leading-relaxed">
                    Signed in as <span className="font-medium text-slate-900">{session.email}</span>
                    .
                  </p>
                  {session.emailVerified ? (
                    <>
                      <p className="mt-1 font-medium text-emerald-700">
                        Email verified · Firestore live sync enabled
                      </p>
                      {onSyncAllToFirestore && (
                        <button
                          type="button"
                          disabled={syncingAll}
                          onClick={async () => {
                            setSyncingAll(true);
                            const res = await onSyncAllToFirestore();
                            setSyncingAll(false);
                            setStatusNotice({
                              message: res.message,
                              cloudWarning: res.cloudWarning,
                            });
                          }}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                        >
                          <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                          {syncingAll ? 'Syncing to Firestore...' : 'Sync All Data to Firestore'}
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="mt-2.5 space-y-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
                      <p className="flex items-start gap-1.5 leading-relaxed">
                        <MailCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-800" aria-hidden="true" />
                        Verify your email to allow Firestore admin writes.
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {onResendVerification && (
                          <button
                            type="button"
                            disabled={verifyBusy !== null}
                            onClick={async () => {
                              setVerifyBusy('resend');
                              const res = await onResendVerification();
                              setVerifyBusy(null);
                              setStatusNotice({
                                message: res.ok
                                  ? `Verification email sent to ${session.email}.`
                                  : res.error ?? 'Could not send verification email.',
                              });
                            }}
                            className="w-full rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
                          >
                            {verifyBusy === 'resend' ? 'Sending...' : 'Resend Verification Email'}
                          </button>
                        )}
                        {onRefreshVerification && (
                          <button
                            type="button"
                            disabled={verifyBusy !== null}
                            onClick={async () => {
                              setVerifyBusy('refresh');
                              const res = await onRefreshVerification();
                              setVerifyBusy(null);
                              setStatusNotice({
                                message: res.verified
                                  ? 'Email verified! Firestore sync is now active.'
                                  : res.error ??
                                    'Still awaiting verification. Click the inbox link, then refresh again.',
                              });
                            }}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            {verifyBusy === 'refresh' ? 'Checking...' : 'Refresh Status'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="mt-1.5 leading-relaxed">
                    Sign in with your authorized admin account to sync to Firebase Firestore.
                  </p>
                  <button
                    type="button"
                    onClick={onNavigateSignIn}
                    className="mt-3 inline-flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F172A] hover:text-[#0F172A]"
                  >
                    Sign In for Firebase Sync
                  </button>
                </>
              )}

              <div className="mt-4 border-t border-slate-200 pt-4">
                {!confirmingReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore default publisher data
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="font-medium text-slate-800">
                      Reset categories and contact info to defaults? This clears the catalog without
                      adding dummy books.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetDefaults();
                          setConfirmingReset(false);
                          setStatusNotice({
                            message: 'Restored default categories and contact info.',
                          });
                        }}
                        className="rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingReset(false)}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* Main Admin Viewport */}
          <div className="lg:col-span-9">
            {statusNotice && (
              <div
                role="status"
                className="mb-6 flex flex-col gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
              >
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>{statusNotice.message}</span>
                </div>
                {statusNotice.cloudWarning && (
                  <p className="pl-6 text-xs text-amber-800">{statusNotice.cloudWarning}</p>
                )}
              </div>
            )}

            {/* TAB 1: CATEGORIES */}
            {activeTab === 'categories' && (
              <div className="rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-6 py-5">
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Manage Book Categories
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Add or remove subject categories shown in the storefront search filters and book
                    catalog.
                  </p>
                </div>

                {/* Add Category Form */}
                <form
                  onSubmit={handleAddCategorySubmit}
                  noValidate
                  className="border-b border-slate-200 bg-slate-50/70 px-6 py-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label
                        htmlFor="admin-new-category"
                        className="block text-sm font-medium text-slate-800"
                      >
                        New Category Name
                      </label>
                      <input
                        id="admin-new-category"
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => {
                          setNewCategoryName(e.target.value);
                          if (categoryError) setCategoryError(null);
                        }}
                        placeholder="e.g., Philosophy, Biography, Poetry"
                        maxLength={FIELD_LIMITS.categoryNameMax}
                        className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={categorySubmitting}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#D4A017] px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {categorySubmitting ? 'Adding...' : 'Add Category'}
                    </button>
                  </div>
                  {categoryError && <p className="mt-2 text-xs text-red-700">{categoryError}</p>}
                </form>

                {/* Inline Reassignment Confirmation if Category Has Assigned Books */}
                {pendingRemoveCategory && (
                  <div className="border-b border-amber-200 bg-amber-50 px-6 py-4">
                    <p className="text-sm font-medium text-slate-900">
                      Reassign books before removing &ldquo;{pendingRemoveCategory}&rdquo;
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {booksCountByCategory[pendingRemoveCategory] ?? 0} book(s) currently belong to
                      this category. Choose a replacement category to keep all catalog listings
                      valid.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label htmlFor="admin-reassign-category" className="sr-only">
                        Replacement Category
                      </label>
                      <select
                        id="admin-reassign-category"
                        value={replacementCategory}
                        onChange={(e) => setReplacementCategory(e.target.value)}
                        className="h-10 rounded-md border border-slate-300 bg-white pl-3 pr-8 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                      >
                        {categories
                          .filter((c) => c !== pendingRemoveCategory)
                          .map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleConfirmRemoveCategory}
                        className="h-10 rounded-md bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                      >
                        Reassign &amp; Remove Category
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingRemoveCategory(null)}
                        className="h-10 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Categories Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-500">
                        <th className="px-6 py-3">Category</th>
                        <th className="px-6 py-3 text-right">Assigned Books</th>
                        <th className="px-6 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {categories.map((category) => {
                        const assignedCount = booksCountByCategory[category] ?? 0;
                        const cannotDeleteLast = categories.length <= 1;
                        return (
                          <tr key={category} className="hover:bg-slate-50/70">
                            <td className="px-6 py-3.5 font-medium text-slate-900">{category}</td>
                            <td className="px-6 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                              {assignedCount}
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              <button
                                type="button"
                                disabled={cannotDeleteLast}
                                onClick={() => handleRequestRemoveCategory(category)}
                                aria-label={`Remove category ${category}`}
                                title={
                                  cannotDeleteLast
                                    ? 'At least one category is required'
                                    : `Remove ${category}`
                                }
                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: CONTACT US NUMBERS & DETAILS */}
            {activeTab === 'contact' && (
              <div className="space-y-6">
                {/* Contact Numbers Panel */}
                <div className="rounded-lg border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-6 py-5">
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Contact Us Telephone Numbers
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Add or remove public phone lines shown in the Contact Us section on the
                      storefront.
                    </p>
                  </div>

                  {/* Add Number Form */}
                  <form
                    onSubmit={handleAddPhoneSubmit}
                    noValidate
                    className="border-b border-slate-200 bg-slate-50/70 px-6 py-5"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <label
                          htmlFor="admin-phone-label"
                          className="block text-sm font-medium text-slate-800"
                        >
                          Desk / Department Label
                        </label>
                        <input
                          id="admin-phone-label"
                          type="text"
                          value={newPhoneLabel}
                          onChange={(e) => setNewPhoneLabel(e.target.value)}
                          placeholder="e.g., Kolkata Sales Desk"
                          maxLength={FIELD_LIMITS.contactLabelMax}
                          className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                        />
                        {phoneErrors.label && (
                          <p className="mt-1 text-xs text-red-700">{phoneErrors.label}</p>
                        )}
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor="admin-phone-number"
                          className="block text-sm font-medium text-slate-800"
                        >
                          Telephone Number
                        </label>
                        <input
                          id="admin-phone-number"
                          type="tel"
                          value={newPhoneValue}
                          onChange={(e) => setNewPhoneValue(e.target.value)}
                          placeholder="e.g., +91 33 4012 8890"
                          maxLength={FIELD_LIMITS.contactPhoneMax}
                          className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                        />
                        {phoneErrors.phone && (
                          <p className="mt-1 text-xs text-red-700">{phoneErrors.phone}</p>
                        )}
                      </div>

                      <div className="flex items-end sm:col-span-3">
                        <button
                          type="submit"
                          disabled={phoneSubmitting}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#D4A017] px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          {phoneSubmitting ? 'Adding...' : 'Add Number'}
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Phone Numbers List */}
                  {contactInfo.phoneNumbers.length === 0 ? (
                    <div className="px-6 py-10 text-center text-sm text-slate-500">
                      No telephone numbers configured yet. Use the form above to publish a contact
                      number.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-500">
                            <th className="px-6 py-3">Desk Label</th>
                            <th className="px-6 py-3">Telephone Number</th>
                            <th className="px-6 py-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {contactInfo.phoneNumbers.map((entry) => (
                            <tr key={entry.id} className="hover:bg-slate-50/70">
                              <td className="px-6 py-3.5 font-medium text-slate-900">
                                {entry.label}
                              </td>
                              <td className="px-6 py-3.5 font-mono text-sm text-slate-800 tabular-nums">
                                {entry.phone}
                              </td>
                              <td className="px-6 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePhone(entry)}
                                  aria-label={`Remove contact number ${entry.phone}`}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-300 hover:bg-red-50 whitespace-nowrap"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Office Location & Email Settings */}
                <form
                  onSubmit={handleSaveContactDetails}
                  noValidate
                  className="rounded-lg border border-slate-200 bg-white p-6"
                >
                  <h3 className="font-serif text-lg font-semibold text-slate-900">
                    Publishing Office &amp; Email
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Update the public location and email displayed in Contact Us and the site
                    footer.
                  </p>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="admin-office-location"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Publishing Office Location
                      </label>
                      <input
                        id="admin-office-location"
                        type="text"
                        value={officeLocation}
                        onChange={(e) => setOfficeLocation(e.target.value)}
                        maxLength={FIELD_LIMITS.officeLocationMax}
                        className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                      {contactDetailsErrors.officeLocation && (
                        <p className="mt-1 text-xs text-red-700">
                          {contactDetailsErrors.officeLocation}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="admin-contact-email"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Contact Email Address
                      </label>
                      <input
                        id="admin-contact-email"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        maxLength={FIELD_LIMITS.emailMax}
                        className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                      {contactDetailsErrors.email && (
                        <p className="mt-1 text-xs text-red-700">{contactDetailsErrors.email}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5">
                    <button
                      type="submit"
                      disabled={detailsSubmitting}
                      className="h-11 rounded-md bg-[#0F172A] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                    >
                      {detailsSubmitting ? 'Saving...' : 'Save Contact Details'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 3: BOOK DESCRIPTIONS & CATALOG */}
            {activeTab === 'books' && (
              <div className="rounded-lg border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-5">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Add &amp; Publish Books
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Publish new titles or edit existing book details, short descriptions, and up
                      to 2 uploaded photos.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onDeleteAllBooks && books.length > 0 && (
                      !confirmingDeleteAllBooks ? (
                        <button
                          type="button"
                          disabled={bookSubmitting}
                          onClick={() => setConfirmingDeleteAllBooks(true)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-700 transition-colors hover:border-red-300 hover:bg-red-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove All Books ({books.length})
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={bookSubmitting}
                            onClick={handleConfirmDeleteAllBooks}
                            className="h-10 rounded-md bg-red-700 px-3.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 whitespace-nowrap"
                          >
                            {bookSubmitting ? 'Removing...' : `Confirm Remove (${books.length})`}
                          </button>
                          <button
                            type="button"
                            disabled={bookSubmitting}
                            onClick={() => setConfirmingDeleteAllBooks(false)}
                            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      )
                    )}
                    <button
                      type="button"
                      onClick={handleStartNewBook}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-[#D4A017] px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add New Book
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                  {/* Left Book Selector Column */}
                  <div className="p-4 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <label htmlFor="admin-book-filter" className="sr-only">
                        Filter catalog books
                      </label>
                      <input
                        id="admin-book-filter"
                        type="search"
                        value={bookSearch}
                        onChange={(e) => setBookSearch(e.target.value)}
                        placeholder="Filter books..."
                        className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none"
                      />
                    </div>

                    <div
                      role="list"
                      aria-label="Catalog books"
                      className="mt-3 max-h-[560px] space-y-1 overflow-y-auto"
                    >
                      {filteredAdminBooks.length === 0 ? (
                        <p className="px-3 py-6 text-center text-xs text-slate-500">
                          {books.length === 0
                            ? 'No books published yet. Fill the form to publish your first book.'
                            : `No books match "${bookSearch}".`}
                        </p>
                      ) : (
                        filteredAdminBooks.map((book) => {
                          const isSelected = selectedBookId === book.id;
                          return (
                            <button
                              key={book.id}
                              type="button"
                              onClick={() => handleSelectBookToEdit(book)}
                              aria-label={`Edit ${book.title}`}
                              className={`block w-full rounded-md px-3 py-2.5 text-left transition-colors ${
                                isSelected
                                  ? 'bg-[#0F172A] text-white'
                                  : 'bg-white text-slate-800 hover:bg-slate-100'
                              }`}
                            >
                              <p className="truncate text-sm font-semibold">{book.title}</p>
                              <p
                                className={`mt-0.5 truncate text-xs ${
                                  isSelected ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                {book.category}{' '}
                                <span aria-hidden="true" className="mx-1">
                                  ·
                                </span>{' '}
                                {book.author}{' '}
                                <span aria-hidden="true" className="mx-1">
                                  ·
                                </span>{' '}
                                <span className="font-mono tabular-nums">
                                  {formatPrice(book.price)}
                                </span>
                              </p>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right Book Description Editor Column */}
                  <div className="p-6 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                      <div>
                        <p className="text-xs font-medium text-amber-700">
                          {selectedBookId === 'new' ? 'New Catalog Entry' : 'Editing Catalog Book'}
                        </p>
                        <h3 className="font-serif text-lg font-semibold text-slate-900">
                          {selectedBookId === 'new'
                            ? bookDraft.title.trim() || 'Untitled Book'
                            : bookDraft.title}
                        </h3>
                      </div>

                      {selectedBookObj && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onPreviewBook(selectedBookObj)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:border-[#0F172A] hover:text-[#0F172A] whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Preview Book Page
                          </button>

                          {!confirmingDeleteBook ? (
                            <button
                              type="button"
                              onClick={() => setConfirmingDeleteBook(true)}
                              aria-label={`Delete ${selectedBookObj.title}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-red-700 hover:border-red-300 hover:bg-red-50 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={handleConfirmDeleteBook}
                                className="h-9 rounded-md bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingDeleteBook(false)}
                                className="h-9 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <form onSubmit={handleSaveBookSubmit} noValidate className="mt-5 space-y-5">
                      {/* Book Photos Upload (Strictly max 2 photos permitted) */}
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              Book Photos (Max 2 Permitted)
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Upload JPG, PNG, or WebP images. Photo 1 appears as the main front
                              cover across the storefront.
                            </p>
                          </div>
                          <span
                            data-testid="book-photo-count"
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              bookDraft.galleryImages.length >= MAX_BOOK_PHOTOS
                                ? 'text-amber-800'
                                : 'text-slate-600'
                            }`}
                          >
                            {bookDraft.galleryImages.length} / {MAX_BOOK_PHOTOS} photos
                          </span>
                        </div>

                        <input
                          ref={photoInputRef}
                          id="admin-book-photos-input"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          onChange={handleBookPhotoFilesChange}
                          className="sr-only"
                        />

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {[0, 1].map((slotIndex) => {
                            const photoSrc = bookDraft.galleryImages[slotIndex];
                            const slotLabel =
                              slotIndex === 0 ? 'Photo 1 · Front Cover' : 'Photo 2 · Back / Preview';
                            if (photoSrc) {
                              return (
                                <div
                                  key={`photo-slot-${slotIndex}`}
                                  className="flex items-start gap-3 rounded-md border border-slate-200 bg-white p-3"
                                >
                                  <div className="aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-sm border border-slate-200 bg-slate-100">
                                    <img
                                      src={photoSrc}
                                      alt={`${bookDraft.title || 'Book'} ${slotLabel}`}
                                      className="h-full w-full object-cover"
                                    />
                                  </div>
                                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                                    <p className="text-xs font-semibold text-slate-900">
                                      {slotLabel}
                                    </p>
                                    {slotIndex === 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handlePromotePhotoToCover(slotIndex)}
                                        className="inline-flex w-fit items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#0F172A] hover:text-[#0F172A]"
                                      >
                                        <Star className="h-3 w-3" aria-hidden="true" />
                                        Set as Cover
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveBookPhoto(slotIndex)}
                                      aria-label={`Remove photo ${slotIndex + 1}`}
                                      className="inline-flex w-fit items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <button
                                key={`photo-empty-${slotIndex}`}
                                type="button"
                                disabled={photoUploading}
                                onClick={() => photoInputRef.current?.click()}
                                className="flex min-h-[116px] flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-white px-4 py-4 text-center text-xs text-slate-600 transition-colors hover:border-[#0F172A] hover:text-[#0F172A] disabled:opacity-60"
                              >
                                <ImagePlus className="h-5 w-5 text-slate-400" aria-hidden="true" />
                                <span className="font-semibold text-slate-800">{slotLabel}</span>
                                <span>
                                  {photoUploading ? 'Processing photo...' : 'Click to upload image'}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={
                              photoUploading || bookDraft.galleryImages.length >= MAX_BOOK_PHOTOS
                            }
                            onClick={() => photoInputRef.current?.click()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                          >
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            {bookDraft.galleryImages.length >= MAX_BOOK_PHOTOS
                              ? '2 Photo Limit Reached'
                              : photoUploading
                                ? 'Uploading...'
                                : 'Upload Photo'}
                          </button>
                          <p className="text-[11px] text-slate-500">
                            Automatically resized &amp; compressed for fast loading and Firestore
                            sync.
                          </p>
                        </div>

                        {photoError && (
                          <p role="alert" className="mt-2.5 text-xs font-medium text-red-700">
                            {photoError}
                          </p>
                        )}
                      </div>

                      {/* Prominent Description Fields */}
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <label
                            htmlFor="admin-book-short-desc"
                            className="block text-sm font-medium text-slate-800"
                          >
                            Short Description
                          </label>
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {bookDraft.shortDescription.length}/{FIELD_LIMITS.shortDescriptionMax}
                          </span>
                        </div>
                        <textarea
                          id="admin-book-short-desc"
                          rows={3}
                          value={bookDraft.shortDescription}
                          onChange={(e) =>
                            setBookDraft((prev) => ({ ...prev, shortDescription: e.target.value }))
                          }
                          placeholder="Concise overview shown beside the cover on the Book Description page."
                          maxLength={FIELD_LIMITS.shortDescriptionMax}
                          className="mt-1.5 w-full rounded-md border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                        />
                        {bookErrors.shortDescription && (
                          <p className="mt-1 text-xs text-red-700">{bookErrors.shortDescription}</p>
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="admin-book-full-desc"
                            className="block text-sm font-medium text-slate-800"
                          >
                            Full Book Description (Overview Paragraphs)
                          </label>
                          {bookDraft.shortDescription.trim().length >=
                            FIELD_LIMITS.fullDescriptionParagraphMin &&
                            !bookDraft.fullDescriptionText.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  setBookDraft((prev) => ({
                                    ...prev,
                                    fullDescriptionText: prev.shortDescription.trim(),
                                  }))
                                }
                                className="text-xs font-medium text-amber-800 hover:underline"
                              >
                                Use Short Description
                              </button>
                            )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Separate paragraphs with a blank line. Displayed inside the Description
                          tab.
                        </p>
                        <textarea
                          id="admin-book-full-desc"
                          rows={5}
                          value={bookDraft.fullDescriptionText}
                          onChange={(e) =>
                            setBookDraft((prev) => ({
                              ...prev,
                              fullDescriptionText: e.target.value,
                            }))
                          }
                          placeholder="Write detailed paragraphs describing the book's themes, structure, and edition highlights..."
                          className="mt-1.5 w-full rounded-md border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                        />
                        {bookErrors.fullDescriptionText && (
                          <p className="mt-1 text-xs text-red-700">
                            {bookErrors.fullDescriptionText}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="admin-book-chapters"
                          className="block text-sm font-medium text-slate-800"
                        >
                          Chapters / Inside the Book
                        </label>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Enter one chapter or section heading per line.
                        </p>
                        <textarea
                          id="admin-book-chapters"
                          rows={4}
                          value={bookDraft.chaptersText}
                          onChange={(e) =>
                            setBookDraft((prev) => ({ ...prev, chaptersText: e.target.value }))
                          }
                          placeholder={'Chapter 1 — Introduction\nChapter 2 — Core Concepts'}
                          className="mt-1.5 w-full rounded-md border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                        />
                      </div>

                      {/* Core Book Metadata */}
                      <div className="border-t border-slate-200 pt-5">
                        <p className="text-xs font-semibold text-slate-500">
                          Title, Category &amp; Publication Details
                        </p>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="admin-book-title"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Book Title
                            </label>
                            <input
                              id="admin-book-title"
                              type="text"
                              value={bookDraft.title}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, title: e.target.value }))
                              }
                              maxLength={FIELD_LIMITS.bookTitleMax}
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.title && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.title}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-author"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Author Name
                            </label>
                            <input
                              id="admin-book-author"
                              type="text"
                              value={bookDraft.author}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, author: e.target.value }))
                              }
                              maxLength={FIELD_LIMITS.bookAuthorMax}
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.author && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.author}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-category"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Category
                            </label>
                            <select
                              id="admin-book-category"
                              value={bookDraft.category}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, category: e.target.value }))
                              }
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white pl-3 pr-8 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                            >
                              {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            {bookErrors.category && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.category}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-price"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Price (₹)
                            </label>
                            <input
                              id="admin-book-price"
                              type="number"
                              min={50}
                              max={50000}
                              value={bookDraft.price}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, price: e.target.value }))
                              }
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.price && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.price}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-isbn"
                              className="block text-sm font-medium text-slate-800"
                            >
                              ISBN
                            </label>
                            <input
                              id="admin-book-isbn"
                              type="text"
                              value={bookDraft.isbn}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, isbn: e.target.value }))
                              }
                              maxLength={FIELD_LIMITS.bookIsbnMax}
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.isbn && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.isbn}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-release"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Release Date
                            </label>
                            <input
                              id="admin-book-release"
                              type="text"
                              value={bookDraft.releaseDate}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, releaseDate: e.target.value }))
                              }
                              maxLength={FIELD_LIMITS.bookReleaseDateMax}
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.releaseDate && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.releaseDate}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-publisher"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Publisher
                            </label>
                            <input
                              id="admin-book-publisher"
                              type="text"
                              value={bookDraft.publisher}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, publisher: e.target.value }))
                              }
                              maxLength={FIELD_LIMITS.bookPublisherMax}
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.publisher && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.publisher}</p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="admin-book-pages"
                              className="block text-sm font-medium text-slate-800"
                            >
                              Page Count
                            </label>
                            <input
                              id="admin-book-pages"
                              type="number"
                              min={1}
                              max={5000}
                              value={bookDraft.pages}
                              onChange={(e) =>
                                setBookDraft((prev) => ({ ...prev, pages: e.target.value }))
                              }
                              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-[#0F172A] focus:outline-none"
                            />
                            {bookErrors.pages && (
                              <p className="mt-1 text-xs text-red-700">{bookErrors.pages}</p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-5">
                        <button
                          type="submit"
                          disabled={bookSubmitting}
                          className="h-11 rounded-md bg-[#D4A017] px-6 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                        >
                          {bookSubmitting
                            ? 'Saving...'
                            : selectedBookId === 'new'
                              ? 'Publish New Book'
                              : 'Save Book Changes'}
                        </button>
                        {statusNotice && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {statusNotice.message}
                          </span>
                        )}
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* Mobile Storage & Sync Utility Block (positioned below main management panel) */}
            <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600 lg:hidden">
              <p className="font-semibold text-slate-900">Firebase Sync</p>
              {session ? (
                <>
                  <p className="mt-1.5 leading-relaxed">
                    Signed in as <span className="font-medium text-slate-900">{session.email}</span>
                    .
                  </p>
                  {session.emailVerified ? (
                    <>
                      <p className="mt-1 font-medium text-emerald-700">
                        Email verified · Firestore live sync enabled
                      </p>
                      {onSyncAllToFirestore && (
                        <button
                          type="button"
                          disabled={syncingAll}
                          onClick={async () => {
                            setSyncingAll(true);
                            const res = await onSyncAllToFirestore();
                            setSyncingAll(false);
                            setStatusNotice({
                              message: res.message,
                              cloudWarning: res.cloudWarning,
                            });
                          }}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                          {syncingAll ? 'Syncing to Firestore...' : 'Sync All Data to Firestore'}
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {onResendVerification && (
                        <button
                          type="button"
                          disabled={verifyBusy !== null}
                          onClick={async () => {
                            setVerifyBusy('resend');
                            const res = await onResendVerification();
                            setVerifyBusy(null);
                            setStatusNotice({
                              message: res.ok
                                ? `Verification email sent to ${session.email}.`
                                : res.error ?? 'Could not send verification email.',
                            });
                          }}
                          className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950"
                        >
                          Resend Verification Email
                        </button>
                      )}
                      {onRefreshVerification && (
                        <button
                          type="button"
                          disabled={verifyBusy !== null}
                          onClick={async () => {
                            setVerifyBusy('refresh');
                            const res = await onRefreshVerification();
                            setVerifyBusy(null);
                            setStatusNotice({
                              message: res.verified
                                ? 'Email verified! Firestore sync is now active.'
                                : 'Still awaiting verification. Click the inbox link, then refresh again.',
                            });
                          }}
                          className="rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Refresh Status
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="mt-1.5 leading-relaxed">
                    Sign in with your authorized admin account to sync to Firebase Firestore.
                  </p>
                  <button
                    type="button"
                    onClick={onNavigateSignIn}
                    className="mt-3 inline-flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F172A] hover:text-[#0F172A]"
                  >
                    Sign In for Firebase Sync
                  </button>
                </>
              )}
              <div className="mt-4 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    setStatusNotice({
                      message: 'Restored default categories and contact info.',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore default publisher data
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
