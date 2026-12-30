"""Prank Prevention – 3-Strike Rule service."""

from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models import Incident, Strike, User

MAX_STRIKES = 3


def record_strike(db: Session, user: User, incident: Incident, reason: str) -> Strike:
    """
    Record an active strike for an unverified / cancelled-after-escalation SOS.
    At 3 active strikes, blacklist the user (disables authority 112 escalation,
    while still allowing personal family alerts).
    """
    strike = Strike(
        user_id=user.id,
        incident_id=incident.id,
        reason=reason,
        active=True,
    )
    db.add(strike)
    incident.status = "strike"

    active_count = (
        db.query(Strike).filter(Strike.user_id == user.id, Strike.active.is_(True)).count() + 1
    )
    user.strike_count = active_count
    if active_count >= MAX_STRIKES:
        user.is_blacklisted = True

    db.commit()
    db.refresh(strike)
    db.refresh(user)
    return strike


def reset_user_strikes(db: Session, target_user: User, admin_user: User) -> User:
    """Clear active strikes and remove blacklist status after admin review."""
    now = datetime.now(timezone.utc)
    active_strikes = (
        db.query(Strike)
        .filter(Strike.user_id == target_user.id, Strike.active.is_(True))
        .all()
    )
    for s in active_strikes:
        s.active = False
        s.reviewed_by = admin_user.id
        s.reviewed_at = now

    target_user.strike_count = 0
    target_user.is_blacklisted = False
    db.commit()
    db.refresh(target_user)
    return target_user
