"""Dispatch Agent: composes emergency messages and triggers Voice, SMS, and WhatsApp alerts."""

from sqlalchemy.orm import Session
from app.agents.llm_provider import generate_text_with_fallback
from app.auth import parse_user_settings
from app.config import get_settings
from app.models import Alert, Contact, Incident, User
from app.services.twilio_service import TwilioDispatchService


async def run_dispatch_agent(
    db: Session,
    user: User,
    incident: Incident,
    hospital_name: str,
    eta_minutes: float,
) -> tuple[list[Alert], str, str]:
    """
    Compose emergency message and send alerts.
    Enforces:
    1. 3-Strike Blacklist: authority (112) escalation is suppressed; family alerts still fire.
    2. Sandbox/Demo Mode: never dials 112 in dev/demo; redirects/logs cleanly.
    """
    settings = get_settings()
    user_settings = parse_user_settings(user)
    twilio = TwilioDispatchService()
    track_url = f"{settings.public_app_url.rstrip('/')}/track/{incident.id}"

    medical_info = ""
    if user.blood_group or user.medical_notes:
        medical_info = f" Blood: {user.blood_group or 'Unknown'}. Notes: {user.medical_notes or 'None'}."

    fallback_msg = (
        f"EMERGENCY ({incident.severity}): {user.name} triggered {incident.trigger_type.upper()} alert. "
        f"Location: {incident.address} ({incident.latitude:.5f}, {incident.longitude:.5f}). "
        f"Nearest hospital: {hospital_name} (ETA {eta_minutes} min).{medical_info} "
        f"Live tracking: {track_url}"
    )

    composed_msg, provider = await generate_text_with_fallback(
        system_prompt=(
            "You are the SafeGuard AI Dispatch Agent. Write a clear, urgent emergency SMS/voice alert "
            "including the victim's name, location, nearest hospital, and tracking link in under 55 words."
        ),
        user_prompt=fallback_msg,
        fallback_text=fallback_msg,
    )
    if track_url not in composed_msg:
        composed_msg = f"{composed_msg} Track: {track_url}"

    created_alerts: list[Alert] = []

    # 1. Authority / 112 Voice Call (blocked if user is blacklisted due to 3 strikes)
    if user.is_blacklisted:
        suppressed = Alert(
            incident_id=incident.id,
            contact_id=None,
            recipient_name="Emergency Services (112)",
            recipient_phone=settings.emergency_number,
            channel="voice",
            status="suppressed_blacklist",
            message_body="Authority escalation suppressed: User has 3+ prank strikes. Family contacts still alerted.",
            provider_sid="BLOCKED_BLACKLIST",
            is_sandbox=True,
        )
        db.add(suppressed)
        created_alerts.append(suppressed)
    elif user_settings.enable_voice_alerts:
        voice_res = twilio.make_voice_call(
            recipient_name="Emergency Services (112)",
            recipient_phone=settings.emergency_number,
            spoken_script=composed_msg,
            user_allow_real=user_settings.allow_real_emergency_calls,
        )
        alert = Alert(
            incident_id=incident.id,
            contact_id=None,
            recipient_name=voice_res.recipient_name,
            recipient_phone=voice_res.recipient_phone,
            channel=voice_res.channel,
            status=voice_res.status,
            message_body=voice_res.message_body,
            provider_sid=voice_res.provider_sid,
            is_sandbox=voice_res.is_sandbox,
        )
        db.add(alert)
        created_alerts.append(alert)

    # 2. Family / Emergency Contacts (SMS + WhatsApp)
    contacts = db.query(Contact).filter(Contact.user_id == user.id).order_by(Contact.priority.asc()).all()
    for contact in contacts:
        if user_settings.enable_sms_alerts:
            sms_res = twilio.send_sms(
                recipient_name=contact.name,
                recipient_phone=contact.phone,
                body=composed_msg,
                user_allow_real=user_settings.allow_real_emergency_calls,
            )
            a_sms = Alert(
                incident_id=incident.id,
                contact_id=contact.id,
                recipient_name=sms_res.recipient_name,
                recipient_phone=sms_res.recipient_phone,
                channel=sms_res.channel,
                status=sms_res.status,
                message_body=sms_res.message_body,
                provider_sid=sms_res.provider_sid,
                is_sandbox=sms_res.is_sandbox,
            )
            db.add(a_sms)
            created_alerts.append(a_sms)

        if user_settings.enable_whatsapp_alerts and contact.whatsapp_opt_in:
            wa_res = twilio.send_whatsapp(
                recipient_name=contact.name,
                recipient_phone=contact.phone,
                body=composed_msg,
                user_allow_real=user_settings.allow_real_emergency_calls,
            )
            a_wa = Alert(
                incident_id=incident.id,
                contact_id=contact.id,
                recipient_name=wa_res.recipient_name,
                recipient_phone=wa_res.recipient_phone,
                channel=wa_res.channel,
                status=wa_res.status,
                message_body=wa_res.message_body,
                provider_sid=wa_res.provider_sid,
                is_sandbox=wa_res.is_sandbox,
            )
            db.add(a_wa)
            created_alerts.append(a_wa)

    incident.status = "dispatched"
    db.commit()
    for a in created_alerts:
        db.refresh(a)

    reasoning = (
        f"Dispatched {len(created_alerts)} alert(s) for {user.name}. "
        + ("Authority 112 call suppressed (3-strike blacklist). " if user.is_blacklisted else "")
        + f"Tracking URL: {track_url}"
    )
    return created_alerts, reasoning, provider
