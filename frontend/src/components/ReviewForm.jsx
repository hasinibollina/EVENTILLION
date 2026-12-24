import React, { useState, useEffect } from 'react';
import { Send, Loader2, Sparkles, MessageSquare, Lightbulb } from 'lucide-react';
import StarRating from './StarRating';

export default function ReviewForm({
  initialReview = null,
  onSubmit,
  onCancel,
  submitting = false,
  submitLabel,
}) {
  const [rating, setRating] = useState(initialReview?.rating ? Number(initialReview.rating) : 0);
  const [comment, setComment] = useState(initialReview?.comment || '');
  const [improvementScope, setImprovementScope] = useState(
    initialReview?.improvement_scope || ''
  );
  const [error, setError] = useState('');

  useEffect(() => {
    setRating(initialReview?.rating ? Number(initialReview.rating) : 0);
    setComment(initialReview?.comment || '');
    setImprovementScope(initialReview?.improvement_scope || '');
    setError('');
  }, [initialReview]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating || rating < 1 || rating > 5) {
      setError('Please select a star rating from 1 to 5 stars.');
      return;
    }
    setError('');
    await onSubmit({
      rating,
      comment: comment.trim(),
      improvement_scope: improvementScope.trim(),
    });
  };

  const isEditing = Boolean(initialReview?.review_id);

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* 1-5 Star Rating Picker */}
      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-ink">
          <Sparkles className="w-3.5 h-3.5 text-wine" />
          <span>
            Overall Star Rating <span className="text-red-700">*</span>
          </span>
        </label>
        <div className="p-3 rounded-xl bg-sand-dark/30 border border-sand-dark">
          <StarRating
            value={rating}
            onChange={(val) => {
              setRating(val);
              if (error) setError('');
            }}
            size="lg"
            showLabel
          />
        </div>
        {error && <p className="text-xs text-red-700 font-semibold">{error}</p>}
      </div>

      {/* Review Comment */}
      <div className="space-y-1.5">
        <label
          htmlFor="review-comment"
          className="flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-ink"
        >
          <MessageSquare className="w-3.5 h-3.5 text-wine" />
          <span>Your Review</span>
        </label>
        <textarea
          id="review-comment"
          rows={3}
          maxLength={2000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your honest experience at this event — atmosphere, speakers, organization..."
          className="w-full px-3.5 py-2.5 bg-sand-dark/25 border border-sand-dark rounded-xl text-xs sm:text-sm font-medium text-ink placeholder-ink/40 focus:outline-none focus:ring-2 focus:ring-wine focus:bg-sand transition-all resize-y"
        />
      </div>

      {/* Scope for Improvement */}
      <div className="space-y-1.5">
        <label
          htmlFor="review-improvement"
          className="flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-ink"
        >
          <Lightbulb className="w-3.5 h-3.5 text-amber-700" />
          <span>Scope for Improvement</span>
        </label>
        <textarea
          id="review-improvement"
          rows={3}
          maxLength={2000}
          value={improvementScope}
          onChange={(e) => setImprovementScope(e.target.value)}
          placeholder="Suggest specific areas the organizer can improve next time (e.g., check-in speed, sound clarity, seating, schedule pacing)..."
          className="w-full px-3.5 py-2.5 bg-amber-50/60 border border-amber-300/70 rounded-xl text-xs sm:text-sm font-medium text-ink placeholder-ink/40 focus:outline-none focus:ring-2 focus:ring-wine focus:bg-sand transition-all resize-y"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2.5 rounded-xl border border-sand-dark text-xs font-semibold uppercase tracking-wider text-ink hover:bg-sand-dark/40 transition-colors"
          >
            Cancel
          </button>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-wine text-sand font-heading text-xs uppercase tracking-wider font-bold hover:bg-wine-dark transition-all shadow-sm disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving…</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>{submitLabel || (isEditing ? 'Update Review' : 'Submit Review')}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
