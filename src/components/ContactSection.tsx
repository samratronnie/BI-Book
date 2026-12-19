import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { DEFAULT_CONTACT_INFO, type ContactSubmission, type SiteContactInfo } from '../types';
import { validateContact } from '../utils/validation';
import { buildContactMailtoUrl } from '../utils/contactMail';

export interface ContactSubmitResult {
  emailSent: boolean;
  fallbackReason?: string;
}

interface ContactSectionProps {
  contactInfo?: SiteContactInfo;
  defaultName?: string;
  defaultEmail?: string;
  onSubmitInquiry?: (
    submission: ContactSubmission,
  ) => Promise<ContactSubmitResult> | ContactSubmitResult | void;
}

export function ContactSection({
  contactInfo = DEFAULT_CONTACT_INFO,
  defaultName = '',
  defaultEmail = '',
  onSubmitInquiry,
}: ContactSectionProps) {
  const [fullName, setFullName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<'fullName' | 'email' | 'subject' | 'message', string>>
  >({});
  const [submission, setSubmission] = useState<ContactSubmission | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<ContactSubmitResult | null>(null);

  useEffect(() => {
    if (defaultName && !fullName) setFullName(defaultName);
  }, [defaultName, fullName]);

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultEmail, email]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateContact({ fullName, email, subject, message });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const referenceId = `BIB-${Math.floor(100000 + Math.random() * 900000)}`;
    const record: ContactSubmission = {
      referenceId,
      fullName: fullName.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim(),
      submittedAt: new Date().toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    };

    setErrors({});
    setSubmitting(true);
    const result = await onSubmitInquiry?.(record);
    setSubmitting(false);
    setSubmission(record);
    setDeliveryStatus(
      result && typeof result === 'object' ? result : { emailSent: false },
    );
    setSubject('');
    setMessage('');
  };

  return (
    <section
      id="contact"
      className="scroll-mt-20 border-b border-slate-200 bg-slate-50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left Column: Contact Information */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-amber-700">Contact Us</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Get in Touch with BI Books Publisher
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Have a question about an order, institutional library licensing, or manuscript
              submissions? Reach our editorial and reader support desk directly.
            </p>

            <dl className="mt-8 space-y-5 border-t border-slate-200 pt-8">
              <div className="flex items-start gap-3.5">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#0F172A]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Publishing Office</dt>
                  <dd className="mt-0.5 text-base font-medium text-slate-900">
                    {contactInfo.officeLocation}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#0F172A]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Email</dt>
                  <dd className="mt-0.5 text-base font-medium text-slate-900">
                    <a
                      href={`mailto:${contactInfo.email}`}
                      className="hover:text-amber-700 transition-colors"
                    >
                      {contactInfo.email}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#0F172A]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Telephone</dt>
                  {contactInfo.phoneNumbers.length === 0 ? (
                    <dd className="mt-0.5 text-sm text-slate-500">
                      Telephone support available via email inquiry.
                    </dd>
                  ) : (
                    <dd className="mt-1 space-y-2" data-testid="contact-phone-list">
                      {contactInfo.phoneNumbers.map((entry) => (
                        <div key={entry.id} className="flex flex-col">
                          <a
                            href={`tel:${entry.phone.replace(/[^\d+]/g, '')}`}
                            className="font-mono text-base font-medium text-slate-900 tabular-nums hover:text-amber-700 transition-colors"
                          >
                            {entry.phone}
                          </a>
                          {contactInfo.phoneNumbers.length > 1 && (
                            <span className="text-xs text-slate-500">{entry.label}</span>
                          )}
                        </div>
                      ))}
                    </dd>
                  )}
                </div>
              </div>
            </dl>
          </div>

          {/* Right Column: Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
              {submission ? (
                <div role="status" className="py-6">
                  <div className="flex items-center gap-3 text-emerald-700">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    <h3 className="font-serif text-2xl font-semibold text-slate-900">
                      {deliveryStatus?.emailSent ? 'Email Sent' : 'Inquiry Logged'}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {deliveryStatus?.emailSent ? (
                      <>
                        Thank you, <strong className="text-slate-900">{submission.fullName}</strong>.
                        Your message regarding{' '}
                        <strong className="text-slate-900">{submission.subject}</strong> has been
                        emailed to <strong className="text-slate-900">{contactInfo.email}</strong>.
                      </>
                    ) : (
                      <>
                        Thank you, <strong className="text-slate-900">{submission.fullName}</strong>.
                        Your inquiry regarding{' '}
                        <strong className="text-slate-900">{submission.subject}</strong> received
                        reference{' '}
                        <span className="font-mono font-semibold text-slate-900">
                          {submission.referenceId}
                        </span>
                        . Direct mailbox delivery is currently unavailable on the server, so click
                        below to send it straight to{' '}
                        <strong className="text-slate-900">{contactInfo.email}</strong> from your
                        email app.
                      </>
                    )}
                  </p>
                  {deliveryStatus?.fallbackReason && !deliveryStatus.emailSent && (
                    <p className="mt-2 text-xs text-amber-800">{deliveryStatus.fallbackReason}</p>
                  )}
                  <dl className="mt-6 grid grid-cols-1 gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-slate-500">Reference Number</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                        {submission.referenceId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Reply Email</dt>
                      <dd className="mt-0.5 font-medium text-slate-900">{submission.email}</dd>
                    </div>
                  </dl>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {!deliveryStatus?.emailSent && (
                      <a
                        href={buildContactMailtoUrl(contactInfo.email, submission)}
                        className="inline-flex h-11 items-center justify-center rounded-md bg-[#D4A017] px-5 text-sm font-semibold text-[#0F172A] hover:bg-[#e5b530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                      >
                        Email {contactInfo.email}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSubmission(null);
                        setDeliveryStatus(null);
                      }}
                      className="inline-flex h-11 items-center justify-center rounded-md bg-[#0F172A] px-5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                    >
                      Send Another Message
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <h3 className="font-serif text-2xl font-semibold text-slate-900">
                    Send Us a Message
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-fullname"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Full Name
                      </label>
                      <input
                        id="contact-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your full name"
                        className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                      />
                      {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-subject"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Subject
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Order support, bulk licensing, or editorial inquiry"
                      className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                    />
                    {errors.subject && (
                      <p className="mt-1 text-xs text-red-700">{errors.subject}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your message here..."
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                    />
                    {errors.message && (
                      <p className="mt-1 text-xs text-red-700">{errors.message}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 rounded-md bg-[#D4A017] px-6 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                  >
                    {submitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
