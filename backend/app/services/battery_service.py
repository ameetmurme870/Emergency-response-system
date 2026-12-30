"""Battery Guard service: auto-alert contacts at 20%, 10%, 5% once per discharge cycle."""

from sqlalchemy.orm import Session
from app.auth import parse_user_settings
from app.models import BatteryEvent, Contact, User
from app.services.twilio_service import TwilioDispatchService

THRESHOLDS = (20, 10, 5)


def evaluate_battery_report(
    db: Session,
    user: User,
    level_percent: int,
    is_charging: bool,
    discharge_cycle_id: str,
    latitude: float,
    longitude: float,
) -> dict:
    """
    Determine if a battery threshold (20, 10, or 5%) was crossed and not yet alerted
    during this discharge_cycle_id. If so, dispatch location updates to emergency contacts.
    """
    if is_charging:
        return {
            "triggered": False,
            "threshold": None,
            "alerts_sent": 0,
            "message": "Device is charging; Battery Guard monitoring paused.",
        }

    # Find the lowest threshold crossed (e.g., at 9%, check 10% and 20% -> pick most urgent unsent)
    crossed = [t for t in THRESHOLDS if level_percent <= t]
    if not crossed:
        return {
            "triggered": False,
            "threshold": None,
            "alerts_sent": 0,
            "message": f"Battery at {level_percent}% (above 20% threshold).",
        }

    # Pick the lowest crossed threshold (most urgent: 5 < 10 < 20)
    target_threshold = min(crossed)

    already_sent = (
        db.query(BatteryEvent)
        .filter(
            BatteryEvent.user_id == user.id,
            BatteryEvent.discharge_cycle_id == discharge_cycle_id,
            BatteryEvent.threshold == target_threshold,
        )
        .first()
    )
    if already_sent:
        return {
            "triggered": False,
            "threshold": target_threshold,
            "alerts_sent": 0,
            "message": f"Battery {target_threshold}% alert already sent for cycle {discharge_cycle_id}.",
        }

    contacts = db.query(Contact).filter(Contact.user_id == user.id).order_by(Contact.priority.asc()).all()
    twilio = TwilioDispatchService()
    user_settings = parse_user_settings(user)

    maps_link = f"https://www.openstreetmap.org/?mlat={latitude:.5f}&mlon={longitude:.5f}#map=16/{latitude:.5f}/{longitude:.5f}"
    body = (
        f"SafeGuard AI Battery Guard: {user.name}'s phone battery is critically low at {level_percent}% "
        f"(<= {target_threshold}%). Last known GPS: {latitude:.5f}, {longitude:.5f} ({maps_link})."
    )

    sent_count = 0
    for c in contacts:
        res = twilio.send_sms(
            recipient_name=c.name,
            recipient_phone=c.phone,
            body=body,
            user_allow_real=user_settings.allow_real_emergency_calls,
        )
        if res.status != "failed":
            sent_count += 1

    event = BatteryEvent(
        user_id=user.id,
        level_percent=level_percent,
        threshold=target_threshold,
        is_charging=is_charging,
        discharge_cycle_id=discharge_cycle_id,
        latitude=latitude,
        longitude=longitude,
        alerts_sent_count=sent_count,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    return {
        "triggered": True,
        "threshold": target_threshold,
        "alerts_sent": sent_count,
        "event_id": event.id,
        "message": f"Battery Guard alerted {sent_count} contact(s) at {target_threshold}% threshold.",
    }
