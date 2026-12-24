import React, { useEffect } from 'react';
import { X, Star } from 'lucide-react';
import ReviewForm from './ReviewForm';

export default function ReviewModal({
  isOpen,
  eventTitle,
  organizerName,
  initialReview = null,
  submitting = false,
  onSubmit,
  onClose,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isOpen && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm animate-fadeIn"
    >
      <div className="bg-sand text-ink rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-sand-dark shadow-poster p-6 relative">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute top-4 right-4 text-ink/50 hover:text-ink p-1 rounded-lg focus:outline-none focus:ring-2 focus:ring-wine"
          aria-label="Close review modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-6">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 border border-amber-300 flex items-center justify-center flex-shrink-0">
            <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
          </div>
          <div className="min-w-0">
            <h3 className="font-heading text-lg uppercase tracking-tight text-ink">
              {initialReview?.review_id ? 'Edit Your Review' : 'Rate & Review Event'}
            </h3>
            <p className="text-xs text-ink/70 truncate">
              {eventTitle}
              {organizerName ? ` · Hosted by ${organizerName}` : ''}
            </p>
          </div>
        </div>

        <ReviewForm
          initialReview={initialReview}
          onSubmit={onSubmit}
          onCancel={onClose}
          submitting={submitting}
        />
      </div>
    </div>
  );
}
