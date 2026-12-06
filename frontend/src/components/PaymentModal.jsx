
import React, { useEffect, useState } from 'react';
import {
  X,
  Smartphone,
  Landmark,
  Minus,
  Plus,
  Loader2,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const METHODS = [
  {
    id: 'UPI',
    label: 'UPI',
    hint: 'GPay, PhonePe, Paytm',
    Icon: Smartphone,
  },
  {
    id: 'Net Banking',
    label: 'Net Banking',
    hint: 'Pay through your bank',
    Icon: Landmark,
  },
];

export default function PaymentModal({
  event,
  remaining,
  isProcessing,
  onPay,
  onClose,
}) {
  const [quantity, setQuantity] = useState(1);
  const [activeMethod, setActiveMethod] = useState(null);

  const price = Number(event?.ticket_price ?? event?.price ?? 0);
  const total = price * quantity;
  const maxQty = Math.max(1, Math.min(10, remaining ?? 10));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !isProcessing) onClose();
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isProcessing, onClose]);

  if (!event) return null;

  const handleConfirm = () => {
    if (!activeMethod || isProcessing) return;
    onPay(activeMethod, quantity);
  };

  const qrValue = [
    'EVENTILION',
    event.event_id ?? event.id ?? 'event',
    quantity,
    total,
  ].join('|');

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm animate-fadeIn"
    >
      <div className="bg-sand text-ink rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-sand-dark shadow-poster p-6 relative">

        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          className="absolute top-4 right-4 text-ink/50 hover:text-ink p-1 rounded-lg"
          aria-label="Close payment"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="font-heading text-lg uppercase tracking-tight">
          Complete Payment
        </h3>

        <p className="text-xs text-ink/70 mt-1 truncate">
          {event.title} · {event.venue}
        </p>

        {/* Ticket quantity */}
        <div className="flex items-center justify-between mt-5 bg-sand-dark/40 rounded-xl px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink/70">
            Tickets
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isProcessing || quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-7 h-7 rounded-lg border border-sand-dark flex items-center justify-center disabled:opacity-40"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <span className="font-bold w-5 text-center">{quantity}</span>

            <button
              type="button"
              disabled={isProcessing || quantity >= maxQty}
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              className="w-7 h-7 rounded-lg border border-sand-dark flex items-center justify-center disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Total */}
        <div className="flex items-center justify-between mt-3 px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink/70">
            Total amount
          </span>

          <span className="font-heading text-2xl text-wine">
            {total > 0
              ? `₹${total.toLocaleString('en-IN')}`
              : 'FREE'}
          </span>
        </div>

        {/* Payment methods */}
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/60 mt-5 mb-2">
          Choose a payment method
        </p>

        <div className="flex flex-col gap-2">
          {METHODS.map(({ id, label, hint, Icon }) => (
            <button
              key={id}
              type="button"
              disabled={isProcessing}
              onClick={() => setActiveMethod(id)}
              className={`flex items-center gap-3 text-left px-4 py-3 rounded-xl border transition-colors ${
                activeMethod === id
                  ? 'border-wine bg-wine/10'
                  : 'border-sand-dark bg-white/40 hover:bg-wine/10'
              }`}
            >
              <span className="w-9 h-9 rounded-lg bg-wine/10 text-wine flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </span>

              <span className="flex-1">
                <span className="block text-sm font-semibold">
                  {label}
                </span>
                <span className="block text-[11px] text-ink/60">
                  {hint}
                </span>
              </span>

              {activeMethod === id && (
                <CheckCircle2 className="w-5 h-5 text-wine" />
              )}
            </button>
          ))}
        </div>

        {/* UPI QR */}
        {activeMethod === 'UPI' && total > 0 && (
          <div className="mt-5 p-4 rounded-xl border border-sand-dark bg-white/60 text-center">
            <p className="font-heading uppercase text-sm mb-3">
              Scan to Pay
            </p>

            <div className="inline-block bg-white p-3 rounded-xl">
              <QRCodeSVG value={qrValue} size={180} />
            </div>

            <p className="text-xs text-ink/60 mt-3">
              Scan the QR code to continue
            </p>
          </div>
        )}

        {/* Net Banking */}
        {activeMethod === 'Net Banking' && total > 0 && (
          <div className="mt-5 p-4 rounded-xl border border-sand-dark bg-white/60">
            <div className="flex items-center gap-2 mb-2">
              <Landmark className="w-5 h-5 text-wine" />
              <p className="font-heading uppercase text-sm">
                Net Banking
              </p>
            </div>

            <p className="text-xs text-ink/70">
              Continue with your selected payment method.
            </p>

            <p className="text-xs font-bold text-wine mt-3">
              Amount: ₹{total.toLocaleString('en-IN')}
            </p>
          </div>
        )}

        {/* Confirmation */}
        <button
          type="button"
          disabled={!activeMethod || isProcessing}
          onClick={handleConfirm}
          className="w-full mt-5 py-3 rounded-xl bg-wine text-sand font-heading uppercase tracking-wider text-sm font-bold hover:bg-wine-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : (
            'Confirm Payment'
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveMethod(null)}
          disabled={isProcessing || !activeMethod}
          className="w-full mt-2 py-2 text-xs text-ink/60 hover:text-wine disabled:opacity-40"
        >
          <ArrowLeft className="w-3 h-3 inline mr-1" />
          Choose another method
        </button>
      </div>
    </div>
  );
}
