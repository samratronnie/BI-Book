import { parseParagraphs } from './catalog';

export interface ValidationResult<T extends string> {
  valid: boolean;
  errors: Partial<Record<T, string>>;
}

/**
 * Field boundaries synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const FIELD_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 150,
  bookTitleMin: 2,
  bookTitleMax: 180,
  bookSubtitleMax: 220,
  bookAuthorMin: 2,
  bookAuthorMax: 100,
  bookAuthorRoleMax: 120,
  bookAuthorBioMax: 1200,
  bookPublisherMin: 2,
  bookPublisherMax: 100,
  bookReleaseDateMin: 4,
  bookReleaseDateMax: 40,
  bookIsbnMin: 10,
  bookIsbnMax: 24,
  bookFormatMin: 2,
  bookFormatMax: 60,
  bookLanguageMin: 2,
  bookLanguageMax: 40,
  shortDescriptionMin: 10,
  shortDescriptionMax: 600,
  fullDescriptionParagraphMin: 10,
  fullDescriptionParagraphMax: 2000,
  fullDescriptionMaxItems: 12,
  chaptersMaxItems: 20,
  chapterTitleMax: 180,
  categoryNameMin: 2,
  categoryNameMax: 40,
  contactLabelMin: 2,
  contactLabelMax: 60,
  contactPhoneMin: 7,
  contactPhoneMax: 28,
  officeLocationMin: 2,
  officeLocationMax: 120,
  reviewCommentMin: 8,
  reviewCommentMax: 1000,
  subjectMin: 3,
  subjectMax: 160,
  contactMessageMin: 10,
  contactMessageMax: 2000,
  phoneMin: 10,
  phoneMax: 24,
  addressMin: 5,
  addressMax: 240,
  cityMin: 2,
  cityMax: 80,
  postalCodeMin: 5,
  postalCodeMax: 16,
} as const;

export const ADMIN_EMAILS = [
  'samratchowdhury070@gmail.com',
  'bibookpresspublication@gmail.com',
] as const;

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= FIELD_LIMITS.emailMax && EMAIL_PATTERN.test(trimmed);
}

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function validateSignUp(
  input: SignUpInput,
): ValidationResult<'fullName' | 'email' | 'password' | 'confirmPassword'> {
  const errors: Partial<Record<'fullName' | 'email' | 'password' | 'confirmPassword', string>> =
    {};

  const nameLen = input.fullName.trim().length;
  if (nameLen < FIELD_LIMITS.fullNameMin || nameLen > FIELD_LIMITS.fullNameMax) {
    errors.fullName = `Please enter your full name (${FIELD_LIMITS.fullNameMin}–${FIELD_LIMITS.fullNameMax} characters).`;
  }
  if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters long.';
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface SignInInput {
  email: string;
  password: string;
}

export function validateSignIn(
  input: SignInInput,
): ValidationResult<'email' | 'password'> {
  const errors: Partial<Record<'email' | 'password', string>> = {};

  if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.password.trim().length === 0) {
    errors.password = 'Please enter your password.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface ContactInput {
  fullName: string;
  email: string;
  subject: string;
  message: string;
}

export function validateContact(
  input: ContactInput,
): ValidationResult<'fullName' | 'email' | 'subject' | 'message'> {
  const errors: Partial<Record<'fullName' | 'email' | 'subject' | 'message', string>> = {};

  const nameLen = input.fullName.trim().length;
  if (nameLen < FIELD_LIMITS.fullNameMin || nameLen > FIELD_LIMITS.fullNameMax) {
    errors.fullName = 'Please provide your full name.';
  }
  if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  const subjectLen = input.subject.trim().length;
  if (subjectLen < FIELD_LIMITS.subjectMin || subjectLen > FIELD_LIMITS.subjectMax) {
    errors.subject = `Please enter a subject (${FIELD_LIMITS.subjectMin}–${FIELD_LIMITS.subjectMax} characters).`;
  }
  const msgLen = input.message.trim().length;
  if (msgLen < FIELD_LIMITS.contactMessageMin || msgLen > FIELD_LIMITS.contactMessageMax) {
    errors.message = `Please write a message (${FIELD_LIMITS.contactMessageMin}–${FIELD_LIMITS.contactMessageMax} characters).`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface ReviewInput {
  reviewerName: string;
  rating: number;
  comment: string;
}

export function validateReview(
  input: ReviewInput,
): ValidationResult<'reviewerName' | 'rating' | 'comment'> {
  const errors: Partial<Record<'reviewerName' | 'rating' | 'comment', string>> = {};

  const nameLen = input.reviewerName.trim().length;
  if (nameLen < FIELD_LIMITS.fullNameMin || nameLen > FIELD_LIMITS.fullNameMax) {
    errors.reviewerName = 'Please enter your name.';
  }
  if (input.rating < 1 || input.rating > 5) {
    errors.rating = 'Please select a rating between 1 and 5 stars.';
  }
  const commentLen = input.comment.trim().length;
  if (commentLen < FIELD_LIMITS.reviewCommentMin || commentLen > FIELD_LIMITS.reviewCommentMax) {
    errors.comment = `Please share a review (${FIELD_LIMITS.reviewCommentMin}–${FIELD_LIMITS.reviewCommentMax} characters).`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface CheckoutInput {
  customerName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
}

export function validateCheckout(
  input: CheckoutInput,
): ValidationResult<'customerName' | 'phone' | 'address' | 'city' | 'postalCode'> {
  const errors: Partial<
    Record<'customerName' | 'phone' | 'address' | 'city' | 'postalCode', string>
  > = {};

  const nameLen = input.customerName.trim().length;
  if (nameLen < FIELD_LIMITS.fullNameMin || nameLen > FIELD_LIMITS.fullNameMax) {
    errors.customerName = 'Recipient name is required.';
  }
  const phoneDigits = input.phone.replace(/\D/g, '').length;
  if (phoneDigits < FIELD_LIMITS.phoneMin || input.phone.trim().length > FIELD_LIMITS.phoneMax) {
    errors.phone = 'Enter a valid phone number (at least 10 digits).';
  }
  const addrLen = input.address.trim().length;
  if (addrLen < FIELD_LIMITS.addressMin || addrLen > FIELD_LIMITS.addressMax) {
    errors.address = 'Enter your street address.';
  }
  const cityLen = input.city.trim().length;
  if (cityLen < FIELD_LIMITS.cityMin || cityLen > FIELD_LIMITS.cityMax) {
    errors.city = 'Enter your city.';
  }
  const postalLen = input.postalCode.trim().length;
  if (postalLen < FIELD_LIMITS.postalCodeMin || postalLen > FIELD_LIMITS.postalCodeMax) {
    errors.postalCode = 'Enter a valid postal code.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCategoryName(
  name: string,
  existingCategories: string[],
): ValidationResult<'name'> {
  const errors: Partial<Record<'name', string>> = {};
  const trimmed = name.trim();

  if (
    trimmed.length < FIELD_LIMITS.categoryNameMin ||
    trimmed.length > FIELD_LIMITS.categoryNameMax
  ) {
    errors.name = `Category name must be ${FIELD_LIMITS.categoryNameMin}–${FIELD_LIMITS.categoryNameMax} characters.`;
  } else if (existingCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    errors.name = 'This category already exists.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateContactNumber(input: {
  label: string;
  phone: string;
}): ValidationResult<'label' | 'phone'> {
  const errors: Partial<Record<'label' | 'phone', string>> = {};
  const labelTrim = input.label.trim();
  const phoneTrim = input.phone.trim();

  if (
    labelTrim.length < FIELD_LIMITS.contactLabelMin ||
    labelTrim.length > FIELD_LIMITS.contactLabelMax
  ) {
    errors.label = `Enter a desk label (${FIELD_LIMITS.contactLabelMin}–${FIELD_LIMITS.contactLabelMax} characters).`;
  }

  if (
    phoneTrim.length < FIELD_LIMITS.contactPhoneMin ||
    phoneTrim.length > FIELD_LIMITS.contactPhoneMax ||
    !/^[+0-9()\-\sX]+$/i.test(phoneTrim)
  ) {
    errors.phone = `Enter a valid telephone number (${FIELD_LIMITS.contactPhoneMin}–${FIELD_LIMITS.contactPhoneMax} characters).`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateSiteContactDetails(input: {
  officeLocation: string;
  email: string;
}): ValidationResult<'officeLocation' | 'email'> {
  const errors: Partial<Record<'officeLocation' | 'email', string>> = {};
  const locLen = input.officeLocation.trim().length;

  if (locLen < FIELD_LIMITS.officeLocationMin || locLen > FIELD_LIMITS.officeLocationMax) {
    errors.officeLocation = `Office location must be ${FIELD_LIMITS.officeLocationMin}–${FIELD_LIMITS.officeLocationMax} characters.`;
  }
  if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid contact email address.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface BookEditorInput {
  title: string;
  author: string;
  category: string;
  price: number;
  isbn: string;
  releaseDate: string;
  publisher: string;
  pages: number;
  shortDescription: string;
  fullDescriptionText: string;
}

export type BookEditorField =
  | 'title'
  | 'author'
  | 'category'
  | 'price'
  | 'isbn'
  | 'releaseDate'
  | 'publisher'
  | 'pages'
  | 'shortDescription'
  | 'fullDescriptionText';

export function validateBookEditor(input: BookEditorInput): ValidationResult<BookEditorField> {
  const errors: Partial<Record<BookEditorField, string>> = {};

  const titleLen = input.title.trim().length;
  if (titleLen < FIELD_LIMITS.bookTitleMin || titleLen > FIELD_LIMITS.bookTitleMax) {
    errors.title = `Book title must be ${FIELD_LIMITS.bookTitleMin}–${FIELD_LIMITS.bookTitleMax} characters.`;
  }

  const authorLen = input.author.trim().length;
  if (authorLen < FIELD_LIMITS.bookAuthorMin || authorLen > FIELD_LIMITS.bookAuthorMax) {
    errors.author = `Author name must be ${FIELD_LIMITS.bookAuthorMin}–${FIELD_LIMITS.bookAuthorMax} characters.`;
  }

  const catLen = input.category.trim().length;
  if (catLen < FIELD_LIMITS.categoryNameMin || catLen > FIELD_LIMITS.categoryNameMax) {
    errors.category = 'Please choose a valid category.';
  }

  if (!Number.isFinite(input.price) || input.price < 50 || input.price > 50000) {
    errors.price = 'Price must be between ₹50 and ₹50,000.';
  }

  const isbnLen = input.isbn.trim().length;
  if (isbnLen < FIELD_LIMITS.bookIsbnMin || isbnLen > FIELD_LIMITS.bookIsbnMax) {
    errors.isbn = `ISBN must be ${FIELD_LIMITS.bookIsbnMin}–${FIELD_LIMITS.bookIsbnMax} characters.`;
  }

  const releaseLen = input.releaseDate.trim().length;
  if (releaseLen < FIELD_LIMITS.bookReleaseDateMin || releaseLen > FIELD_LIMITS.bookReleaseDateMax) {
    errors.releaseDate = 'Enter a release date (e.g., October 14, 2025).';
  }

  const pubLen = input.publisher.trim().length;
  if (pubLen < FIELD_LIMITS.bookPublisherMin || pubLen > FIELD_LIMITS.bookPublisherMax) {
    errors.publisher = 'Enter a publisher name.';
  }

  if (!Number.isInteger(input.pages) || input.pages < 1 || input.pages > 5000) {
    errors.pages = 'Pages must be a whole number between 1 and 5,000.';
  }

  const shortLen = input.shortDescription.trim().length;
  if (shortLen < FIELD_LIMITS.shortDescriptionMin || shortLen > FIELD_LIMITS.shortDescriptionMax) {
    errors.shortDescription = `Short description must be ${FIELD_LIMITS.shortDescriptionMin}–${FIELD_LIMITS.shortDescriptionMax} characters.`;
  }

  const paragraphs = parseParagraphs(input.fullDescriptionText, FIELD_LIMITS.fullDescriptionMaxItems);
  if (paragraphs.length === 0 || paragraphs[0].length < FIELD_LIMITS.fullDescriptionParagraphMin) {
    errors.fullDescriptionText = `Provide at least one overview paragraph (minimum ${FIELD_LIMITS.fullDescriptionParagraphMin} characters).`;
  } else if (paragraphs.some((p) => p.length > FIELD_LIMITS.fullDescriptionParagraphMax)) {
    errors.fullDescriptionText = `Each overview paragraph must be under ${FIELD_LIMITS.fullDescriptionParagraphMax} characters.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
