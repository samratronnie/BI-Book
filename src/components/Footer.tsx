import { DEFAULT_CONTACT_INFO, type SiteContactInfo } from '../types';
import type { NavTarget } from './Header';

export type LegalDocType = 'privacy' | 'terms';

interface FooterProps {
  contactInfo?: SiteContactInfo;
  isAdmin?: boolean;
  onNavigate: (target: NavTarget) => void;
  onOpenLegal: (doc: LegalDocType) => void;
}

const BASE_QUICK_LINKS: { id: NavTarget; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'books', label: 'Books' },
  { id: 'search', label: 'Search' },
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'signin', label: 'Sign In' },
  { id: 'signup', label: 'Sign Up' },
];

export function Footer({
  contactInfo = DEFAULT_CONTACT_INFO,
  isAdmin = false,
  onNavigate,
  onOpenLegal,
}: FooterProps) {
  const quickLinks = isAdmin
    ? [...BASE_QUICK_LINKS, { id: 'admin' as NavTarget, label: 'Admin Panel' }]
    : BASE_QUICK_LINKS;

  return (
    <footer className="bg-[#0F172A] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('home');
              }}
              className="inline-flex items-center gap-3"
            >
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded bg-white p-0.5 shadow-sm">
                <img
                  src="/assets/aistudio/BI_books_logo_2873988f.jpeg"
                  alt="Bharat International Book Press logo"
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <span className="block font-serif text-2xl font-semibold leading-none tracking-tight text-white">
                  BI Book
                </span>
                <span className="mt-1 block text-xs font-medium text-amber-400">
                  Bharat International Book Press
                </span>
              </div>
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Bringing thoughtfully edited scholarly and literary books in English and Bengali to
              readers worldwide.
            </p>
            <p className="mt-4 text-xs text-slate-400">
              {contactInfo.officeLocation}{' '}
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>{' '}
              {contactInfo.email}
            </p>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-4">
            <h2 className="font-sans text-sm font-semibold text-white">Quick Links</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {quickLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={`#${link.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.id);
                    }}
                    className="text-slate-300 transition-colors hover:text-amber-300 focus-visible:outline-none focus-visible:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div className="md:col-span-3">
            <h2 className="font-sans text-sm font-semibold text-white">Legal</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="text-slate-300 transition-colors hover:text-amber-300 focus-visible:outline-none focus-visible:underline"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="text-slate-300 transition-colors hover:text-amber-300 focus-visible:outline-none focus-visible:underline"
                >
                  Terms &amp; Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} BI Books Publisher. All rights reserved.</p>
          <p>BI Book Reading &amp; Publishing Platform</p>
        </div>
      </div>
    </footer>
  );
}
