import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { LegalDocType } from './Footer';

interface LegalModalProps {
  doc: LegalDocType | null;
  onClose: () => void;
}

export function LegalModal({ doc, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!doc) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const isPrivacy = doc === 'privacy';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="legal-modal-title" className="font-serif text-xl font-semibold text-slate-900">
            {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal document"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-6 text-sm leading-relaxed text-slate-700">
          {isPrivacy ? (
            <>
              <p className="text-xs text-slate-500">Effective Date: January 1, 2026 · BI Books Publisher</p>
              <p>
                BI Book respects the privacy of every reader, author, and institutional subscriber.
                We collect only the information needed to fulfill book orders, preserve your saved
                wishlist, and respond to inquiries submitted through our Contact Us form.
              </p>
              <h3 className="font-serif text-base font-semibold text-slate-900">
                1. Information We Use
              </h3>
              <p>
                Account details (full name and email address), reader reviews you choose to publish,
                and delivery information provided at checkout are used strictly to deliver your BI
                Book experience. We never sell reader information to third-party brokers.
              </p>
              <h3 className="font-serif text-base font-semibold text-slate-900">
                2. Reader Control &amp; Contact
              </h3>
              <p>
                You may update or remove saved items at any time or contact our Kolkata office at{' '}
                <strong className="text-slate-900">bibookpresspublication@gmail.com</strong> regarding your data.
              </p>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-500">Effective Date: January 1, 2026 · BI Books Publisher</p>
              <p>
                By accessing BI Book and ordering print or digital editions published by BI Books
                Publisher, you agree to the following terms governing catalog access, intellectual
                property, and delivery.
              </p>
              <h3 className="font-serif text-base font-semibold text-slate-900">
                1. Intellectual Property
              </h3>
              <p>
                All book texts, cover illustrations, chapter previews, and ISBN editions remain the
                copyrighted property of their respective authors and BI Books Publisher. Digital
                editions are licensed for personal reading only.
              </p>
              <h3 className="font-serif text-base font-semibold text-slate-900">
                2. Orders &amp; Returns
              </h3>
              <p>
                Print editions ship from our Kolkata fulfillment center within 2–4 business days.
                Damaged or misprinted copies may be replaced free of charge within 14 days of
                delivery by contacting <strong className="text-slate-900">bibookpresspublication@gmail.com</strong>.
              </p>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-md bg-[#0F172A] px-5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
