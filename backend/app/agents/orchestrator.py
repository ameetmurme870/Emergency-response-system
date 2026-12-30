"""Multi-Agent Orchestrator: coordinates Triage -> Spatial -> Dispatch and streams live updates."""

import json
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.agents.dispatch_agent import run_dispatch_agent
from app.agents.spatial_agent import run_spatial_agent
from app.agents.triage_agent import run_triage_agent
from app.models import Incident, User
from app.ws_manager import ws_manager


def _append_log(incident: Incident, entry: dict) -> list[dict]:
    try:
        logs = json.loads(incident.agent_log_json or "[]")
    except json.JSONDecodeError:
        logs = []
    logs.append(entry)
    incident.agent_log_json = json.dumps(logs)
    return logs


async def _emit_agent_step(user_id: int, incident_id: str, step: dict) -> None:
    payload = {"type": "agent_step", "incident_id": incident_id, "step": step}
    await ws_manager.broadcast(f"user:{user_id}", payload)
    await ws_manager.broadcast(f"incident:{incident_id}", payload)
    await ws_manager.broadcast(f"track:{incident_id}", payload)


async def execute_emergency_pipeline(
    db: Session,
    user: User,
    incident: Incident,
    g_force: float = 1.0,
    gyro_magnitude: float = 0.0,
    distress_transcript: str = "",
    countdown_expired: bool = True,
) -> Incident:
    """Run Triage -> Spatial -> Dispatch sequentially and broadcast live progress."""
    incident.status = "escalated"
    db.commit()

    # 1. Triage Agent
    triage_start = {
        "agent": "Triage Agent",
        "status": "running",
        "detail": "Analyzing sensor G-force, gyroscope delta, audio distress, and countdown...",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_log(incident, triage_start)
    db.commit()
    await _emit_agent_step(user.id, incident.id, triage_start)

    triage_res = await run_triage_agent(
        trigger_type=incident.trigger_type,
        g_force=g_force,
        gyro_magnitude=gyro_magnitude,
        audio_distress_detected=incident.audio_distress_detected,
        distress_transcript=distress_transcript,
        countdown_expired=countdown_expired,
    )
    incident.severity = triage_res.severity
    triage_done = {
        "agent": "Triage Agent",
        "status": "completed",
        "severity": triage_res.severity,
        "provider": triage_res.provider,
        "detail": triage_res.reasoning,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_log(incident, triage_done)
    db.commit()
    await _emit_agent_step(user.id, incident.id, triage_done)

    # 2. Spatial Agent
    spatial_start = {
        "agent": "Spatial Agent",
        "status": "running",
        "detail": f"Reverse-geocoding ({incident.latitude:.5f}, {incident.longitude:.5f}) and locating hospital & police...",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_log(incident, spatial_start)
    db.commit()
    await _emit_agent_step(user.id, incident.id, spatial_start)

    spatial_res = await run_spatial_agent(incident.latitude, incident.longitude)
    incident.address = spatial_res.address
    incident.nearest_hospital_json = json.dumps(spatial_res.nearest_hospital)
    incident.nearest_police_json = json.dumps(spatial_res.nearest_police)
    incident.eta_minutes = spatial_res.eta_minutes
    spatial_done = {
        "agent": "Spatial Agent",
        "status": "completed",
        "provider": spatial_res.provider,
        "detail": spatial_res.reasoning,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_log(incident, spatial_done)
    db.commit()
    await _emit_agent_step(user.id, incident.id, spatial_done)

    # 3. Dispatch Agent
    dispatch_start = {
        "agent": "Dispatch Agent",
        "status": "running",
        "detail": "Composing emergency message and dispatching Voice/SMS/WhatsApp alerts...",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_log(incident, dispatch_start)
    db.commit()
    await _emit_agent_step(user.id, incident.id, dispatch_start)

    alerts, dispatch_reason, dispatch_provider = await run_dispatch_agent(
        db=db,
        user=user,
        incident=incident,
        hospital_name=spatial_res.nearest_hospital.get("name", "Nearest Hospital"),
        eta_minutes=spatial_res.eta_minutes,
    )
    dispatch_done = {
        "agent": "Dispatch Agent",
        "status": "completed",
        "provider": dispatch_provider,
        "alerts_count": len(alerts),
        "detail": dispatch_reason,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _append_log(incident, dispatch_done)
    db.commit()
    db.refresh(incident)
    await _emit_agent_step(user.id, incident.id, dispatch_done)

    await ws_manager.broadcast(
        f"user:{user.id}",
        {"type": "incident_dispatched", "incident_id": incident.id, "status": incident.status},
    )
    await ws_manager.broadcast(
        f"incident:{incident.id}",
        {"type": "incident_dispatched", "incident_id": incident.id, "status": incident.status},
    )
    return incident
