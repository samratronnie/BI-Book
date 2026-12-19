export type BookCategory = string;

export const BOOK_CATEGORIES: readonly string[] = [
  'Fiction',
  'Non-Fiction',
  'Educational',
  'Technology',
  'Business',
  'Literature',
  'History',
  'Science',
] as const;

export interface ContactNumber {
  id: string;
  label: string;
  phone: string;
}

export interface SiteContactInfo {
  officeLocation: string;
  email: string;
  phoneNumbers: ContactNumber[];
}

export const DEFAULT_CONTACT_INFO: SiteContactInfo = {
  officeLocation: 'Kolkata, India',
  email: 'bibookpresspublication@gmail.com',
  phoneNumbers: [
    {
      id: 'contact-primary',
      label: 'Main Publishing Desk',
      phone: '+91 70011 27572',
    },
  ],
};

export interface BookReview {
  id: string;
  reviewerName: string;
  rating: number;
  date: string;
  comment: string;
  verifiedPurchase: boolean;
}

export interface Book {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  authorRole: string;
  authorBio: string;
  category: BookCategory;
  price: number;
  rating: number;
  reviewCount: number;
  publisher: string;
  releaseDate: string;
  isbn: string;
  pages: number;
  format: string;
  language: string;
  coverImage: string;
  galleryImages?: string[];
  shortDescription: string;
  fullDescription: string[];
  chapters: string[];
  reviews: BookReview[];
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  password: string;
  createdAt: string;
}

export interface ActiveSession {
  userId: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  rememberMe: boolean;
}

export type BookEdition = 'Hardcover' | 'Paperback' | 'E-Book';

export interface OrderReceipt {
  orderNumber: string;
  bookId: string;
  bookTitle: string;
  edition: BookEdition;
  quantity: number;
  totalAmount: number;
  customerName: string;
  city: string;
  paymentMethod: 'Cash on Delivery' | 'UPI' | 'Credit / Debit Card';
  createdAt: string;
}

export interface ContactSubmission {
  referenceId: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  submittedAt: string;
}
