import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Ticket,
  User,
  Star,
  Tag,
  CheckCircle2,
  Info,
  MessageSquarePlus,
} from 'lucide-react';
import { eventsApi, reviewsApi, bookingsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StarRating from '../components/StarRating';
import ReviewForm from '../components/ReviewForm';
import ReviewCard from '../components/ReviewCard';
import PaymentModal from '../components/PaymentModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { Skeleton } from '../components/Skeleton';
import { SEED_EVENTS } from '../data/seedData';

function formatEventDateTime(value) {
  if (!value) return 'Date TBA';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [event, setEvent] = useState(null);
  const [reviewSummary, setReviewSummary] = useState({
    avg_rating: null,
    review_count: 0,
    rating_breakdown: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
    reviews: [],
  });
  const [eligibility, setEligibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Booking state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [isBookingSeat, setIsBookingSeat] = useState(false);

  // Review state
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingMyReview, setEditingMyReview] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingReview, setDeletingReview] = useState(false);

  const loadEventAndReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [eventData, reviewsData] = await Promise.all([
        eventsApi.getById(id),
        reviewsApi.getByEvent(id).catch(() => ({
          avg_rating: null,
          review_count: 0,
          rating_breakdown: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
          reviews: [],
        })),
      ]);

      setEvent(eventData);
      setReviewSummary(reviewsData);

      if (user) {
        const elig = await reviewsApi.getEligibility(id).catch(() => null);
        setEligibility(elig);
      } else {
        setEligibility(null);
      }
    } catch (err) {
      const fallback = SEED_EVENTS.find((e) => String(e.event_id) === String(id));
      if (fallback) {
        setEvent(fallback);
      } else {
        setError(err.status === 404 ? `Event #${id} does not exist.` : err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    loadEventAndReviews();
  }, [loadEventAndReviews]);

  const handleBookClick = () => {
    if (!user) {
      toast.error('Please log in to book tickets.');
      navigate('/login');
      return;
    }
    setBookingModalOpen(true);
  };

  const handlePay = async (paymentMethod, quantity) => {
    if (!event) return;
    setIsBookingSeat(true);
    try {
      const booking = await bookingsApi.create({
        event_id: event.event_id ?? event.id,
        ticket_quantity: quantity,
      });
      await bookingsApi.pay({
        booking_id: booking.booking_id,
        payment_method: paymentMethod,
      });
      toast.success(
        `Booking confirmed! ${quantity} ticket${quantity > 1 ? 's' : ''} for "${event.title}" paid via ${paymentMethod}.`
      );
      setBookingModalOpen(false);
      await loadEventAndReviews();
    } catch (err) {
      toast.error(err.message || 'Booking failed. Please try again.');
    } finally {
      setIsBookingSeat(false);
    }
  };

  const handleCreateOrUpdateReview = async (payload) => {
    setSubmittingReview(true);
    try {
      if (editingMyReview && eligibility?.existing_review?.review_id) {
        await reviewsApi.update(eligibility.existing_review.review_id, payload);
        toast.success('Your review has been updated.');
        setEditingMyReview(false);
      } else {
        await reviewsApi.create({
          event_id: Number(id),
          ...payload,
        });
        toast.success('Thank you! Your review has been submitted.');
      }
      await loadEventAndReviews();
    } catch (err) {
      toast.error(err.message || 'Could not save your review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const confirmDeleteReview = async () => {
    if (!deleteTarget) return;
    setDeletingReview(true);
    try {
      await reviewsApi.delete(deleteTarget.review_id);
      toast.success('Your review was deleted.');
      setDeleteTarget(null);
      setEditingMyReview(false);
      await loadEventAndReviews();
    } catch (err) {
      toast.error(err.message || 'Could not delete review.');
    } finally {
      setDeletingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6 w-full">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-64 w-full" />
          <div className="md:col-span-2 space-y-4">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 w-full">
        <EmptyState
          title="Event Not Found"
          description={error || 'The requested event could not be loaded.'}
          actionLabel="Back to Events"
          onAction={() => navigate('/events')}
        />
      </div>
    );
  }

  const remaining =
    event.capacity != null
      ? Math.max(0, Number(event.capacity) - Number(event.tickets_sold || 0))
      : null;
  const priceText =
    Number(event.ticket_price ?? event.price ?? 0) === 0
      ? 'Free Admission'
      : `₹${Number(event.ticket_price ?? event.price).toLocaleString('en-IN')}`;
  const isPublished = String(event.status || '').toLowerCase() === 'published';
  const eventEnded =
    String(event.status || '').toLowerCase() === 'completed' ||
    (event.end_time && new Date(event.end_time) <= new Date());
  const organizerName = event.organizer_name || event.organizer || 'Event Organizer';

  const avgRating = reviewSummary.avg_rating ?? event.avg_rating ?? null;
  const reviewCount = reviewSummary.review_count ?? event.review_count ?? 0;
  const breakdown = reviewSummary.rating_breakdown || {
    '5': 0,
    '4': 0,
    '3': 0,
    '2': 0,
    '1': 0,
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 w-full space-y-10 animate-fadeIn">
      {/* Back navigation */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-wine hover:text-wine-dark transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Events</span>
        </Link>

        {user && (
          <Link
            to="/my-bookings"
            className="inline-flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-ink/80 hover:text-wine transition-colors"
          >
            <Ticket className="w-4 h-4" />
            <span>My Bookings</span>
          </Link>
        )}
      </div>

      {/* Event Hero Card */}
      <div className="bg-wine text-sand rounded-2xl border-2 border-wine-dark shadow-poster p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {event.category && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sand text-wine text-xs font-heading uppercase tracking-wider font-bold">
                <Tag className="w-3 h-3" />
                <span>{event.category}</span>
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-wine-dark border border-sand/30 text-sand text-xs font-heading uppercase tracking-wider">
              {event.status}
            </span>
          </div>

          <div className="inline-flex items-center gap-2 bg-wine-dark/90 border border-sand/30 px-3.5 py-1.5 rounded-xl">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span className="font-heading text-sm">
              {avgRating != null ? Number(avgRating).toFixed(1) : 'New'}
            </span>
            <span className="text-xs text-sand/75">
              ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="font-heading text-3xl sm:text-5xl uppercase tracking-tight text-sand">
            {event.title}
          </h1>
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm text-sand/85 font-medium">
            <User className="w-4 h-4 text-sand/75" />
            <span>
              Hosted by <strong className="text-sand">{organizerName}</strong>
            </span>
          </div>
        </div>

        {event.description && (
          <p className="text-sm sm:text-base text-sand/85 leading-relaxed max-w-3xl">
            {event.description}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-sand/20 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-sand/80 mt-0.5 flex-shrink-0" />
            <div>
              <div className="text-[10px] uppercase font-heading tracking-wider text-sand/70">
                Schedule
              </div>
              <div className="font-semibold">{formatEventDateTime(event.start_time)}</div>
              {event.end_time && (
                <div className="text-xs text-sand/75">
                  Ends {formatEventDateTime(event.end_time)}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-sand/80 mt-0.5 flex-shrink-0" />
            <div>
              <div className="text-[10px] uppercase font-heading tracking-wider text-sand/70">
                Venue
              </div>
              <div className="font-semibold">{event.venue || 'Unassigned'}</div>
              {event.city && <div className="text-xs text-sand/75">{event.city}</div>}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Users className="w-4 h-4 text-sand/80 mt-0.5 flex-shrink-0" />
            <div>
              <div className="text-[10px] uppercase font-heading tracking-wider text-sand/70">
                Availability
              </div>
              <div className="font-semibold">
                {remaining != null ? `${remaining} seats left` : `${event.capacity} capacity`}
              </div>
              <div className="text-xs text-sand/75">
                {Number(event.tickets_sold || 0)} / {event.capacity} booked
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <div className="text-left sm:text-right">
              <div className="text-[10px] uppercase font-heading tracking-wider text-sand/70">
                Ticket Price
              </div>
              <div className="font-heading text-xl text-sand">{priceText}</div>
            </div>

            {isPublished && !eventEnded && (remaining === null || remaining > 0) && (
              <button
                type="button"
                onClick={handleBookClick}
                className="px-5 py-3 rounded-xl bg-sand text-wine font-heading text-xs uppercase tracking-wider font-bold hover:bg-sand-dark transition-colors shadow-md"
              >
                Book Seat
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Ratings & Reviews Section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-sand-dark">
          <div>
            <span className="text-xs font-heading uppercase tracking-widest text-wine block mb-1">
              Attendee Feedback
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl uppercase tracking-tight text-ink">
              REVIEWS & RATINGS
            </h2>
          </div>
          <p className="text-xs text-ink/70">
            Verified attendees can rate 1–5 stars, write a review, and suggest scope for improvement.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left Column: Rating Summary + Breakdown */}
          <div className="bg-sand rounded-2xl border border-sand-dark p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-4">
              <div className="text-5xl font-heading text-wine leading-none">
                {avgRating != null ? Number(avgRating).toFixed(1) : '—'}
              </div>
              <div className="space-y-1">
                <StarRating value={avgRating || 0} readOnly size="md" />
                <div className="text-xs font-semibold text-ink/70">
                  Based on {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-sand-dark">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = Number(breakdown[String(star)] || 0);
                const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 font-heading text-ink flex items-center gap-0.5">
                      {star}
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-sand-dark overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-ink/70 font-semibold">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Review Form / Eligibility Banner + Reviews List */}
          <div className="lg:col-span-2 space-y-6">
            {/* Eligibility & Review Submission Box */}
            {!user ? (
              <div className="bg-sand rounded-2xl border border-sand-dark p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-wine flex-shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-ink/80">
                    <strong className="font-heading uppercase text-xs tracking-wider text-ink block mb-0.5">
                      Attended this event?
                    </strong>
                    Sign in to submit a 1–5 star rating, write your review, and share improvement suggestions with {organizerName}.
                  </div>
                </div>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-wine text-sand font-heading text-xs uppercase tracking-wider font-bold hover:bg-wine-dark transition-colors whitespace-nowrap"
                >
                  Sign In to Review
                </Link>
              </div>
            ) : eligibility?.existing_review ? (
              <div className="bg-sand rounded-2xl border-2 border-wine/30 p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-heading uppercase tracking-wider text-wine">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Your Review for This Event</span>
                </div>

                {editingMyReview ? (
                  <ReviewForm
                    initialReview={eligibility.existing_review}
                    onSubmit={handleCreateOrUpdateReview}
                    onCancel={() => setEditingMyReview(false)}
                    submitting={submittingReview}
                  />
                ) : (
                  <ReviewCard
                    review={eligibility.existing_review}
                    isOwner
                    onEdit={() => setEditingMyReview(true)}
                    onDelete={(rev) => setDeleteTarget(rev)}
                  />
                )}
              </div>
            ) : eligibility?.can_review ? (
              <div className="bg-sand rounded-2xl border-2 border-wine/30 p-6 space-y-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-wine/10 text-wine flex items-center justify-center">
                    <MessageSquarePlus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-heading text-base uppercase tracking-tight text-ink">
                      Share Your Experience
                    </h3>
                    <p className="text-xs text-ink/70">
                      You attended this event hosted by {organizerName}. Rate 1–5 stars and suggest any scope for improvement.
                    </p>
                  </div>
                </div>

                <ReviewForm
                  onSubmit={handleCreateOrUpdateReview}
                  submitting={submittingReview}
                />
              </div>
            ) : (
              <div className="bg-sand rounded-2xl border border-sand-dark p-5 flex items-start gap-3 shadow-sm">
                <Info className="w-5 h-5 text-wine flex-shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-ink/80">
                  <strong className="font-heading uppercase text-xs tracking-wider text-ink block mb-0.5">
                    Review Eligibility
                  </strong>
                  {eligibility?.reason ||
                    'Only users with a confirmed, paid booking who attended this event can submit a review.'}
                </div>
              </div>
            )}

            {/* All Reviews List */}
            <div className="space-y-4">
              {reviewSummary.reviews && reviewSummary.reviews.length > 0 ? (
                reviewSummary.reviews.map((rev) => {
                  const isOwn = user && String(rev.user_id) === String(user.user_id);
                  if (isOwn && eligibility?.existing_review) {
                    return null;
                  }
                  return (
                    <ReviewCard
                      key={rev.review_id}
                      review={rev}
                      isOwner={isOwn}
                      onEdit={() => setEditingMyReview(true)}
                      onDelete={(r) => setDeleteTarget(r)}
                    />
                  );
                })
              ) : (
                <div className="bg-sand rounded-2xl border border-dashed border-sand-dark p-8 text-center text-sm text-ink/65">
                  No attendee reviews yet. Once attendees complete this event, their ratings and improvement suggestions will appear here.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Payment Modal */}
      {bookingModalOpen && (
        <PaymentModal
          event={event}
          remaining={remaining ?? undefined}
          isProcessing={isBookingSeat}
          onPay={handlePay}
          onClose={() => setBookingModalOpen(false)}
        />
      )}

      {/* Delete Review Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Review"
        message="Are you sure you want to delete your review and rating for this event?"
        confirmText="Delete Review"
        isLoading={deletingReview}
        onConfirm={confirmDeleteReview}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
