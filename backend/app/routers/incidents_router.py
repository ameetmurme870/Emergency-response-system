"""Incidents, Verification Countdown, Live Location Updates, and Public Tracking endpoints."""

import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.agents.orchestrator import execute_emergency_pipeline
from app.auth import get_current_user
from app.database import get_db
from app.models import Alert, Incident, User
from app.schemas import (
    AlertOut,
    IncidentOut,
    IncidentTriggerRequest,
    IncidentVerifyRequest,
    LocationUpdateRequest,
)
from app.services.strike_service import record_strike
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


def _safe_json(text: str, default):
    try:
        return json.loads(text) if text else default
    except json.JSONDecodeError:
        return default


def incident_to_out(inc: Incident) -> IncidentOut:
    alerts = [
        AlertOut(
            id=a.id,
            incident_id=a.incident_id,
            recipient_name=a.recipient_name,
            recipient_phone=a.recipient_phone,
            channel=a.channel,
            status=a.status,
            message_body=a.message_body,
            provider_sid=a.provider_sid,
            is_sandbox=a.is_sandbox,
            created_at=a.created_at,
        )
        for a in inc.alerts
    ]
    return IncidentOut(
        id=inc.id,
        user_id=inc.user_id,
        trigger_type=inc.trigger_type,
        severity=inc.severity,
        status=inc.status,
        latitude=inc.latitude,
        longitude=inc.longitude,
        address=inc.address,
        nearest_hospital=_safe_json(inc.nearest_hospital_json, {}),
        nearest_police=_safe_json(inc.nearest_police_json, {}),
        eta_minutes=inc.eta_minutes,
        agent_log=_safe_json(inc.agent_log_json, []),
        audio_distress_detected=inc.audio_distress_detected,
        alerts=alerts,
        created_at=inc.created_at,
        updated_at=inc.updated_at,
    )


@router.get("", response_model=list[IncidentOut])
def list_my_incidents(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Incident)
        .filter(Incident.user_id == current_user.id)
        .order_by(Incident.created_at.desc())
        .all()
    )
    return [incident_to_out(r) for r in rows]


@router.post("/trigger", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
async def trigger_incident(
    payload: IncidentTriggerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    incident = Incident(
        user_id=current_user.id,
        trigger_type=payload.trigger_type,
        severity="Suspicious",
        status="verifying",
        latitude=payload.latitude,
        longitude=payload.longitude,
        audio_distress_detected=payload.audio_distress_detected,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    if payload.skip_countdown:
        await execute_emergency_pipeline(
            db=db,
            user=current_user,
            incident=incident,
            g_force=payload.g_force,
            gyro_magnitude=payload.gyro_magnitude,
            distress_transcript=payload.distress_transcript,
            countdown_expired=True,
        )
        db.refresh(incident)

    return incident_to_out(incident)


@router.post("/{incident_id}/verify", response_model=IncidentOut)
async def verify_incident(
    incident_id: str,
    payload: IncidentVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    incident = (
        db.query(Incident)
        .filter(Incident.id == incident_id, Incident.user_id == current_user.id)
        .first()
    )
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")

    if payload.latitude is not None and payload.longitude is not None:
        incident.latitude = payload.latitude
        incident.longitude = payload.longitude
    if payload.audio_distress_detected:
        incident.audio_distress_detected = True

    if payload.outcome == "cancelled_safe":
        incident.status = "cancelled"
        incident.severity = "Normal"
        db.commit()
        db.refresh(incident)
        return incident_to_out(incident)

    if payload.outcome == "cancelled_after_escalation":
        record_strike(
            db=db,
            user=current_user,
            incident=incident,
            reason="User cancelled SOS after emergency escalation/dispatch.",
        )
        db.refresh(incident)
        return incident_to_out(incident)

    if payload.outcome == "resolved_real":
        incident.status = "resolved_real"
        db.commit()
        db.refresh(incident)
        return incident_to_out(incident)

    # escalate_now
    await execute_emergency_pipeline(
        db=db,
        user=current_user,
        incident=incident,
        distress_transcript=payload.distress_transcript,
        countdown_expired=True,
    )
    db.refresh(incident)
    return incident_to_out(incident)


@router.post("/{incident_id}/location")
async def update_incident_location(
    incident_id: str,
    payload: LocationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    incident = (
        db.query(Incident)
        .filter(Incident.id == incident_id, Incident.user_id == current_user.id)
        .first()
    )
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    incident.latitude = payload.latitude
    incident.longitude = payload.longitude
    db.commit()

    await ws_manager.broadcast(
        f"track:{incident.id}",
        {
            "type": "location_update",
            "incident_id": incident.id,
            "latitude": incident.latitude,
            "longitude": incident.longitude,
        },
    )
    return {"status": "updated", "latitude": incident.latitude, "longitude": incident.longitude}


@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident or (incident.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    return incident_to_out(incident)


@router.get("/public/{incident_id}")
def get_public_tracking(incident_id: str, db: Session = Depends(get_db)):
    """Public live-tracking payload for /track/{id} (no login required)."""
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracking session not found")
    user = db.get(User, incident.user_id)
    return {
        "incident_id": incident.id,
        "victim_name": user.name if user else "SafeGuard User",
        "blood_group": user.blood_group if user else "",
        "trigger_type": incident.trigger_type,
        "severity": incident.severity,
        "status": incident.status,
        "latitude": incident.latitude,
        "longitude": incident.longitude,
        "address": incident.address,
        "nearest_hospital": _safe_json(incident.nearest_hospital_json, {}),
        "nearest_police": _safe_json(incident.nearest_police_json, {}),
        "eta_minutes": incident.eta_minutes,
        "updated_at": incident.updated_at,
    }
