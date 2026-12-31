import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, Lock } from 'lucide-react';
import { auth, formatFirebaseErrorMessage, trackAnalyticsEvent } from './firebase';
import {
  createOrderInFirestore,
  createReviewInFirestore,
  deleteBookInFirestore,
  deleteBooksBatchInFirestore,
  deleteCategoryInFirestore,
  deleteContactNumberInFirestore,
  deleteWishlistBook,
  ensureUserProfileDoc,
  loginWithFirebaseEmail,
  loginWithFirebaseGoogle,
  logoutFromFirebase,
  purgeLegacyDummyBooksInFirestore,
  refreshFirebaseAuthUser,
  registerWithFirebaseEmail,
  saveBookInFirestore,
  saveBooksBatchInFirestore,
  saveCategoryInFirestore,
  saveContactMessageInFirestore,
  saveContactNumberInFirestore,
  saveSiteContactSettingsInFirestore,
  saveWishlistBook,
  sendFirebasePasswordReset,
  sendFirebaseVerificationEmail,
  subscribeCatalogBooks,
  subscribeCategories,
  subscribeContactNumbers,
  subscribePublicReviews,
  subscribeSiteContactSettings,
  subscribeUserOrders,
  subscribeUserWishlist,
  syncAllCategoriesToFirestore,
  syncAllContactNumbersToFirestore,
  syncFullPublisherDataToFirestore,
} from './services/firebaseService';
import {
  BOOK_CATEGORIES,
  DEFAULT_CONTACT_INFO,
  type ActiveSession,
  type Book,
  type BookCategory,
  type BookReview,
  type ContactNumber,
  type ContactSubmission,
  type OrderReceipt,
  type SiteContactInfo,
} from './types';
import {
  calculateRatingSummary,
  filterBooks,
  getRelatedBooks,
  getUniqueAuthors,
  isLegacyDummyBook,
  removeCategoryAndReassign,
  slugifyId,
  stripLegacyDummyBooks,
} from './utils/catalog';
import { isAuthorizedAdminEmail } from './utils/validation';
import { AboutSection } from './components/AboutSection';
import { AdminPanel, type AdminActionResult } from './components/AdminPanel';
import { AuthSection } from './components/AuthSection';
import { BookAuthGate } from './components/BookAuthGate';
import { BookDetailPage } from './components/BookDetailPage';
import { BookSearchSection } from './components/BookSearchSection';
import { CheckoutModal, type OrderSubmitPayload } from './components/CheckoutModal';
import { ContactSection, type ContactSubmitResult } from './components/ContactSection';
import { Footer, type LegalDocType } from './components/Footer';
import { Header, type NavTarget } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LegalModal } from './components/LegalModal';
import { WishlistDrawer } from './components/WishlistDrawer';

const GUEST_STORAGE_KEYS = {
  wishlist: 'bibook_guest_wishlist_v1',
  reviews: 'bibook_guest_reviews_v1',
  orders: 'bibook_guest_orders_v1',
  categories: 'bibook_admin_categories_v1',
  contactInfo: 'bibook_admin_contact_v1',
  catalogBooks: 'bibook_admin_books_v2',
  legacyCatalogBooks: 'bibook_admin_books_v1',
} as const;

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getRouteFromHash(): { view: 'home' | 'book' | 'admin'; slug: string | null } {
  const hash = window.location.hash;
  if (hash === '#admin' || hash.startsWith('#admin/')) {
    return { view: 'admin', slug: null };
  }
  if (hash.startsWith('#book/')) {
    return { view: 'book', slug: decodeURIComponent(hash.slice('#book/'.length)) };
  }
  return { view: 'home', slug: null };
}

export default function App() {
  // Firebase Authentication state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  // Track whether Firestore public CMS collections already hold cloud documents
  const cloudCategoriesInitializedRef = useRef(false);
  const cloudContactsInitializedRef = useRef(false);
  const purgedDummyIdsRef = useRef<Set<string>>(new Set());

  // Admin-managed publisher data (persisted locally + synced with Firebase when authenticated)
  const [categories, setCategories] = useState<string[]>(() => {
    const stored = safeReadStorage<string[]>(GUEST_STORAGE_KEYS.categories, [...BOOK_CATEGORIES]);
    return Array.isArray(stored) && stored.length > 0 ? stored : [...BOOK_CATEGORIES];
  });

  const [contactInfo, setContactInfo] = useState<SiteContactInfo>(() => {
    const stored = safeReadStorage<SiteContactInfo>(
      GUEST_STORAGE_KEYS.contactInfo,
      DEFAULT_CONTACT_INFO,
    );
    if (
      stored &&
      typeof stored.officeLocation === 'string' &&
      typeof stored.email === 'string' &&
      Array.isArray(stored.phoneNumbers)
    ) {
      const migratedEmail =
        stored.email.trim().toLowerCase() === 'contact@bibook.com'
          ? DEFAULT_CONTACT_INFO.email
          : stored.email;
      const migratedPhones = stored.phoneNumbers.map((entry) =>
        entry.phone.trim() === '+91 XXXXX XXXXX'
          ? { ...entry, phone: DEFAULT_CONTACT_INFO.phoneNumbers[0].phone }
          : entry,
      );
      return {
        ...stored,
        email: migratedEmail,
        phoneNumbers: migratedPhones,
      };
    }
    return DEFAULT_CONTACT_INFO;
  });

  const [managedBooks, setManagedBooks] = useState<Book[]>(() => {
    try {
      const rawV2 = window.localStorage.getItem(GUEST_STORAGE_KEYS.catalogBooks);
      if (rawV2 !== null) {
        const parsed = JSON.parse(rawV2) as unknown;
        return Array.isArray(parsed) ? stripLegacyDummyBooks(parsed as Book[]) : [];
      }
      const rawV1 = window.localStorage.getItem(GUEST_STORAGE_KEYS.legacyCatalogBooks);
      if (rawV1 !== null) {
        const parsedV1 = JSON.parse(rawV1) as unknown;
        const cleaned = Array.isArray(parsedV1) ? stripLegacyDummyBooks(parsedV1 as Book[]) : [];
        window.localStorage.setItem(GUEST_STORAGE_KEYS.catalogBooks, JSON.stringify(cleaned));
        window.localStorage.removeItem(GUEST_STORAGE_KEYS.legacyCatalogBooks);
        return cleaned;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  // Guest fallback + Firestore synced slices
  const [guestWishlistIds, setGuestWishlistIds] = useState<string[]>(() =>
    safeReadStorage<string[]>(GUEST_STORAGE_KEYS.wishlist, []),
  );
  const [cloudWishlistIds, setCloudWishlistIds] = useState<string[]>([]);

  const [guestReviewsByBook, setGuestReviewsByBook] = useState<Record<string, BookReview[]>>(() =>
    safeReadStorage<Record<string, BookReview[]>>(GUEST_STORAGE_KEYS.reviews, {}),
  );
  const [cloudReviewsByBook, setCloudReviewsByBook] = useState<Record<string, BookReview[]>>({});

  const [guestOrders, setGuestOrders] = useState<OrderReceipt[]>(() =>
    safeReadStorage<OrderReceipt[]>(GUEST_STORAGE_KEYS.orders, []),
  );
  const [cloudOrders, setCloudOrders] = useState<OrderReceipt[]>([]);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<BookCategory | 'All'>('All');
  const [selectedAuthor, setSelectedAuthor] = useState('All');

  // Navigation & overlays state
  const initialRoute = getRouteFromHash();
  const [selectedBookSlug, setSelectedBookSlug] = useState<string | null>(initialRoute.slug);
  const [adminOpen, setAdminOpen] = useState<boolean>(initialRoute.view === 'admin');
  const [activeNav, setActiveNav] = useState<NavTarget>(
    initialRoute.view === 'admin' ? 'admin' : 'home',
  );
  const [checkoutBook, setCheckoutBook] = useState<Book | null>(null);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  const signUpNameRef = useRef<HTMLInputElement | null>(null);
  const signInEmailRef = useRef<HTMLInputElement | null>(null);
  const pendingBookSlugRef = useRef<string | null>(null);

  // Subscribe to Firebase Auth state & ensure user profile document exists for signed-in users
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (user) {
        void ensureUserProfileDoc(user).catch(() => {
          // Ignore if rules are still propagating
        });
        if (pendingBookSlugRef.current) {
          const slug = pendingBookSlugRef.current;
          pendingBookSlugRef.current = null;
          setAdminOpen(false);
          setSelectedBookSlug(slug);
          window.location.hash = `book/${slug}`;
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Load admin-uploaded books publicly for all visitors (signed up or not)
  useEffect(() => {
    if (!authReady) return;

    const unsubCatalogBooks = subscribeCatalogBooks(
      (cloudBooks) => {
        const dummyIdsToPurge: string[] = [];
        const adminOnlyCloudBooks: Partial<Book>[] = [];

        for (const cb of cloudBooks) {
          if (!cb.id) continue;
          if (isLegacyDummyBook(cb)) {
            if (!purgedDummyIdsRef.current.has(cb.id)) {
              dummyIdsToPurge.push(cb.id);
            }
            continue;
          }
          adminOnlyCloudBooks.push(cb);
        }

        if (
          dummyIdsToPurge.length > 0 &&
          firebaseUser?.emailVerified &&
          isAuthorizedAdminEmail(firebaseUser.email)
        ) {
          for (const id of dummyIdsToPurge) {
            purgedDummyIdsRef.current.add(id);
          }
          void purgeLegacyDummyBooksInFirestore(dummyIdsToPurge).then((ok) => {
            if (!ok) {
              for (const id of dummyIdsToPurge) {
                purgedDummyIdsRef.current.delete(id);
              }
            }
          });
        }

        setManagedBooks((prev) => {
          const prevById = new Map<string, Book>();
          for (const b of prev) prevById.set(b.id, b);

          const nextBooks: Book[] = [];
          for (const cb of adminOnlyCloudBooks) {
            if (!cb.id) continue;
            const existing = prevById.get(cb.id);
            nextBooks.push({
              id: cb.id,
              slug: cb.slug || existing?.slug || slugifyId(cb.title || cb.id, 'book'),
              title: cb.title || existing?.title || 'Untitled',
              subtitle: cb.subtitle ?? existing?.subtitle ?? '',
              author: cb.author || existing?.author || 'BI Books Author',
              authorRole: cb.authorRole ?? existing?.authorRole ?? '',
              authorBio: cb.authorBio ?? existing?.authorBio ?? '',
              category: cb.category || existing?.category || 'Fiction',
              price: cb.price ?? existing?.price ?? 499,
              rating: existing?.rating ?? 4.8,
              reviewCount: existing?.reviewCount ?? 0,
              publisher: cb.publisher || existing?.publisher || 'BI Books Publisher',
              releaseDate: cb.releaseDate || existing?.releaseDate || '',
              isbn: cb.isbn || existing?.isbn || '',
              pages: cb.pages ?? existing?.pages ?? 280,
              format: cb.format || existing?.format || 'Hardcover & E-Book',
              language: cb.language || existing?.language || 'English',
              coverImage: cb.coverImage ?? existing?.coverImage ?? '',
              galleryImages:
                cb.galleryImages && cb.galleryImages.length > 0
                  ? cb.galleryImages
                  : existing?.galleryImages ?? [],
              shortDescription: cb.shortDescription || existing?.shortDescription || '',
              fullDescription:
                cb.fullDescription && cb.fullDescription.length > 0
                  ? cb.fullDescription
                  : existing?.fullDescription ?? [],
              chapters: cb.chapters ?? existing?.chapters ?? [],
              reviews: existing?.reviews ?? [],
            });
          }
          return nextBooks;
        });
      },
      () => {
        // Fallback to local catalog books when rules are pending
      },
    );

    return () => {
      unsubCatalogBooks();
    };
  }, [authReady, firebaseUser]);

  // Attach remaining CMS & review listeners once authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setCloudReviewsByBook({});
      return;
    }

    const unsubReviews = subscribePublicReviews(
      (grouped) => setCloudReviewsByBook(grouped),
      () => {
        // Keep seeded catalog reviews visible if Firestore rules are not yet published
      },
    );

    const unsubCategories = subscribeCategories(
      (cloudCats) => {
        cloudCategoriesInitializedRef.current = cloudCats.length > 0;
        if (cloudCats.length > 0) {
          setCategories(cloudCats.map((c) => c.name));
        }
      },
      () => {
        // Fallback to local categories if rules/collection not initialized
      },
    );

    const unsubContactNumbers = subscribeContactNumbers(
      (cloudNumbers) => {
        cloudContactsInitializedRef.current = cloudNumbers.length > 0;
        if (cloudNumbers.length > 0) {
          setContactInfo((prev) => ({ ...prev, phoneNumbers: cloudNumbers }));
        }
      },
      () => {
        // Fallback to local contact numbers
      },
    );

    const unsubSiteSettings = subscribeSiteContactSettings(
      (cloudSettings) => {
        if (cloudSettings) {
          setContactInfo((prev) => ({
            ...prev,
            officeLocation: cloudSettings.officeLocation || prev.officeLocation,
            email: cloudSettings.email || prev.email,
          }));
        }
      },
      () => {
        // Fallback to local contact details
      },
    );

    return () => {
      unsubReviews();
      unsubCategories();
      unsubContactNumbers();
      unsubSiteSettings();
    };
  }, [authReady, firebaseUser]);


  // Attach user-scoped Firestore listeners ONLY when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setCloudWishlistIds([]);
      setCloudOrders([]);
      return;
    }

    const unsubWishlist = subscribeUserWishlist(
      firebaseUser.uid,
      (ids) => setCloudWishlistIds(ids),
      () => {
        // Structured error logged in handleFirestoreError
      },
    );

    const unsubOrders = subscribeUserOrders(
      firebaseUser.uid,
      (list) => setCloudOrders(list),
      () => {
        // Structured error logged in handleFirestoreError
      },
    );

    return () => {
      unsubWishlist();
      unsubOrders();
    };
  }, [authReady, firebaseUser]);

  // Persist admin-managed CMS slices & guest slices to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEYS.categories, JSON.stringify(categories));
    } catch {
      // Ignore storage errors
    }
  }, [categories]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEYS.contactInfo, JSON.stringify(contactInfo));
    } catch {
      // Ignore storage errors
    }
  }, [contactInfo]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEYS.catalogBooks, JSON.stringify(managedBooks));
    } catch {
      // Ignore storage errors
    }
  }, [managedBooks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEYS.wishlist, JSON.stringify(guestWishlistIds));
    } catch {
      // Ignore storage errors
    }
  }, [guestWishlistIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEYS.reviews, JSON.stringify(guestReviewsByBook));
    } catch {
      // Ignore storage errors
    }
  }, [guestReviewsByBook]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEYS.orders, JSON.stringify(guestOrders));
    } catch {
      // Ignore storage errors
    }
  }, [guestOrders]);

  // Listen to browser hash navigation for Book Description & Admin Console pages
  useEffect(() => {
    const handleHashChange = () => {
      const route = getRouteFromHash();
      setAdminOpen(route.view === 'admin');
      setSelectedBookSlug(route.slug);
      if (route.view === 'admin') {
        setActiveNav('admin');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Update active header navigation link as the reader scrolls through landing sections
  useEffect(() => {
    if (selectedBookSlug !== null || adminOpen) return;
    const sectionMap: { id: string; nav: NavTarget }[] = [
      { id: 'home', nav: 'home' },
      { id: 'search', nav: 'search' },
      { id: 'books', nav: 'books' },
      { id: 'about', nav: 'about' },
      { id: 'contact', nav: 'contact' },
    ];
    const elements = sectionMap
      .map((entry) => ({ el: document.getElementById(entry.id), nav: entry.nav }))
      .filter((entry): entry is { el: HTMLElement; nav: NavTarget } => entry.el !== null);

    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const match = elements.find((item) => item.el === visible[0].target);
          if (match) setActiveNav(match.nav);
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.1, 0.3, 0.5] },
    );

    elements.forEach((item) => observer.observe(item.el));
    return () => observer.disconnect();
  }, [selectedBookSlug, adminOpen]);

  const session: ActiveSession | null = useMemo(() => {
    if (!firebaseUser) return null;
    return {
      userId: firebaseUser.uid,
      fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'BI Book Reader',
      email: firebaseUser.email || '',
      emailVerified,
      rememberMe: true,
    };
  }, [firebaseUser, emailVerified]);

  const isAdmin = useMemo(() => isAuthorizedAdminEmail(firebaseUser?.email), [firebaseUser]);

  const wishlistIds = useMemo(() => {
    if (!firebaseUser) return guestWishlistIds;
    return Array.from(new Set([...cloudWishlistIds, ...guestWishlistIds]));
  }, [firebaseUser, cloudWishlistIds, guestWishlistIds]);

  const orders = useMemo(() => {
    if (!firebaseUser) return guestOrders;
    const byNum = new Map<string, OrderReceipt>();
    for (const item of [...cloudOrders, ...guestOrders]) {
      byNum.set(item.orderNumber, item);
    }
    return Array.from(byNum.values());
  }, [firebaseUser, cloudOrders, guestOrders]);

  // Merge managed catalog books with Firestore + local session reviews and recalculate ratings
  const enrichedBooks = useMemo<Book[]>(() => {
    return managedBooks.map((book) => {
      const cloudAdded = cloudReviewsByBook[book.id] ?? [];
      const guestAdded = guestReviewsByBook[book.id] ?? [];
      if (cloudAdded.length === 0 && guestAdded.length === 0) return book;

      const seen = new Set<string>();
      const mergedReviews: BookReview[] = [];
      for (const rev of [...cloudAdded, ...guestAdded, ...book.reviews]) {
        if (seen.has(rev.id)) continue;
        seen.add(rev.id);
        mergedReviews.push(rev);
      }

      const summary = calculateRatingSummary(mergedReviews);
      return {
        ...book,
        reviews: mergedReviews,
        rating: summary.average,
        reviewCount: summary.count,
      };
    });
  }, [managedBooks, cloudReviewsByBook, guestReviewsByBook]);

  const authors = useMemo(() => getUniqueAuthors(enrichedBooks), [enrichedBooks]);

  const filteredBooks = useMemo(
    () =>
      filterBooks(enrichedBooks, {
        query: searchQuery,
        category: selectedCategory,
        author: selectedAuthor,
      }),
    [enrichedBooks, searchQuery, selectedCategory, selectedAuthor],
  );

  const selectedBook = useMemo(
    () => enrichedBooks.find((b) => b.slug === selectedBookSlug) ?? null,
    [enrichedBooks, selectedBookSlug],
  );

  const relatedBooks = useMemo(
    () => (selectedBook ? getRelatedBooks(enrichedBooks, selectedBook, 4) : []),
    [enrichedBooks, selectedBook],
  );

  const wishlistBooks = useMemo(
    () => enrichedBooks.filter((b) => wishlistIds.includes(b.id)),
    [enrichedBooks, wishlistIds],
  );

  const scrollToTarget = useCallback((target: NavTarget) => {
    setActiveNav(target);
    const elementId =
      target === 'signin'
        ? 'signin'
        : target === 'signup'
          ? 'signup'
          : target === 'home'
            ? 'home'
            : target;

    window.requestAnimationFrame(() => {
      if (target === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (target === 'search') {
        const searchEl = document.getElementById('book-search-input');
        if (searchEl instanceof HTMLInputElement) {
          searchEl.focus({ preventScroll: true });
        }
      } else if (target === 'signup') {
        signUpNameRef.current?.focus({ preventScroll: true });
      } else if (target === 'signin') {
        signInEmailRef.current?.focus({ preventScroll: true });
      }
    });
  }, []);

  const handleNavigate = useCallback(
    (target: NavTarget) => {
      if (target === 'admin') {
        setSelectedBookSlug(null);
        setAdminOpen(true);
        setActiveNav('admin');
        window.location.hash = 'admin';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (selectedBookSlug !== null || adminOpen) {
        setSelectedBookSlug(null);
        setAdminOpen(false);
        window.history.pushState(null, '', `#${target}`);
        window.setTimeout(() => scrollToTarget(target), 40);
      } else {
        scrollToTarget(target);
      }
    },
    [selectedBookSlug, adminOpen, scrollToTarget],
  );

  const handleSelectBook = useCallback((book: Book) => {
    setAdminOpen(false);
    setSelectedBookSlug(book.slug);
    window.location.hash = `book/${book.slug}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackAnalyticsEvent('view_item', {
      item_id: book.id,
      item_name: book.title,
      item_category: book.category,
      price: book.price,
    });
  }, []);

  const handleBackToCatalog = useCallback(() => {
    setSelectedBookSlug(null);
    setAdminOpen(false);
    window.history.pushState(null, '', '#books');
    window.setTimeout(() => {
      const el = document.getElementById('books');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  }, []);

  // --- Admin Panel Handlers (Strictly gated on authorized publisher emails) ---

  const handleAdminAddCategory = useCallback(
    async (name: string): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      const nextList = [...categories, name];
      setCategories(nextList);

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          if (!cloudCategoriesInitializedRef.current) {
            await syncAllCategoriesToFirestore(firebaseUser.uid, nextList);
          } else {
            await saveCategoryInFirestore(
              firebaseUser.uid,
              slugifyId(name, 'cat'),
              name,
              nextList.length - 1,
            );
          }
        } catch (error) {
          cloudWarning = `Saved locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return { ok: true, message: `Added category "${name}".`, cloudWarning };
    },
    [categories, firebaseUser, isAdmin],
  );

  const handleAdminRemoveCategory = useCallback(
    async (category: string, replacementCategory?: string): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      const { categories: nextCategories, books: nextBooks } = removeCategoryAndReassign(
        categories,
        managedBooks,
        category,
        replacementCategory,
      );
      setCategories(nextCategories);
      setManagedBooks(nextBooks);
      if (selectedCategory === category) {
        setSelectedCategory('All');
      }

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          if (!cloudCategoriesInitializedRef.current) {
            await syncAllCategoriesToFirestore(firebaseUser.uid, nextCategories);
          }
          await deleteCategoryInFirestore(slugifyId(category, 'cat'));
          const reassigned = nextBooks.filter(
            (b, i) => managedBooks[i] && managedBooks[i].category !== b.category,
          );
          if (reassigned.length > 0) {
            await saveBooksBatchInFirestore(firebaseUser.uid, reassigned);
          }
        } catch (error) {
          cloudWarning = `Updated locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return { ok: true, message: `Removed category "${category}".`, cloudWarning };
    },
    [categories, managedBooks, selectedCategory, firebaseUser, isAdmin],
  );

  const handleAdminAddContactNumber = useCallback(
    async (label: string, phone: string): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      const entry: ContactNumber = {
        id: `num-${Date.now().toString(36)}`,
        label,
        phone,
      };
      const nextNumbers = [...contactInfo.phoneNumbers, entry];
      setContactInfo((prev) => ({
        ...prev,
        phoneNumbers: nextNumbers,
      }));

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          if (!cloudContactsInitializedRef.current) {
            await syncAllContactNumbersToFirestore(firebaseUser.uid, nextNumbers);
          } else {
            await saveContactNumberInFirestore(firebaseUser.uid, entry);
          }
        } catch (error) {
          cloudWarning = `Saved locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return { ok: true, message: `Added contact number ${phone} (${label}).`, cloudWarning };
    },
    [contactInfo.phoneNumbers, firebaseUser, isAdmin],
  );

  const handleAdminRemoveContactNumber = useCallback(
    async (id: string): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      const target = contactInfo.phoneNumbers.find((p) => p.id === id);
      setContactInfo((prev) => ({
        ...prev,
        phoneNumbers: prev.phoneNumbers.filter((p) => p.id !== id),
      }));

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          await deleteContactNumberInFirestore(id);
        } catch (error) {
          cloudWarning = `Removed locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return {
        ok: true,
        message: `Removed contact number ${target?.phone ?? ''}.`.trim(),
        cloudWarning,
      };
    },
    [contactInfo.phoneNumbers, firebaseUser, isAdmin],
  );

  const handleAdminUpdateContactDetails = useCallback(
    async (officeLocation: string, email: string): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      setContactInfo((prev) => ({ ...prev, officeLocation, email }));

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          await saveSiteContactSettingsInFirestore(firebaseUser.uid, { officeLocation, email });
        } catch (error) {
          cloudWarning = `Saved locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return { ok: true, message: 'Updated publishing office and contact email.', cloudWarning };
    },
    [firebaseUser, isAdmin],
  );

  const handleAdminSaveBook = useCallback(
    async (book: Book, isNew: boolean): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      setManagedBooks((prev) =>
        isNew ? [book, ...prev] : prev.map((item) => (item.id === book.id ? book : item)),
      );

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          await saveBookInFirestore(firebaseUser.uid, book);
        } catch (error) {
          cloudWarning = `Saved locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return {
        ok: true,
        message: isNew
          ? `Published new book "${book.title}".`
          : `Saved description and details for "${book.title}".`,
        cloudWarning,
      };
    },
    [firebaseUser, isAdmin],
  );

  const handleAdminDeleteBook = useCallback(
    async (bookId: string): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      const target = managedBooks.find((b) => b.id === bookId);
      setManagedBooks((prev) => prev.filter((item) => item.id !== bookId));

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          await deleteBookInFirestore(bookId);
        } catch (error) {
          cloudWarning = `Deleted locally. Firebase sync skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return {
        ok: true,
        message: `Removed "${target?.title ?? 'book'}" from the catalog.`,
        cloudWarning,
      };
    },
    [managedBooks, firebaseUser, isAdmin],
  );

  const handleAdminDeleteAllBooks = useCallback(
    async (bookIds: string[]): Promise<AdminActionResult> => {
      if (!isAdmin) {
        return { ok: false, message: 'Admin access is restricted to authorized publisher emails.' };
      }
      const idsToDelete = Array.from(new Set(bookIds.filter((id) => id.trim().length > 0)));
      if (idsToDelete.length === 0) {
        return { ok: true, message: 'Catalog is already empty.' };
      }
      const idSet = new Set(idsToDelete);
      setManagedBooks((prev) => prev.filter((item) => !idSet.has(item.id)));

      let cloudWarning: string | undefined;
      if (firebaseUser) {
        try {
          await deleteBooksBatchInFirestore(idsToDelete);
        } catch (error) {
          cloudWarning = `Cleared locally. Firebase delete skipped: ${formatFirebaseErrorMessage(error)}`;
        }
      }
      return {
        ok: true,
        message: `Removed ${idsToDelete.length} book(s) from the catalog.`,
        cloudWarning,
      };
    },
    [firebaseUser, isAdmin],
  );

  const handleAdminResetDefaults = useCallback(() => {
    if (!isAdmin) return;
    setCategories([...BOOK_CATEGORIES]);
    setContactInfo(DEFAULT_CONTACT_INFO);
    setManagedBooks([]);
    setSelectedCategory('All');
    setSelectedAuthor('All');
  }, [isAdmin]);

  const handleSyncAllToFirestore = useCallback(async (): Promise<AdminActionResult> => {
    if (!isAdmin || !firebaseUser) {
      return { ok: false, message: 'Sign in with an authorized admin account to sync.' };
    }
    try {
      await syncFullPublisherDataToFirestore(firebaseUser.uid, {
        categories,
        contactInfo,
        books: managedBooks,
      });
      return {
        ok: true,
        message: 'Synced all categories, contact details, phone numbers, and books to Firestore.',
      };
    } catch (error) {
      return {
        ok: false,
        message: 'Could not complete full Firestore sync.',
        cloudWarning: formatFirebaseErrorMessage(error),
      };
    }
  }, [isAdmin, firebaseUser, categories, contactInfo, managedBooks]);

  // --- Reader Interaction Handlers ---

  const handleToggleWishlist = useCallback(
    (bookId: string) => {
      const isCurrentlySaved = wishlistIds.includes(bookId);
      const book = enrichedBooks.find((item) => item.id === bookId);

      setGuestWishlistIds((prev) =>
        isCurrentlySaved ? prev.filter((id) => id !== bookId) : Array.from(new Set([...prev, bookId])),
      );

      if (firebaseUser && book) {
        if (isCurrentlySaved) {
          void deleteWishlistBook(firebaseUser.uid, bookId).catch(() => {
            // Structured error already logged via handleFirestoreError
          });
        } else {
          void saveWishlistBook(firebaseUser.uid, book).catch(() => {
            // Structured error already logged via handleFirestoreError
          });
        }
      }
    },
    [wishlistIds, enrichedBooks, firebaseUser],
  );

  const handleAddReview = useCallback(
    async (
      bookId: string,
      review: Omit<BookReview, 'id' | 'date'>,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (firebaseUser) {
        try {
          await createReviewInFirestore(firebaseUser.uid, bookId, {
            reviewerName: review.reviewerName,
            rating: review.rating,
            comment: review.comment,
          });
          return { ok: true };
        } catch (error) {
          return { ok: false, error: formatFirebaseErrorMessage(error) };
        }
      }

      const created: BookReview = {
        ...review,
        id: `rev-${Date.now()}`,
        date: new Date().toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        }),
      };
      setGuestReviewsByBook((prev) => ({
        ...prev,
        [bookId]: [created, ...(prev[bookId] ?? [])],
      }));
      return { ok: true };
    },
    [firebaseUser],
  );

  const handleRegister = useCallback(
    async ({
      fullName,
      email,
      password,
    }: {
      fullName: string;
      email: string;
      password: string;
    }): Promise<{ ok: boolean; error?: string; verificationEmailSent?: boolean }> => {
      try {
        const result = await registerWithFirebaseEmail({ fullName, email, password });
        setEmailVerified(Boolean(result.user.emailVerified));
        return { ok: true, verificationEmailSent: result.verificationEmailSent };
      } catch (error) {
        return { ok: false, error: formatFirebaseErrorMessage(error) };
      }
    },
    [],
  );

  const handleResendVerification = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    try {
      await sendFirebaseVerificationEmail();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: formatFirebaseErrorMessage(error) };
    }
  }, []);

  const handleRefreshVerification = useCallback(async (): Promise<{
    ok: boolean;
    verified?: boolean;
    error?: string;
  }> => {
    try {
      const updated = await refreshFirebaseAuthUser();
      const verified = Boolean(updated?.emailVerified);
      setEmailVerified(verified);
      return { ok: true, verified };
    } catch (error) {
      return { ok: false, error: formatFirebaseErrorMessage(error) };
    }
  }, []);

  const handleLogin = useCallback(
    async ({
      email,
      password,
      rememberMe,
    }: {
      email: string;
      password: string;
      rememberMe: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        await loginWithFirebaseEmail({ email, password, rememberMe });
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatFirebaseErrorMessage(error) };
      }
    },
    [],
  );

  const handleGoogleLogin = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      await loginWithFirebaseGoogle();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: formatFirebaseErrorMessage(error) };
    }
  }, []);

  const handlePasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        await sendFirebasePasswordReset(email);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatFirebaseErrorMessage(error) };
      }
    },
    [],
  );

  const handleSignOut = useCallback(async () => {
    try {
      await logoutFromFirebase();
    } catch {
      // Ignore sign-out errors
    }
  }, []);

  const handleOrderComplete = useCallback(
    async ({ receipt, phone, address, postalCode }: OrderSubmitPayload) => {
      setGuestOrders((prev) => [receipt, ...prev]);

      if (firebaseUser) {
        try {
          await createOrderInFirestore(firebaseUser.uid, {
            orderNumber: receipt.orderNumber,
            bookId: receipt.bookId,
            bookTitle: receipt.bookTitle,
            edition: receipt.edition,
            quantity: receipt.quantity,
            totalAmount: receipt.totalAmount,
            customerName: receipt.customerName,
            phone,
            address,
            city: receipt.city,
            postalCode,
            paymentMethod: receipt.paymentMethod,
          });
        } catch {
          // Structured error logged via handleFirestoreError; receipt remains visible
        }
      }
    },
    [firebaseUser],
  );

  const handleContactSubmit = useCallback(
    async (submission: ContactSubmission): Promise<ContactSubmitResult> => {
      if (firebaseUser) {
        try {
          await saveContactMessageInFirestore(firebaseUser.uid, {
            referenceId: submission.referenceId,
            fullName: submission.fullName,
            email: submission.email,
            subject: submission.subject,
            message: submission.message,
          });
        } catch {
          // Structured error logged via handleFirestoreError
        }
      }

      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referenceId: submission.referenceId,
            fullName: submission.fullName,
            email: submission.email,
            subject: submission.subject,
            message: submission.message,
          }),
        });
        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return { emailSent: false };
        }
        const data = (await response.json()) as {
          ok?: boolean;
          emailSent?: boolean;
          code?: string;
          error?: string;
        };
        if (response.ok && data.emailSent) {
          return { emailSent: true };
        }
        if (data.code === 'SMTP_NOT_CONFIGURED') {
          return { emailSent: false };
        }
        return {
          emailSent: false,
          fallbackReason: data.error,
        };
      } catch {
        return { emailSent: false };
      }
    },
    [firebaseUser],
  );

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedAuthor('All');
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        activeSection={adminOpen && isAdmin ? 'admin' : selectedBook ? 'book-detail' : activeNav}
        session={session}
        isAdmin={isAdmin}
        wishlistCount={wishlistIds.length}
        onNavigate={handleNavigate}
        onOpenWishlist={() => setWishlistOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {adminOpen ? (
          isAdmin ? (
            <AdminPanel
              categories={categories}
              contactInfo={contactInfo}
              books={enrichedBooks}
              session={session}
              onBackToStorefront={() => handleNavigate('home')}
              onNavigateSignIn={() => handleNavigate('signin')}
              onPreviewBook={handleSelectBook}
              onAddCategory={handleAdminAddCategory}
              onRemoveCategory={handleAdminRemoveCategory}
              onAddContactNumber={handleAdminAddContactNumber}
              onRemoveContactNumber={handleAdminRemoveContactNumber}
              onUpdateContactDetails={handleAdminUpdateContactDetails}
              onSaveBook={handleAdminSaveBook}
              onDeleteBook={handleAdminDeleteBook}
              onDeleteAllBooks={handleAdminDeleteAllBooks}
              onSyncAllToFirestore={handleSyncAllToFirestore}
              onResendVerification={handleResendVerification}
              onRefreshVerification={handleRefreshVerification}
              onResetDefaults={handleAdminResetDefaults}
            />
          ) : (
            <section
              data-testid="admin-access-restricted"
              className="mx-auto max-w-2xl px-4 py-20 sm:px-6 lg:px-8"
            >
              <div className="rounded-lg border border-slate-200 bg-white p-8 sm:p-10">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-800">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-5 text-xs font-semibold tracking-wide text-amber-800">
                  Publisher Administration
                </p>
                <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900">
                  Admin Access Restricted
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  The Bharat International Book Press Admin Panel is available only to authorized
                  publisher administrator accounts. Please sign up or sign in with an authorized
                  administrator email address to manage categories, contact numbers, and book
                  descriptions.
                </p>

                {session && (
                  <p className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    Currently signed in as{' '}
                    <span className="font-semibold text-slate-900">{session.email}</span>, which
                    does not have administrator privileges.
                  </p>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('signup')}
                    className="inline-flex h-11 items-center justify-center rounded-md bg-[#D4A017] px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                  >
                    Sign Up / Sign In
                  </button>
                  {session && (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                    >
                      Sign Out
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNavigate('home')}
                    className="inline-flex h-11 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to Storefront
                  </button>
                </div>
              </div>
            </section>
          )
        ) : selectedBook ? (
          session ? (
            <BookDetailPage
              book={selectedBook}
              relatedBooks={relatedBooks}
              isWishlisted={wishlistIds.includes(selectedBook.id)}
              defaultReviewerName={session.fullName}
              onBack={handleBackToCatalog}
              onBuyNow={(book) => setCheckoutBook(book)}
              onToggleWishlist={handleToggleWishlist}
              onSelectRelatedBook={handleSelectBook}
              onAddReview={handleAddReview}
            />
          ) : (
            <BookAuthGate
              book={selectedBook}
              onSignUp={() => {
                pendingBookSlugRef.current = selectedBook.slug;
                handleNavigate('signup');
              }}
              onSignIn={() => {
                pendingBookSlugRef.current = selectedBook.slug;
                handleNavigate('signin');
              }}
              onBackToBooks={handleBackToCatalog}
            />
          )
        ) : (
          <>
            <HeroSection
              categoryCount={categories.length}
              onExploreBooks={() => handleNavigate('books')}
              onJoinNow={() => handleNavigate('signup')}
            />

            <BookSearchSection
              categories={categories}
              query={searchQuery}
              selectedCategory={selectedCategory}
              selectedAuthor={selectedAuthor}
              authors={authors}
              books={filteredBooks}
              totalCatalogCount={enrichedBooks.length}
              wishlistIds={wishlistIds}
              isSignedIn={Boolean(session)}
              onQueryChange={setSearchQuery}
              onCategoryChange={setSelectedCategory}
              onAuthorChange={setSelectedAuthor}
              onSearchSubmit={() => {
                if (searchQuery.trim()) {
                  trackAnalyticsEvent('search', { search_term: searchQuery.trim() });
                }
                const booksGrid = document.getElementById('books');
                if (booksGrid) {
                  booksGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              onResetFilters={handleResetFilters}
              onSelectBook={handleSelectBook}
              onToggleWishlist={handleToggleWishlist}
            />

            <AuthSection
              session={session}
              isAdmin={isAdmin}
              ordersCount={orders.length}
              wishlistCount={wishlistIds.length}
              recentOrders={orders}
              signUpNameRef={signUpNameRef}
              signInEmailRef={signInEmailRef}
              onRegister={handleRegister}
              onLogin={handleLogin}
              onGoogleLogin={handleGoogleLogin}
              onPasswordReset={handlePasswordReset}
              onResendVerification={handleResendVerification}
              onRefreshVerification={handleRefreshVerification}
              onSignOut={handleSignOut}
              onOpenAdmin={() => handleNavigate('admin')}
            />

            <AboutSection />

            <ContactSection
              contactInfo={contactInfo}
              defaultName={session?.fullName ?? ''}
              defaultEmail={session?.email ?? ''}
              onSubmitInquiry={handleContactSubmit}
            />
          </>
        )}
      </main>

      <Footer
        contactInfo={contactInfo}
        isAdmin={isAdmin}
        onNavigate={handleNavigate}
        onOpenLegal={(doc) => setLegalDoc(doc)}
      />

      <CheckoutModal
        book={checkoutBook}
        defaultCustomerName={session?.fullName ?? ''}
        onClose={() => setCheckoutBook(null)}
        onOrderComplete={handleOrderComplete}
      />

      <WishlistDrawer
        open={wishlistOpen}
        books={wishlistBooks}
        onClose={() => setWishlistOpen(false)}
        onSelectBook={handleSelectBook}
        onRemoveBook={handleToggleWishlist}
        onBuyBook={(book) => {
          if (!session) {
            handleSelectBook(book);
            return;
          }
          setCheckoutBook(book);
        }}
      />

      <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
