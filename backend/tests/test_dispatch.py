"""Tests for Multi-Agent Dispatch flow, Sandbox Guard, and mocked Twilio."""

from unittest.mock import MagicMock, patch
import pytest
from app.auth import hash_password
from app.models import Contact, Incident, User
from app.agents.dispatch_agent import run_dispatch_agent
from app.services.twilio_service import TwilioDispatchService


@pytest.mark.asyncio
async def test_dispatch_sandbox_never_dials_112(db_session):
    user = User(
        name="Arjun",
        email="arjun@test.local",
        hashed_password=hash_password("demo1234"),
        phone="+919876543210",
        blood_group="O+",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    contact = Contact(
        user_id=user.id,
        name="Mother",
        phone="+919876543211",
        relationship_type="Mother",
        whatsapp_opt_in=True,
    )
    db_session.add(contact)
    inc = Incident(
        user_id=user.id,
        trigger_type="crash",
        severity="Critical",
        status="escalated",
        latitude=17.9104,
        longitude=77.5199,
        address="GNDEC Bidar",
    )
    db_session.add(inc)
    db_session.commit()
    db_session.refresh(inc)

    alerts, reason, _provider = await run_dispatch_agent(
        db=db_session,
        user=user,
        incident=inc,
        hospital_name="BRIMS Hospital",
        eta_minutes=4.5,
    )

    assert len(alerts) == 3  # 112 voice (sandbox redirected) + SMS + WhatsApp
    voice_alert = next(a for a in alerts if a.channel == "voice")
    assert voice_alert.is_sandbox is True
    assert voice_alert.recipient_phone != "112"
    assert "[SANDBOX/DEMO]" in voice_alert.message_body
    assert "Dispatched 3 alert(s)" in reason


@pytest.mark.asyncio
async def test_blacklisted_user_suppresses_authority_call_but_alerts_family(db_session):
    user = User(
        name="Blacklisted User",
        email="bl@test.local",
        hashed_password=hash_password("demo1234"),
        is_blacklisted=True,
        strike_count=3,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    contact = Contact(user_id=user.id, name="Brother", phone="+919876543299", whatsapp_opt_in=False)
    db_session.add(contact)
    inc = Incident(user_id=user.id, trigger_type="manual_sos", severity="Critical", status="escalated", address="Bidar")
    db_session.add(inc)
    db_session.commit()

    alerts, _reason, _ = await run_dispatch_agent(db_session, user, inc, "BRIMS", 5.0)
    voice_alert = next(a for a in alerts if a.channel == "voice")
    sms_alert = next(a for a in alerts if a.channel == "sms")
    assert voice_alert.status == "suppressed_blacklist"
    assert sms_alert.status == "sandbox_logged"


def test_twilio_mocked_production_call():
    service = TwilioDispatchService()
    mock_client = MagicMock()
    mock_client.messages.create.return_value = MagicMock(sid="SM_MOCK_123")
    with patch.object(service, "_get_client", return_value=mock_client):
        res = service.send_sms("Mother", "+919876543211", "Test alert", user_allow_real=False)
        assert res.is_sandbox is True
        assert res.status == "sandbox_logged"
        mock_client.messages.create.assert_not_called()
