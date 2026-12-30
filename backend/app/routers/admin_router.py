"""Admin Dashboard endpoints: users, incidents, blacklist review/reset, health, analytics."""

from collections import Counter
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.agents.llm_provider import get_active_llm_mode
from app.auth import require_admin, user_to_out
from app.config import get_settings
from app.database import get_db
from app.models import Alert, Incident, Strike, User
from app.routers.incidents_router import incident_to_out
from app.services.strike_service import reset_user_strikes

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/overview")
def admin_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    users = db.query(User).order_by(User.created_at.desc()).all()
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).all()
    strikes = db.query(Strike).order_by(Strike.created_at.desc()).all()
    alerts_count = db.query(Alert).count()

    # Incidents per day chart data
    day_counts = Counter(inc.created_at.strftime("%Y-%m-%d") for inc in incidents if inc.created_at)
    incidents_per_day = [{"date": k, "count": v} for k, v in sorted(day_counts.items())[-7:]]

    total_inc = len(incidents)
    false_alarms = sum(1 for inc in incidents if inc.status in ("cancelled", "strike"))
    false_alarm_rate = round((false_alarms / total_inc) * 100, 1) if total_inc else 0.0

    return {
        "kpis": {
            "total_users": len(users),
            "blacklisted_users": sum(1 for u in users if u.is_blacklisted),
            "total_incidents": total_inc,
            "active_strikes": sum(1 for s in strikes if s.active),
            "alerts_logged": alerts_count,
            "false_alarm_rate_pct": false_alarm_rate,
        },
        "charts": {
            "incidents_per_day": incidents_per_day,
            "status_breakdown": dict(Counter(inc.status for inc in incidents)),
        },
        "system_health": {
            "env": settings.env,
            "demo_mode": settings.demo_mode,
            "production_dialing_allowed": settings.is_production_dialing_allowed,
            "llm_mode": get_active_llm_mode(),
            "twilio_configured": bool(settings.twilio_account_sid and settings.twilio_auth_token),
        },
        "users": [user_to_out(u) for u in users],
        "recent_incidents": [incident_to_out(inc) for inc in incidents[:20]],
    }


@router.post("/users/{user_id}/reset-strikes")
def admin_reset_strikes(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    updated = reset_user_strikes(db, target, admin)
    return {"message": f"Strikes reset for {updated.name}", "user": user_to_out(updated)}
