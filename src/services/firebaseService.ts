import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  trackAnalyticsEvent,
} from '../firebase';
import type {
  Book,
  BookEdition,
  BookReview,
  ContactNumber,
  OrderReceipt,
  SiteContactInfo,
} from '../types';
import { slugifyId } from '../utils/catalog';
import { getBookPhotos, isSafeBookPhotoSrc, MAX_BOOK_PHOTOS, MAX_PHOTO_SRC_LENGTH } from '../utils/bookMedia';
import { FIELD_LIMITS } from '../utils/validation';

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function formatFirestoreDate(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value) {
    try {
      const date = (value as Timestamp).toDate();
      return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      // Fallback below
    }
  }
  return new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export async function ensureUserProfileDoc(user: User, preferredName?: string): Promise<void> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  const safeName = clampString(
    preferredName || user.displayName || user.email?.split('@')[0] || 'BI Book Reader',
    FIELD_LIMITS.fullNameMax,
  );
  const fullName = safeName.length >= 2 ? safeName : 'BI Book Reader';
  const email = clampString(user.email || 'reader@bibook.com', FIELD_LIMITS.emailMax);

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        userId: user.uid,
        fullName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userRef,
        {
          fullName,
          email,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function registerWithFirebaseEmail(payload: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ user: User; verificationEmailSent: boolean }> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    payload.email.trim(),
    payload.password,
  );
  const safeName = clampString(payload.fullName, FIELD_LIMITS.fullNameMax);
  await updateProfile(credential.user, { displayName: safeName });

  let verificationEmailSent = false;
  try {
    await sendEmailVerification(credential.user);
    verificationEmailSent = true;
  } catch {
    // Allow account creation to finish even if verification email is throttled
  }

  trackAnalyticsEvent('sign_up', { method: 'email' });
  try {
    await ensureUserProfileDoc(credential.user, safeName);
  } catch {
    // Allow auth session to stay active even if Firestore rules are not published yet
  }
  return { user: credential.user, verificationEmailSent };
}

export async function sendFirebaseVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in first to request a verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function refreshFirebaseAuthUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  // Force-refresh ID token so Firestore security rules immediately observe email_verified == true
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function loginWithFirebaseEmail(payload: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<User> {
  await setPersistence(
    auth,
    payload.rememberMe ? browserLocalPersistence : browserSessionPersistence,
  );
  const credential = await signInWithEmailAndPassword(
    auth,
    payload.email.trim(),
    payload.password,
  );
  trackAnalyticsEvent('login', { method: 'email' });
  try {
    await ensureUserProfileDoc(credential.user);
  } catch {
    // Allow auth session to proceed even if Firestore rules are pending
  }
  return credential.user;
}

export async function loginWithFirebaseGoogle(): Promise<User> {
  await setPersistence(auth, browserLocalPersistence);
  const credential = await signInWithPopup(auth, googleProvider);
  trackAnalyticsEvent('login', { method: 'google' });
  try {
    await ensureUserProfileDoc(credential.user);
  } catch {
    // Allow auth session to proceed even if Firestore rules are pending
  }
  return credential.user;
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutFromFirebase(): Promise<void> {
  await signOut(auth);
}

export function subscribeUserWishlist(
  uid: string,
  onUpdate: (bookIds: string[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}/wishlist`;
  const q = query(collection(db, 'users', uid, 'wishlist'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = snapshot.docs.map((d) => String(d.data().bookId ?? d.id));
      onUpdate(ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function saveWishlistBook(uid: string, book: Book): Promise<void> {
  const path = `users/${uid}/wishlist/${book.id}`;
  try {
    if (auth.currentUser) {
      await ensureUserProfileDoc(auth.currentUser);
    }
    await setDoc(doc(db, 'users', uid, 'wishlist', book.id), {
      userId: uid,
      bookId: book.id,
      bookTitle: clampString(book.title, FIELD_LIMITS.bookTitleMax),
      addedAt: serverTimestamp(),
    });
    trackAnalyticsEvent('add_to_wishlist', {
      item_id: book.id,
      item_name: book.title,
      value: book.price,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteWishlistBook(uid: string, bookId: string): Promise<void> {
  const path = `users/${uid}/wishlist/${bookId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'wishlist', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserOrders(
  uid: string,
  onUpdate: (orders: OrderReceipt[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, 'orders'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: OrderReceipt[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          orderNumber: String(data.orderNumber ?? docSnap.id),
          bookId: String(data.bookId ?? ''),
          bookTitle: String(data.bookTitle ?? ''),
          edition: (data.edition as BookEdition) ?? 'Hardcover',
          quantity: Number(data.quantity ?? 1),
          totalAmount: Number(data.totalAmount ?? 0),
          customerName: String(data.customerName ?? ''),
          city: String(data.city ?? ''),
          paymentMethod:
            (data.paymentMethod as OrderReceipt['paymentMethod']) ?? 'Cash on Delivery',
          createdAt: formatFirestoreDate(data.createdAt),
        };
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function createOrderInFirestore(
  uid: string,
  payload: {
    orderNumber: string;
    bookId: string;
    bookTitle: string;
    edition: BookEdition;
    quantity: number;
    totalAmount: number;
    customerName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    paymentMethod: OrderReceipt['paymentMethod'];
  },
): Promise<void> {
  const orderId = payload.orderNumber;
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), {
      orderNumber: payload.orderNumber,
      userId: uid,
      bookId: payload.bookId,
      bookTitle: clampString(payload.bookTitle, FIELD_LIMITS.bookTitleMax),
      edition: payload.edition,
      quantity: Math.min(20, Math.max(1, Math.round(payload.quantity))),
      totalAmount: Math.min(100000, Math.max(1, payload.totalAmount)),
      customerName: clampString(payload.customerName, FIELD_LIMITS.fullNameMax),
      phone: clampString(payload.phone, FIELD_LIMITS.phoneMax),
      address: clampString(payload.address, FIELD_LIMITS.addressMax),
      city: clampString(payload.city, FIELD_LIMITS.cityMax),
      postalCode: clampString(payload.postalCode, FIELD_LIMITS.postalCodeMax),
      paymentMethod: payload.paymentMethod,
      status: 'confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    trackAnalyticsEvent('purchase', {
      transaction_id: payload.orderNumber,
      value: payload.totalAmount,
      currency: 'INR',
      item_id: payload.bookId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribePublicReviews(
  onUpdate: (reviewsByBook: Record<string, BookReview[]>) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = 'reviews';
  return onSnapshot(
    collection(db, 'reviews'),
    (snapshot) => {
      const grouped: Record<string, BookReview[]> = {};
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        const bookId = String(data.bookId ?? '');
        if (!bookId) continue;
        const review: BookReview = {
          id: docSnap.id,
          reviewerName: String(data.reviewerName ?? 'Reader'),
          rating: Number(data.rating ?? 5),
          date: formatFirestoreDate(data.createdAt),
          comment: String(data.comment ?? ''),
          verifiedPurchase: Boolean(data.verifiedPurchase),
        };
        if (!grouped[bookId]) grouped[bookId] = [];
        grouped[bookId].push(review);
      }
      onUpdate(grouped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function createReviewInFirestore(
  uid: string,
  bookId: string,
  payload: { reviewerName: string; rating: number; comment: string },
): Promise<string> {
  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      bookId,
      userId: uid,
      reviewerName: clampString(payload.reviewerName, FIELD_LIMITS.fullNameMax),
      rating: Math.min(5, Math.max(1, payload.rating)),
      comment: clampString(payload.comment, FIELD_LIMITS.reviewCommentMax),
      verifiedPurchase: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reviewId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveContactMessageInFirestore(
  uid: string,
  payload: {
    referenceId: string;
    fullName: string;
    email: string;
    subject: string;
    message: string;
  },
): Promise<void> {
  const path = `contactMessages/${payload.referenceId}`;
  try {
    await setDoc(doc(db, 'contactMessages', payload.referenceId), {
      referenceId: payload.referenceId,
      userId: uid,
      fullName: clampString(payload.fullName, FIELD_LIMITS.fullNameMax),
      email: clampString(payload.email, FIELD_LIMITS.emailMax),
      subject: clampString(payload.subject, FIELD_LIMITS.subjectMax),
      message: clampString(payload.message, FIELD_LIMITS.contactMessageMax),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Admin CMS Firestore Operations (Categories, Contact Numbers, Site Contact, Book Catalog) ---

export function subscribeCategories(
  onUpdate: (categories: { id: string; name: string; sortOrder: number }[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = 'categories';
  return onSnapshot(
    collection(db, 'categories'),
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            name: String(data.name ?? ''),
            sortOrder: Number(data.sortOrder ?? 0),
          };
        })
        .filter((item) => item.name.length > 0)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function saveCategoryInFirestore(
  uid: string,
  categoryId: string,
  name: string,
  sortOrder: number,
): Promise<void> {
  const path = `categories/${categoryId}`;
  const ref = doc(db, 'categories', categoryId);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        categoryId,
        name: clampString(name, FIELD_LIMITS.categoryNameMax),
        sortOrder: Math.min(500, Math.max(0, Math.round(sortOrder))),
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          name: clampString(name, FIELD_LIMITS.categoryNameMax),
          sortOrder: Math.min(500, Math.max(0, Math.round(sortOrder))),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAllCategoriesToFirestore(
  uid: string,
  categories: string[],
): Promise<void> {
  for (let index = 0; index < categories.length; index += 1) {
    const name = categories[index];
    await saveCategoryInFirestore(uid, slugifyId(name, 'cat'), name, index);
  }
}

export async function deleteCategoryInFirestore(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeContactNumbers(
  onUpdate: (numbers: { id: string; label: string; phone: string }[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = 'contactNumbers';
  return onSnapshot(
    collection(db, 'contactNumbers'),
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            label: String(data.label ?? ''),
            phone: String(data.phone ?? ''),
          };
        })
        .filter((item) => item.phone.length > 0);
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function saveContactNumberInFirestore(
  uid: string,
  item: { id: string; label: string; phone: string },
): Promise<void> {
  const path = `contactNumbers/${item.id}`;
  const ref = doc(db, 'contactNumbers', item.id);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        numberId: item.id,
        label: clampString(item.label, FIELD_LIMITS.contactLabelMax),
        phone: clampString(item.phone, FIELD_LIMITS.contactPhoneMax),
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          label: clampString(item.label, FIELD_LIMITS.contactLabelMax),
          phone: clampString(item.phone, FIELD_LIMITS.contactPhoneMax),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAllContactNumbersToFirestore(
  uid: string,
  phoneNumbers: ContactNumber[],
): Promise<void> {
  for (const item of phoneNumbers) {
    await saveContactNumberInFirestore(uid, item);
  }
}

export async function deleteContactNumberInFirestore(numberId: string): Promise<void> {
  const path = `contactNumbers/${numberId}`;
  try {
    await deleteDoc(doc(db, 'contactNumbers', numberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSiteContactSettings(
  onUpdate: (settings: { officeLocation: string; email: string } | null) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = 'siteSettings/contact';
  return onSnapshot(
    doc(db, 'siteSettings', 'contact'),
    (docSnap) => {
      if (!docSnap.exists()) {
        onUpdate(null);
        return;
      }
      const data = docSnap.data();
      onUpdate({
        officeLocation: String(data.officeLocation ?? ''),
        email: String(data.email ?? ''),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function saveSiteContactSettingsInFirestore(
  uid: string,
  payload: { officeLocation: string; email: string },
): Promise<void> {
  const path = 'siteSettings/contact';
  try {
    await setDoc(doc(db, 'siteSettings', 'contact'), {
      officeLocation: clampString(payload.officeLocation, FIELD_LIMITS.officeLocationMax),
      email: clampString(payload.email, FIELD_LIMITS.emailMax),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCatalogBooks(
  onUpdate: (books: Partial<Book>[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const path = 'books';
  return onSnapshot(
    collection(db, 'books'),
    (snapshot) => {
      const items: Partial<Book>[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          slug: String(data.slug ?? docSnap.id),
          title: String(data.title ?? ''),
          subtitle: String(data.subtitle ?? ''),
          author: String(data.author ?? ''),
          authorRole: String(data.authorRole ?? ''),
          authorBio: String(data.authorBio ?? ''),
          category: String(data.category ?? 'Fiction'),
          price: Number(data.price ?? 499),
          publisher: String(data.publisher ?? 'BI Books Publisher'),
          releaseDate: String(data.releaseDate ?? ''),
          isbn: String(data.isbn ?? ''),
          pages: Number(data.pages ?? 240),
          format: String(data.format ?? 'Hardcover & E-Book'),
          language: String(data.language ?? 'English'),
          coverImage: String(data.coverImage ?? ''),
          galleryImages: Array.isArray(data.galleryImages)
            ? data.galleryImages
                .map(String)
                .filter((src) => isSafeBookPhotoSrc(src))
                .slice(0, MAX_BOOK_PHOTOS)
            : [],
          shortDescription: String(data.shortDescription ?? ''),
          fullDescription: Array.isArray(data.fullDescription)
            ? data.fullDescription.map(String)
            : [],
          chapters: Array.isArray(data.chapters) ? data.chapters.map(String) : [],
        };
      });
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function saveBookInFirestore(uid: string, book: Book): Promise<void> {
  const path = `books/${book.id}`;
  const safeParagraphs = book.fullDescription
    .map((p) => clampString(p, FIELD_LIMITS.fullDescriptionParagraphMax))
    .filter((p) => p.length >= FIELD_LIMITS.fullDescriptionParagraphMin)
    .slice(0, FIELD_LIMITS.fullDescriptionMaxItems);

  const safeChapters = book.chapters
    .map((c) => clampString(c, FIELD_LIMITS.chapterTitleMax))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.chaptersMaxItems);

  const safePhotos = getBookPhotos(book).slice(0, MAX_BOOK_PHOTOS);
  const safeCover = safePhotos[0] ?? (isSafeBookPhotoSrc(book.coverImage) ? book.coverImage : '');

  try {
    await setDoc(doc(db, 'books', book.id), {
      bookId: book.id,
      slug: book.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 120),
      title: clampString(book.title, FIELD_LIMITS.bookTitleMax),
      subtitle: clampString(book.subtitle, FIELD_LIMITS.bookSubtitleMax),
      author: clampString(book.author, FIELD_LIMITS.bookAuthorMax),
      authorRole: clampString(book.authorRole, FIELD_LIMITS.bookAuthorRoleMax),
      authorBio: clampString(book.authorBio, FIELD_LIMITS.bookAuthorBioMax),
      category: clampString(book.category, FIELD_LIMITS.categoryNameMax),
      price: Math.min(50000, Math.max(50, Math.round(book.price))),
      publisher: clampString(book.publisher, FIELD_LIMITS.bookPublisherMax),
      releaseDate: clampString(book.releaseDate, FIELD_LIMITS.bookReleaseDateMax),
      isbn: clampString(book.isbn, FIELD_LIMITS.bookIsbnMax),
      pages: Math.min(5000, Math.max(1, Math.round(book.pages))),
      format: clampString(book.format, FIELD_LIMITS.bookFormatMax),
      language: clampString(book.language, FIELD_LIMITS.bookLanguageMax),
      coverImage: safeCover.slice(0, MAX_PHOTO_SRC_LENGTH),
      galleryImages: safePhotos,
      shortDescription: clampString(book.shortDescription, FIELD_LIMITS.shortDescriptionMax),
      fullDescription:
        safeParagraphs.length > 0
          ? safeParagraphs
          : [clampString(book.shortDescription, FIELD_LIMITS.fullDescriptionParagraphMax)],
      chapters: safeChapters,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBookInFirestore(bookId: string): Promise<void> {
  const path = `books/${bookId}`;
  try {
    await deleteDoc(doc(db, 'books', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncFullPublisherDataToFirestore(
  uid: string,
  payload: {
    categories: string[];
    contactInfo: SiteContactInfo;
    books: Book[];
  },
): Promise<void> {
  await syncAllCategoriesToFirestore(uid, payload.categories);
  await syncAllContactNumbersToFirestore(uid, payload.contactInfo.phoneNumbers);
  await saveSiteContactSettingsInFirestore(uid, {
    officeLocation: payload.contactInfo.officeLocation,
    email: payload.contactInfo.email,
  });
  for (const book of payload.books) {
    await saveBookInFirestore(uid, book);
  }
}
