import { useState } from 'react';
import { Bookmark, Menu, X } from 'lucide-react';
import type { ActiveSession } from '../types';

export type NavTarget =
  | 'home'
  | 'books'
  | 'search'
  | 'about'
  | 'contact'
  | 'admin'
  | 'signin'
  | 'signup';

interface HeaderProps {
  activeSection: NavTarget | 'book-detail';
  session: ActiveSession | null;
  isAdmin: boolean;
  wishlistCount: number;
  onNavigate: (target: NavTarget) => void;
  onOpenWishlist: () => void;
  onSignOut: () => void;
}

const BASE_NAV_ITEMS: { id: NavTarget; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'books', label: 'Books' },
  { id: 'search', label: 'Search' },
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact Us' },
];

export function Header({
  activeSection,
  session,
  isAdmin,
  wishlistCount,
  onNavigate,
  onOpenWishlist,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const navItems = isAdmin
    ? [...BASE_NAV_ITEMS, { id: 'admin' as NavTarget, label: 'Admin' }]
    : BASE_NAV_ITEMS;

  const handleLinkClick = (target: NavTarget) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0F172A]/95 text-white backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Top-left BI Books Press Logo + Brand wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
        >
          {!logoError && (
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-white p-0.5 shadow-sm ring-1 ring-white/20">
              <img
                src="/assets/aistudio/BI_books_logo_2873988f.jpeg"
                alt="Bharat International Book Press logo"
                onError={() => setLogoError(true)}
                className="h-full w-full object-contain"
              />
            </span>
          )}
          <span className="font-serif text-xl font-semibold tracking-tight text-white whitespace-nowrap">
            BI Book
          </span>
        </a>

        {/* Zone 2: Primary navigation menu */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          {navItems.map((item) => {
            const isCurrent = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.id);
                }}
                aria-current={isCurrent ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                  isCurrent
                    ? 'text-amber-400'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {item.label}
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-amber-400"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Account & Wishlist actions */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          {wishlistCount > 0 && (
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={`Open wishlist (${wishlistCount} saved books)`}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-slate-200 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md"
            >
              <Bookmark className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span className="tabular-nums">{wishlistCount}</span>
            </button>
          )}

          {session ? (
            <div className="flex items-center gap-4">
              <a
                href="#auth"
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick('signin');
                }}
                className="text-sm font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0 max-w-[160px] truncate"
              >
                {session.fullName}
              </a>
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-md border border-slate-600 px-3.5 py-2 text-sm font-medium text-white hover:border-slate-400 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <a
                href="#signin"
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick('signin');
                }}
                className="text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
              >
                Sign In
              </a>
              <a
                href="#signup"
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick('signup');
                }}
                className="rounded-md bg-[#D4A017] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#e3b12c] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
              >
                Sign Up
              </a>
            </div>
          )}
        </div>

        {/* Mobile actions */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          {wishlistCount > 0 && (
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={`Open wishlist (${wishlistCount} saved books)`}
              className="inline-flex h-11 items-center gap-1.5 px-2.5 text-sm font-medium text-slate-100 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Bookmark className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span className="tabular-nums">{wishlistCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-slate-200 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile Navigation"
          className="border-t border-slate-800 bg-[#0F172A] px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.id);
                }}
                className="flex min-h-[44px] items-center rounded-md px-3 text-base font-medium text-slate-100 hover:bg-slate-800"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="mt-4 border-t border-slate-800 pt-4">
            {session ? (
              <div className="flex items-center justify-between gap-3 px-3">
                <span className="truncate text-sm font-medium text-slate-200">
                  Signed in as {session.fullName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="min-h-[44px] rounded-md border border-slate-600 px-4 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <a
                  href="#signin"
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick('signin');
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-md border border-slate-600 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Sign In
                </a>
                <a
                  href="#signup"
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick('signup');
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-md bg-[#D4A017] text-sm font-semibold text-[#0F172A] hover:bg-[#e3b12c]"
                >
                  Sign Up
                </a>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
