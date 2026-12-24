import logging
from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

try:
    from backend.routes.auth import get_current_user
except ImportError:
    from routes.auth import get_current_user

try:
    from backend.database import engine, get_db
except ImportError:
    from database import engine, get_db


router = APIRouter(
    prefix="/api/reviews",
    tags=["Reviews"]
)

logger = logging.getLogger("eventilion_api")

_PAID_STATUSES_SQL = "('paid', 'completed', 'complete', 'success', 'successful')"
_improvement_scope_verified = False


def ensure_improvement_scope_column():
    """Ensure the reviews table has the improvement_scope column."""
    global _improvement_scope_verified
    if _improvement_scope_verified:
        return

    try:
        with engine.begin() as conn:
            exists = conn.execute(
                text("""
                    SELECT 1
                    FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = 'reviews'
                      AND column_name = 'improvement_scope'
                    LIMIT 1
                """)
            ).scalar_one_or_none()

            if not exists:
                conn.execute(
                    text("ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS improvement_scope TEXT;")
                )
        _improvement_scope_verified = True
    except Exception as exc:
        logger.warning("Could not verify/add improvement_scope column on reviews: %s", exc)


def _clean_optional_text(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def _parse_int_id(value: Union[int, str], field_name: str = "id") -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name}."
        )
    if parsed <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name}."
        )
    return parsed


def _serialize_review(row) -> dict:
    item = dict(row)
    if item.get("user_id") is not None:
        item["user_id"] = str(item["user_id"])
    return item


def _check_attendance_eligibility(db: Session, user_id: str, event_id: int) -> dict:
    """Check whether a user booked, paid for, and attended an event."""
    event_row = db.execute(
        text("""
            SELECT
                e.event_id,
                e.status AS event_status,
                (e.end_time <= CURRENT_TIMESTAMP OR LOWER(e.status) = 'completed') AS event_ended
            FROM events e
            WHERE e.event_id = :event_id
            LIMIT 1
        """),
        {"event_id": event_id},
    ).mappings().one_or_none()

    if event_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found."
        )

    booking_row = db.execute(
        text(f"""
            SELECT
                b.booking_id,
                LOWER(b.status) AS booking_status,
                EXISTS (
                    SELECT 1
                    FROM payments p
                    WHERE p.booking_id = b.booking_id
                      AND LOWER(p.payment_status) IN {_PAID_STATUSES_SQL}
                ) AS is_paid
            FROM bookings b
            WHERE b.user_id = :user_id
              AND b.event_id = :event_id
              AND LOWER(b.status) <> 'cancelled'
            ORDER BY
                (LOWER(b.status) = 'confirmed') DESC,
                b.booking_id DESC
            LIMIT 1
        """),
        {
            "user_id": user_id,
            "event_id": event_id,
        },
    ).mappings().one_or_none()

    has_booked = booking_row is not None
    booking_confirmed = bool(
        booking_row is not None
        and booking_row["booking_status"] == "confirmed"
        and booking_row["is_paid"]
    )
    event_status = str(event_row["event_status"] or "").lower()
    event_ended = bool(event_row["event_ended"]) and event_status != "cancelled"

    if not has_booked:
        reason = "Only users with a confirmed, paid booking who attended this event can submit a review."
    elif not booking_confirmed:
        reason = "Complete payment for your booking before submitting a review."
    elif event_status == "cancelled":
        reason = "Cancelled events cannot be reviewed."
    elif not event_ended:
        reason = "You can submit your review once the event has ended or been marked completed."
    else:
        reason = "Eligible to review."

    return {
        "event_id": event_id,
        "has_booked": has_booked,
        "booking_confirmed": booking_confirmed,
        "event_ended": event_ended,
        "can_review": booking_confirmed and event_ended,
        "reason": reason,
    }


class ReviewCreate(BaseModel):
    event_id: Union[int, str]
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=2000)
    improvement_scope: Optional[str] = Field(default=None, max_length=2000)


class ReviewUpdate(BaseModel):
    event_id: Optional[Union[int, str]] = None
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=2000)
    improvement_scope: Optional[str] = Field(default=None, max_length=2000)


# Public: list all reviews and summary stats for an event
@router.get("/event/{event_id}")
def get_event_reviews(event_id: int, db: Session = Depends(get_db)):
    ensure_improvement_scope_column()

    try:
        event = db.execute(
            text("""
                SELECT
                    e.event_id,
                    e.title,
                    e.organizer_id,
                    COALESCE(org.full_name, 'Event Organizer') AS organizer_name
                FROM events e
                LEFT JOIN public.profiles org ON org.id = e.organizer_id
                WHERE e.event_id = :event_id
            """),
            {"event_id": event_id},
        ).mappings().one_or_none()

        if event is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found."
            )

        rows = db.execute(
            text("""
                SELECT
                    r.review_id,
                    r.user_id,
                    r.event_id,
                    r.rating,
                    r.comment,
                    r.improvement_scope,
                    r.review_date,
                    COALESCE(p.full_name, 'Verified Attendee') AS reviewer_name
                FROM reviews r
                LEFT JOIN public.profiles p ON p.id = r.user_id
                WHERE r.event_id = :event_id
                ORDER BY r.review_date DESC, r.review_id DESC
            """),
            {"event_id": event_id},
        ).mappings().all()

        reviews = [_serialize_review(row) for row in rows]
        breakdown = {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}
        total_rating = 0

        for rev in reviews:
            star = int(rev["rating"])
            total_rating += star
            key = str(star)
            if key in breakdown:
                breakdown[key] += 1

        review_count = len(reviews)
        avg_rating = round(total_rating / review_count, 2) if review_count > 0 else None

        return {
            "event_id": event["event_id"],
            "event_title": event["title"],
            "organizer_id": str(event["organizer_id"]) if event["organizer_id"] else None,
            "organizer_name": event["organizer_name"],
            "avg_rating": avg_rating,
            "review_count": review_count,
            "rating_breakdown": breakdown,
            "reviews": reviews,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Could not load event reviews")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load event reviews."
        )


# Authenticated: check whether the current user can review an event
@router.get("/eligibility/{event_id}")
def get_review_eligibility(
    event_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    ensure_improvement_scope_column()
    user_id = str(current_user.id)

    try:
        eligibility = _check_attendance_eligibility(db, user_id, event_id)
        existing_row = db.execute(
            text("""
                SELECT
                    r.review_id,
                    r.user_id,
                    r.event_id,
                    r.rating,
                    r.comment,
                    r.improvement_scope,
                    r.review_date,
                    COALESCE(p.full_name, 'Verified Attendee') AS reviewer_name
                FROM reviews r
                LEFT JOIN public.profiles p ON p.id = r.user_id
                WHERE r.user_id = :user_id
                  AND r.event_id = :event_id
                LIMIT 1
            """),
            {"user_id": user_id, "event_id": event_id},
        ).mappings().one_or_none()

        existing_review = _serialize_review(existing_row) if existing_row else None
        if existing_review:
            eligibility["can_review"] = False
            eligibility["reason"] = "You have already reviewed this event."

        return {
            **eligibility,
            "existing_review": existing_review,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Could not check review eligibility")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not verify review eligibility."
        )


# Authenticated: list current user's submitted reviews
@router.get("/mine")
def list_my_reviews(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    ensure_improvement_scope_column()
    user_id = str(current_user.id)

    try:
        rows = db.execute(
            text("""
                SELECT
                    r.review_id,
                    r.user_id,
                    r.event_id,
                    r.rating,
                    r.comment,
                    r.improvement_scope,
                    r.review_date,
                    e.title AS event_title,
                    e.start_time,
                    e.end_time,
                    COALESCE(v.name, 'Unassigned') AS venue_name,
                    COALESCE(org.full_name, 'Event Organizer') AS organizer_name
                FROM reviews r
                JOIN events e ON e.event_id = r.event_id
                LEFT JOIN venues v ON v.venue_id = e.venue_id
                LEFT JOIN public.profiles org ON org.id = e.organizer_id
                WHERE r.user_id = :user_id
                ORDER BY r.review_date DESC, r.review_id DESC
            """),
            {"user_id": user_id},
        ).mappings().all()

        return [_serialize_review(row) for row in rows]
    except Exception:
        logger.exception("Could not load user's reviews")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load your reviews."
        )


# Authenticated: organizer summary of attendee reviews and improvement suggestions
@router.get("/organizer/summary")
def list_organizer_reviews(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    ensure_improvement_scope_column()
    user_id = str(current_user.id)

    try:
        rows = db.execute(
            text("""
                SELECT
                    r.review_id,
                    r.user_id,
                    r.event_id,
                    r.rating,
                    r.comment,
                    r.improvement_scope,
                    r.review_date,
                    e.title AS event_title,
                    COALESCE(p.full_name, 'Verified Attendee') AS reviewer_name
                FROM reviews r
                JOIN events e ON e.event_id = r.event_id
                LEFT JOIN public.profiles p ON p.id = r.user_id
                WHERE e.organizer_id = :user_id
                ORDER BY r.review_date DESC, r.review_id DESC
            """),
            {"user_id": user_id},
        ).mappings().all()

        return [_serialize_review(row) for row in rows]
    except Exception:
        logger.exception("Could not load organizer reviews")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load organizer reviews."
        )


# Create a review
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_review(
    review: ReviewCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    ensure_improvement_scope_column()
    user_id = str(current_user.id)
    event_id = _parse_int_id(review.event_id, "event_id")

    try:
        # 1. Verify confirmed booking, successful payment,
        #    and that the event has ended or been marked completed.
        eligibility = _check_attendance_eligibility(db, user_id, event_id)
        if not eligibility["can_review"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=eligibility["reason"],
            )

        # 2. Prevent duplicate reviews for the same event.
        existing_review = db.execute(
            text("""
                SELECT review_id
                FROM reviews
                WHERE user_id = :user_id
                  AND event_id = :event_id
                LIMIT 1
            """),
            {
                "user_id": user_id,
                "event_id": event_id,
            }
        ).scalar_one_or_none()

        if existing_review is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You have already reviewed this event."
            )

        # 3. Insert the review.
        result = db.execute(
            text("""
                INSERT INTO reviews (
                    user_id,
                    event_id,
                    rating,
                    comment,
                    improvement_scope,
                    review_date
                )
                VALUES (
                    :user_id,
                    :event_id,
                    :rating,
                    :comment,
                    :improvement_scope,
                    CURRENT_TIMESTAMP
                )
                RETURNING
                    review_id,
                    user_id,
                    event_id,
                    rating,
                    comment,
                    improvement_scope,
                    review_date
            """),
            {
                "user_id": user_id,
                "event_id": event_id,
                "rating": review.rating,
                "comment": _clean_optional_text(review.comment),
                "improvement_scope": _clean_optional_text(review.improvement_scope),
            }
        ).mappings().one()

        reviewer_name = db.execute(
            text("SELECT COALESCE(full_name, 'Verified Attendee') FROM public.profiles WHERE id = :user_id"),
            {"user_id": user_id},
        ).scalar_one_or_none() or "Verified Attendee"

        db.commit()

        payload = _serialize_review(result)
        payload["reviewer_name"] = reviewer_name

        return {
            "message": "Review submitted successfully.",
            "review": payload,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        logger.exception("Could not submit review")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not submit review."
        )


# Edit an existing review
@router.put("/{review_id}")
def update_review(
    review_id: str,
    review: ReviewUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    ensure_improvement_scope_column()
    user_id = str(current_user.id)
    parsed_review_id = _parse_int_id(review_id, "review_id")

    try:
        result = db.execute(
            text("""
                UPDATE reviews
                SET rating = :rating,
                    comment = :comment,
                    improvement_scope = :improvement_scope
                WHERE review_id = :review_id
                  AND user_id = :user_id
                RETURNING
                    review_id,
                    user_id,
                    event_id,
                    rating,
                    comment,
                    improvement_scope,
                    review_date
            """),
            {
                "review_id": parsed_review_id,
                "user_id": user_id,
                "rating": review.rating,
                "comment": _clean_optional_text(review.comment),
                "improvement_scope": _clean_optional_text(review.improvement_scope),
            }
        ).mappings().one_or_none()

        if result is None:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Review not found or you do not own this review."
            )

        reviewer_name = db.execute(
            text("SELECT COALESCE(full_name, 'Verified Attendee') FROM public.profiles WHERE id = :user_id"),
            {"user_id": user_id},
        ).scalar_one_or_none() or "Verified Attendee"

        db.commit()

        payload = _serialize_review(result)
        payload["reviewer_name"] = reviewer_name

        return {
            "message": "Review updated successfully.",
            "review": payload,
        }

    except HTTPException:
        raise

    except Exception:
        db.rollback()
        logger.exception("Could not update review")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update review."
        )


# Delete your own review
@router.delete("/{review_id}")
def delete_review(
    review_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    user_id = str(current_user.id)
    parsed_review_id = _parse_int_id(review_id, "review_id")

    try:
        deleted_id = db.execute(
            text("""
                DELETE FROM reviews
                WHERE review_id = :review_id
                  AND user_id = :user_id
                RETURNING review_id
            """),
            {
                "review_id": parsed_review_id,
                "user_id": user_id,
            }
        ).scalar_one_or_none()

        if deleted_id is None:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Review not found or you do not own this review."
            )

        db.commit()

        return {
            "message": "Review deleted successfully.",
            "review_id": str(deleted_id)
        }

    except HTTPException:
        raise

    except Exception:
        db.rollback()
        logger.exception("Could not delete review")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not delete review."
        )
