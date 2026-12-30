"""Hardware Sensor (ESP32+MPU6050) and GSM Fallback (SIM800) endpoints."""

import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.agents.orchestrator import execute_emergency_pipeline
from app.auth import get_optional_user, parse_user_settings
from app.config import get_settings
from app.database import get_db
from app.models import Incident, SensorEvent, User
from app.services.detection import evaluate_sensor_reading
from app.schemas import GsmFallbackPayload, SensorPayload
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api", tags=["hardware"])


@router.post("/sensor")
async def ingest_sensor(
    payload: SensorPayload,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Ingestion endpoint for ESP32 + MPU6050 or browser DeviceMotion readings.
    Evaluates impact/fall thresholds and creates a verifying/escalated incident if triggered.
    """
    user = current_user
    if not user and payload.user_id:
        user = db.get(User, payload.user_id)
    if not user:
        user = db.query(User).filter(User.role == "user").first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No target user found")

    user_settings = parse_user_settings(user)
    detection = evaluate_sensor_reading(
        ax=payload.ax,
        ay=payload.ay,
        az=payload.az,
        gx=payload.gx,
        gy=payload.gy,
        gz=payload.gz,
        impact_g_threshold=user_settings.impact_g_threshold,
        gyro_dps_threshold=user_settings.gyro_dps_threshold,
    )

    sensor_row = SensorEvent(
        user_id=user.id,
        source=payload.source,
        ax=payload.ax,
        ay=payload.ay,
        az=payload.az,
        gx=payload.gx,
        gy=payload.gy,
        gz=payload.gz,
        g_force=detection.g_force,
        fall_detected=detection.fall_detected,
        raw_json=json.dumps(payload.model_dump()),
    )
    db.add(sensor_row)
    db.commit()
    db.refresh(sensor_row)

    incident_id = None
    if detection.triggered:
        incident = Incident(
            user_id=user.id,
            trigger_type=detection.trigger_type,
            severity="Suspicious",
            status="verifying",
            latitude=payload.latitude,
            longitude=payload.longitude,
        )
        db.add(incident)
        db.commit()
        db.refresh(incident)
        sensor_row.incident_id = incident.id
        db.commit()
        incident_id = incident.id

        await ws_manager.broadcast(
            f"user:{user.id}",
            {
                "type": "sensor_alert",
                "incident_id": incident.id,
                "trigger_type": detection.trigger_type,
                "g_force": detection.g_force,
                "reason": detection.reason,
                "countdown_seconds": user_settings.countdown_seconds,
            },
        )

        if payload.auto_escalate:
            await execute_emergency_pipeline(
                db=db,
                user=user,
                incident=incident,
                g_force=detection.g_force,
                gyro_magnitude=detection.gyro_magnitude,
                countdown_expired=True,
            )

    return {
        "triggered": detection.triggered,
        "trigger_type": detection.trigger_type,
        "g_force": detection.g_force,
        "gyro_magnitude": detection.gyro_magnitude,
        "reason": detection.reason,
        "incident_id": incident_id,
    }


@router.post("/gsm-fallback")
async def gsm_fallback(payload: GsmFallbackPayload, db: Session = Depends(get_db)):
    """
    SIM800 / ESP32 GSM module fallback endpoint when mobile data is unavailable.
    """
    settings = get_settings()
    if (not settings.demo_mode and payload.secret != settings.gsm_shared_secret) or (
        payload.secret and payload.secret != settings.gsm_shared_secret
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid GSM secret")

    user = None
    if payload.user_id:
        user = db.get(User, payload.user_id)
    if not user and payload.phone:
        user = db.query(User).filter(User.phone == payload.phone).first()
    if not user:
        user = db.query(User).filter(User.role == "user").first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found for GSM fallback")

    incident = Incident(
        user_id=user.id,
        trigger_type="gsm_fallback",
        severity="Critical",
        status="escalated",
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    await execute_emergency_pipeline(
        db=db,
        user=user,
        incident=incident,
        g_force=1.0,
        distress_transcript=payload.message,
        countdown_expired=True,
    )

    return {
        "status": "dispatched",
        "incident_id": incident.id,
        "track_url": f"{settings.public_app_url.rstrip('/')}/track/{incident.id}",
    }
