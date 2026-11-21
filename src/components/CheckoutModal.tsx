import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, X } from 'lucide-react';
import type { Book, BookEdition, OrderReceipt } from '../types';
import { formatPrice, getEditionPrice } from '../utils/catalog';
import { validateCheckout } from '../utils/validation';

export interface OrderSubmitPayload {
  receipt: OrderReceipt;
  phone: string;
  address: string;
  postalCode: string;
}

interface CheckoutModalProps {
  book: Book | null;
  defaultCustomerName?: string;
  onClose: () => void;
  onOrderComplete: (payload: OrderSubmitPayload) => Promise<void> | void;
}

const EDITIONS: BookEdition[] = ['Hardcover', 'Paperback', 'E-Book'];
const PAYMENT_METHODS: OrderReceipt['paymentMethod'][] = [
  'Cash on Delivery',
  'UPI',
  'Credit / Debit Card',
];

export function CheckoutModal({
  book,
  defaultCustomerName = '',
  onClose,
  onOrderComplete,
}: CheckoutModalProps) {
  const [edition, setEdition] = useState<BookEdition>('Hardcover');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState(defaultCustomerName);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Kolkata');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<OrderReceipt['paymentMethod']>('Cash on Delivery');
  const [errors, setErrors] = useState<
    Partial<Record<'customerName' | 'phone' | 'address' | 'city' | 'postalCode', string>>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  useEffect(() => {
    if (!book) return;
    setEdition('Hardcover');
    setQuantity(1);
    setCustomerName(defaultCustomerName);
    setErrors({});
    setReceipt(null);
  }, [book, defaultCustomerName]);

  useEffect(() => {
    if (!book) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [book, onClose]);

  if (!book) return null;

  const unitPrice = getEditionPrice(book.price, edition);
  const subtotal = unitPrice * quantity;
  const deliveryFee = edition === 'E-Book' || subtotal >= 499 ? 0 : 49;
  const totalAmount = subtotal + deliveryFee;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateCheckout({
      customerName,
      phone,
      address,
      city,
      postalCode,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const newReceipt: OrderReceipt = {
      orderNumber: `BI-${Math.floor(100000 + Math.random() * 900000)}`,
      bookId: book.id,
      bookTitle: book.title,
      edition,
      quantity,
      totalAmount,
      customerName: customerName.trim(),
      city: city.trim(),
      paymentMethod,
      createdAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    };

    setErrors({});
    setSubmitting(true);
    await onOrderComplete({
      receipt: newReceipt,
      phone: phone.trim(),
      address: address.trim(),
      postalCode: postalCode.trim(),
    });
    setSubmitting(false);
    setReceipt(newReceipt);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-dialog-title"
    >
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="checkout-dialog-title" className="font-serif text-xl font-semibold text-slate-900">
            {receipt ? 'Order Confirmed' : 'Complete Your Order'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {receipt ? (
            <div role="status" data-testid="order-receipt">
              <div className="flex items-center gap-3 text-emerald-700">
                <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-serif text-2xl font-semibold text-slate-900">
                    Order #{receipt.orderNumber} Confirmed
                  </p>
                  <p className="text-sm text-slate-600">
                    Preparing shipment from BI Books Publisher, Kolkata.
                  </p>
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Title</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{receipt.bookTitle}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Edition &amp; Quantity</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                    {receipt.edition} × {receipt.quantity}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Recipient</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {receipt.customerName} ({receipt.city})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Payment &amp; Total</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                    {formatPrice(receipt.totalAmount)} · {receipt.paymentMethod}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 rounded-md bg-[#0F172A] px-6 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Continue Browsing
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Item Summary */}
              <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs text-slate-500">{book.publisher}</p>
                  <p className="font-serif text-lg font-semibold text-slate-900">{book.title}</p>
                  <p className="text-sm text-slate-600">{book.author}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-600">Qty</span>
                  <div className="inline-flex items-center rounded-md border border-slate-300 bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="inline-flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      aria-label="Increase quantity"
                      className="inline-flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Edition Selection */}
              <div>
                <span className="block text-sm font-medium text-slate-800">Select Edition</span>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {EDITIONS.map((opt) => {
                    const price = getEditionPrice(book.price, opt);
                    const isSelected = edition === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setEdition(opt)}
                        aria-pressed={isSelected}
                        className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-[#0F172A] bg-[#0F172A] text-white'
                            : 'border-slate-300 bg-white text-slate-800 hover:border-slate-500'
                        }`}
                      >
                        <span className="block text-xs font-semibold">{opt}</span>
                        <span
                          className={`mt-0.5 block text-sm font-semibold tabular-nums ${
                            isSelected ? 'text-amber-400' : 'text-slate-900'
                          }`}
                        >
                          {formatPrice(price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Details */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Full Name
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Recipient full name"
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                  />
                  {errors.customerName && (
                    <p className="mt-1 text-xs text-red-700">{errors.customerName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Phone Number
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98300 12345"
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-address"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Delivery Address
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Flat number, street, locality"
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                  />
                  {errors.address && (
                    <p className="mt-1 text-xs text-red-700">{errors.address}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-city"
                    className="block text-sm font-medium text-slate-800"
                  >
                    City
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                  />
                  {errors.city && <p className="mt-1 text-xs text-red-700">{errors.city}</p>}
                </div>

                <div>
                  <label
                    htmlFor="checkout-postal"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Postal Code
                  </label>
                  <input
                    id="checkout-postal"
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="700016"
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                  />
                  {errors.postalCode && (
                    <p className="mt-1 text-xs text-red-700">{errors.postalCode}</p>
                  )}
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <span className="block text-sm font-medium text-slate-800">Payment Method</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      aria-pressed={paymentMethod === method}
                      className={`rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        paymentMethod === method
                          ? 'border-[#0F172A] bg-[#0F172A] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              {/* Totals & Submit */}
              <div className="border-t border-slate-200 pt-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Shipping</span>
                    <span className="tabular-nums">
                      {deliveryFee === 0 ? 'Free' : formatPrice(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
                    <span>Total Payable</span>
                    <span className="tabular-nums">{formatPrice(totalAmount)}</span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-11 rounded-md border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 rounded-md bg-[#D4A017] px-6 text-sm font-semibold text-[#0F172A] hover:bg-[#e5b530] disabled:opacity-60"
                  >
                    {submitting ? 'Placing Order...' : `Place Order (${formatPrice(totalAmount)})`}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
