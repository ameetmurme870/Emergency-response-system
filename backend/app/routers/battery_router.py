"""Battery Guard reporting endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import BatteryEvent, User
from app.schemas import BatteryReportRequest
from app.services.battery_service import evaluate_battery_report

router = APIRouter(prefix="/api/battery", tags=["battery"])


@router.post("/report")
def report_battery(
    payload: BatteryReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return evaluate_battery_report(
        db=db,
        user=current_user,
        level_percent=payload.level_percent,
        is_charging=payload.is_charging,
        discharge_cycle_id=payload.discharge_cycle_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )


@router.get("/events")
def list_battery_events(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(BatteryEvent)
        .filter(BatteryEvent.user_id == current_user.id)
        .order_by(BatteryEvent.created_at.desc())
        .limit(25)
        .all()
    )
    return rows
