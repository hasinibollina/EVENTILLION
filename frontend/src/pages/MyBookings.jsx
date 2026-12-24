import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  Calendar,
  MapPin,
  User,
  Star,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertCircle,
  ArrowUpRight,
  Edit2,
  Trash2,
  Lightbulb,
} from 'lucide-react';
import { bookingsApi, reviewsApi } from '../api';
import { useToast } from '../context/ToastContext';
import StarRating from '../components/StarRating';
import ReviewModal from '../components/ReviewModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';

const TABS = [
  { value: 'all', label: 'All Bookings' },
  { value: 'attended', label: 'Attended' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'pending', label: 'Pending Payment' },
];

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function MyBookings() {
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState(null);
  const [savingReview, setSavingReview] = useState(false);

  // Delete review confirm modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingReview, setDeletingReview] = useState(false);

  // Complete pending payment
  const [payingId, setPayingId] = useState(null);

  const loadBookings = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await bookingsApi.getMine();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setBookings([]);
      setLoadError(err.message || 'Could not load your bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (activeTab === 'attended') return b.has_attended;
      if (activeTab === 'upcoming') {
        return b.booking_status === 'confirmed' && !b.event_ended && b.event_status !== 'cancelled';
      }
      if (activeTab === 'pending') return b.booking_status === 'pending' && !b.is_paid;
      return true;
    });
  }, [bookings, activeTab]);

  const handleSaveReview = async (payload) => {
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      const existing = reviewTarget.review;
      if (existing?.review_id) {
        await reviewsApi.update(existing.review_id, payload);
        toast.success('Review updated successfully.');
      } else {
        await reviewsApi.create({
          event_id: reviewTarget.event_id,
          ...payload,
        });
        toast.success('Thank you! Your review and improvement suggestions were saved.');
      }
      setReviewTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Could not save review.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteReview = async () => {
    if (!deleteTarget?.review_id) return;
    setDeletingReview(true);
    try {
      await reviewsApi.delete(deleteTarget.review_id);
      toast.success('Review deleted.');
      setDeleteTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Could not delete review.');
    } finally {
      setDeletingReview(false);
    }
  };

  const handleCompletePayment = async (booking, method) => {
    setPayingId(booking.booking_id);
    try {
      await bookingsApi.pay({
        booking_id: booking.booking_id,
        payment_method: method,
      });
      toast.success(`Payment successful for "${booking.event_title}".`);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Payment failed.');
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 w-full animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-6 border-b border-sand-dark">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand-dark/60 text-wine text-xs font-heading uppercase tracking-wider mb-2">
            <Ticket className="w-3.5 h-3.5" />
            <span>Attendee Pass & Feedback</span>
          </div>
          <h1 className="font-heading text-4xl sm:text-5xl uppercase tracking-tighter text-ink">
            MY BOOKINGS
          </h1>
          <p className="text-ink/70 text-sm sm:text-base mt-1 max-w-2xl">
            Track your booked tickets, see events you attended, and leave 1–5 star reviews with suggestions for organizers.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBookings}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-sand-dark bg-sand text-ink hover:bg-sand-dark/40 font-heading text-xs uppercase tracking-wider font-bold transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-wine' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loadError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-300 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-ink/80">
            <strong className="text-red-700 font-semibold block mb-0.5">
              Could not load your bookings
            </strong>
            {loadError}
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-2 rounded-xl text-xs font-heading uppercase tracking-wider font-bold transition-colors whitespace-nowrap ${
              activeTab === tab.value
                ? 'bg-wine text-sand shadow-sm'
                : 'bg-sand border border-sand-dark text-ink/75 hover:text-wine hover:bg-sand-dark/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bookings List */}
      {loading ? (
        <div className="bg-sand rounded-2xl border border-sand-dark p-10 text-center text-sm text-ink/60">
          Loading your bookings…
        </div>
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          title="No bookings found"
          description={
            bookings.length === 0
              ? 'You have not booked any event tickets yet. Browse upcoming events to reserve your seat.'
              : 'No bookings match the selected filter tab.'
          }
          actionLabel="Explore Events"
          onAction={() => (window.location.href = '/events')}
        />
      ) : (
        <div className="space-y-5">
          {filteredBookings.map((b) => {
            const isAttended = Boolean(b.has_attended);
            const hasReview = Boolean(b.review);

            return (
              <div
                key={b.booking_id}
                className="bg-sand rounded-2xl border border-sand-dark p-5 sm:p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-heading uppercase tracking-wider bg-wine text-sand">
                        {b.category}
                      </span>

                      {isAttended ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-heading uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Attended</span>
                        </span>
                      ) : b.booking_status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-heading uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                          <Clock className="w-3 h-3" />
                          <span>Confirmed • Upcoming</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-heading uppercase tracking-wider bg-sand-dark text-ink">
                          {b.booking_status}
                        </span>
                      )}

                      <span className="text-[11px] font-semibold text-ink/60">
                        Booking #{b.booking_id}
                      </span>
                    </div>

                    <Link
                      to={`/events/${b.event_id}`}
                      className="font-heading text-xl uppercase tracking-tight text-ink hover:text-wine transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>{b.event_title}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink/75">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-wine" />
                        <span>Hosted by {b.organizer_name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-wine" />
                        <span>{formatDateTime(b.start_time)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-wine" />
                        <span>
                          {b.venue}
                          {b.city && b.city !== 'N/A' ? `, ${b.city}` : ''}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Ticket & Payment Summary + Action */}
                  <div className="flex flex-col sm:items-end justify-between gap-3 flex-shrink-0">
                    <div className="sm:text-right">
                      <div className="font-heading text-lg text-wine">
                        {Number(b.total_amount) > 0
                          ? `₹${Number(b.total_amount).toLocaleString('en-IN')}`
                          : 'FREE'}
                      </div>
                      <div className="text-xs text-ink/70">
                        {b.ticket_quantity} {b.ticket_quantity === 1 ? 'ticket' : 'tickets'} · Payment:{' '}
                        <strong className="uppercase">{b.payment_status}</strong>
                      </div>
                    </div>

                    {b.can_review && (
                      <button
                        type="button"
                        onClick={() => setReviewTarget(b)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-wine text-sand font-heading text-xs uppercase tracking-wider font-bold hover:bg-wine-dark transition-colors shadow-sm"
                      >
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                        <span>Give 1–5 Star Review</span>
                      </button>
                    )}

                    {b.booking_status === 'pending' && !b.is_paid && b.event_status === 'published' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={payingId === b.booking_id}
                          onClick={() => handleCompletePayment(b, 'UPI')}
                          className="px-3.5 py-2 rounded-xl bg-wine text-sand font-heading text-[11px] uppercase tracking-wider font-bold hover:bg-wine-dark transition-colors disabled:opacity-50"
                        >
                          {payingId === b.booking_id ? 'Paying…' : 'Pay via UPI'}
                        </button>
                        <button
                          type="button"
                          disabled={payingId === b.booking_id}
                          onClick={() => handleCompletePayment(b, 'Net Banking')}
                          className="px-3.5 py-2 rounded-xl border border-sand-dark bg-sand text-ink font-heading text-[11px] uppercase tracking-wider font-bold hover:bg-sand-dark/40 transition-colors disabled:opacity-50"
                        >
                          Net Banking
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Existing Review Display */}
                {hasReview && (
                  <div className="pt-4 border-t border-sand-dark space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-heading uppercase tracking-wider text-wine">
                          Your Review
                        </span>
                        <StarRating value={b.review.rating} readOnly size="sm" showLabel />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewTarget(b)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-sand-dark text-xs font-semibold text-ink hover:bg-wine hover:text-sand hover:border-wine transition-colors"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b.review)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-red-300 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-700 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                    {b.review.comment && (
                      <p className="text-xs sm:text-sm text-ink/85 leading-relaxed">
                        {b.review.comment}
                      </p>
                    )}

                    {b.review.improvement_scope && (
                      <div className="rounded-xl bg-amber-50/80 border border-amber-300/70 p-3 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-heading uppercase tracking-wider text-amber-900">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-700" />
                          <span>Scope for Improvement</span>
                        </div>
                        <p className="text-xs text-ink/85 leading-relaxed">
                          {b.review.improvement_scope}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Review Modal */}
      <ReviewModal
        isOpen={Boolean(reviewTarget)}
        eventTitle={reviewTarget?.event_title}
        organizerName={reviewTarget?.organizer_name}
        initialReview={reviewTarget?.review}
        submitting={savingReview}
        onSubmit={handleSaveReview}
        onClose={() => setReviewTarget(null)}
      />

      {/* Delete Review Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Review"
        message="Are you sure you want to delete your review for this event?"
        confirmText="Delete Review"
        isLoading={deletingReview}
        onConfirm={handleDeleteReview}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
