import React from 'react';
import { Lightbulb, Edit2, Trash2, UserCheck, Calendar } from 'lucide-react';
import StarRating from './StarRating';

function formatReviewDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ReviewCard({
  review,
  isOwner = false,
  onEdit,
  onDelete,
  showEventTitle = false,
}) {
  if (!review) return null;

  return (
    <div className="bg-sand rounded-2xl border border-sand-dark p-5 shadow-sm space-y-3">
      {/* Header: Reviewer, Date, Star Rating */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-0.5">
          {showEventTitle && review.event_title && (
            <div className="text-xs font-heading uppercase tracking-wider text-wine">
              {review.event_title}
            </div>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-heading text-sm text-ink">
              {review.reviewer_name || 'Verified Attendee'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-semibold uppercase tracking-wider">
              <UserCheck className="w-3 h-3" />
              <span>Attended</span>
            </span>
          </div>
          {review.review_date && (
            <div className="flex items-center gap-1 text-[11px] text-ink/60">
              <Calendar className="w-3 h-3" />
              <span>{formatReviewDate(review.review_date)}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          <StarRating value={review.rating} readOnly size="sm" showLabel />
          {isOwner && (
            <div className="flex items-center gap-1.5">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(review)}
                  className="p-1.5 rounded-lg border border-sand-dark text-ink/70 hover:bg-wine hover:text-sand hover:border-wine transition-colors"
                  title="Edit review"
                  aria-label="Edit review"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(review)}
                  className="p-1.5 rounded-lg border border-red-300/80 bg-red-50 text-red-700 hover:bg-red-700 hover:text-white transition-colors"
                  title="Delete review"
                  aria-label="Delete review"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Review Comment */}
      {review.comment ? (
        <p className="text-sm text-ink/85 leading-relaxed whitespace-pre-line">
          {review.comment}
        </p>
      ) : (
        <p className="text-xs italic text-ink/50">No written review provided.</p>
      )}

      {/* Scope for Improvement */}
      {review.improvement_scope && (
        <div className="rounded-xl bg-amber-50/80 border border-amber-300/70 p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-heading uppercase tracking-wider text-amber-900">
            <Lightbulb className="w-3.5 h-3.5 text-amber-700" />
            <span>Scope for Improvement</span>
          </div>
          <p className="text-xs sm:text-sm text-ink/85 leading-relaxed whitespace-pre-line">
            {review.improvement_scope}
          </p>
        </div>
      )}
    </div>
  );
}
