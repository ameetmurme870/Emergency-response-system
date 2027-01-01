"""Twilio Voice, SMS, and WhatsApp service with strict Sandbox/Demo Mode guardrails."""

import html
import logging
from dataclasses import dataclass
from twilio.rest import Client
from app.config import get_settings

logger = logging.getLogger(__name__)


@dataclass
class DispatchResult:
    channel: str
    recipient_name: str
    recipient_phone: str
    status: str
    provider_sid: str
    is_sandbox: bool
    message_body: str


def _is_emergency_number(phone: str) -> bool:
    cleaned = phone.strip().replace("+", "")
    return cleaned in {"112", "911", "100", "108", "102"}


def _normalize_e164(phone: str) -> str:
    """Normalize 10-digit Indian phone numbers to E.164 (+91XXXXXXXXXX) for Twilio."""
    raw = phone.strip()
    if raw.startswith("+"):
        return raw
    digits = "".join(ch for ch in raw if ch.isdigit())
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    return raw


class TwilioDispatchService:
    """Sends alerts via Twilio or safely logs/redirects in Sandbox/Demo Mode."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def _get_client(self) -> Client | None:
        if self.settings.twilio_account_sid and self.settings.twilio_auth_token:
            return Client(self.settings.twilio_account_sid, self.settings.twilio_auth_token)
        return None

    def _resolve_target_phone(self, phone: str, user_allow_real: bool) -> tuple[str, bool, str | None]:
        """
        Enforce safety: NEVER dial 112/911/108 in dev or demo mode.
        Returns (target_phone, is_sandbox, safety_note).
        """
        can_dial_real = self.settings.is_production_dialing_allowed and user_allow_real
        if not can_dial_real:
            if _is_emergency_number(phone):
                return (
                    self.settings.demo_redirect_phone,
                    True,
                    f"[SANDBOX/DEMO] Redirected emergency number {phone} -> {self.settings.demo_redirect_phone}",
                )
            return phone, True, "[SANDBOX/DEMO]"
        return phone, False, None

    def has_sms_config(self) -> bool:
        return bool(
            self.settings.twilio_account_sid
            and self.settings.twilio_auth_token
            and self.settings.twilio_phone_number
        )

    def has_whatsapp_config(self) -> bool:
        return bool(
            self.settings.twilio_account_sid
            and self.settings.twilio_auth_token
            and self.settings.twilio_whatsapp_number
        )

    def send_sms(
        self,
        recipient_name: str,
        recipient_phone: str,
        body: str,
        user_allow_real: bool = False,
        direct_contact_send: bool = False,
    ) -> DispatchResult:
        is_emerg = _is_emergency_number(recipient_phone)
        if direct_contact_send and not is_emerg and self.has_sms_config():
            target_phone = _normalize_e164(recipient_phone)
            is_sandbox = False
            note = None
        else:
            target_phone, is_sandbox, note = self._resolve_target_phone(
                _normalize_e164(recipient_phone) if not is_emerg else recipient_phone,
                user_allow_real,
            )
        final_body = f"{note} {body}".strip() if note and is_sandbox else body

        client = self._get_client()
        if not is_sandbox and client and self.settings.twilio_phone_number:
            try:
                msg = client.messages.create(
                    body=final_body,
                    from_=self.settings.twilio_phone_number,
                    to=target_phone,
                )
                return DispatchResult(
                    channel="sms",
                    recipient_name=recipient_name,
                    recipient_phone=target_phone,
                    status="sent",
                    provider_sid=msg.sid,
                    is_sandbox=False,
                    message_body=final_body,
                )
            except Exception as exc:
                logger.warning("Twilio SMS failed: %s", exc)
                return DispatchResult(
                    channel="sms",
                    recipient_name=recipient_name,
                    recipient_phone=target_phone,
                    status="failed",
                    provider_sid=f"err:{exc}",
                    is_sandbox=False,
                    message_body=final_body,
                )

        logger.info("[SANDBOX SMS] To %s (%s): %s", recipient_name, target_phone, final_body)
        return DispatchResult(
            channel="sms",
            recipient_name=recipient_name,
            recipient_phone=target_phone,
            status="sandbox_logged",
            provider_sid="SM_SANDBOX_MOCK",
            is_sandbox=True,
            message_body=final_body,
        )

    def send_whatsapp(
        self,
        recipient_name: str,
        recipient_phone: str,
        body: str,
        user_allow_real: bool = False,
        direct_contact_send: bool = False,
    ) -> DispatchResult:
        is_emerg = _is_emergency_number(recipient_phone)
        if direct_contact_send and not is_emerg and self.has_whatsapp_config():
            target_phone = _normalize_e164(recipient_phone)
            is_sandbox = False
            note = None
        else:
            target_phone, is_sandbox, note = self._resolve_target_phone(
                _normalize_e164(recipient_phone) if not is_emerg else recipient_phone,
                user_allow_real,
            )
        final_body = f"{note} {body}".strip() if note and is_sandbox else body
        wa_to = target_phone if target_phone.startswith("whatsapp:") else f"whatsapp:{target_phone}"

        client = self._get_client()
        if not is_sandbox and client and self.settings.twilio_whatsapp_number:
            try:
                msg = client.messages.create(
                    body=final_body,
                    from_=self.settings.twilio_whatsapp_number,
                    to=wa_to,
                )
                return DispatchResult(
                    channel="whatsapp",
                    recipient_name=recipient_name,
                    recipient_phone=target_phone,
                    status="sent",
                    provider_sid=msg.sid,
                    is_sandbox=False,
                    message_body=final_body,
                )
            except Exception as exc:
                logger.warning("Twilio WhatsApp failed: %s", exc)
                return DispatchResult(
                    channel="whatsapp",
                    recipient_name=recipient_name,
                    recipient_phone=target_phone,
                    status="failed",
                    provider_sid=f"err:{exc}",
                    is_sandbox=False,
                    message_body=final_body,
                )

        logger.info("[SANDBOX WHATSAPP] To %s (%s): %s", recipient_name, wa_to, final_body)
        return DispatchResult(
            channel="whatsapp",
            recipient_name=recipient_name,
            recipient_phone=target_phone,
            status="sandbox_logged",
            provider_sid="WA_SANDBOX_MOCK",
            is_sandbox=True,
            message_body=final_body,
        )

    def make_voice_call(
        self,
        recipient_name: str,
        recipient_phone: str,
        spoken_script: str,
        user_allow_real: bool = False,
    ) -> DispatchResult:
        target_phone, is_sandbox, note = self._resolve_target_phone(recipient_phone, user_allow_real)
        safe_text = html.escape(spoken_script)
        twiml = f"<Response><Say voice='alice'>{safe_text}</Say></Response>"
        final_body = f"{note} {spoken_script}".strip() if note and is_sandbox else spoken_script

        client = self._get_client()
        if not is_sandbox and client and self.settings.twilio_phone_number:
            try:
                call = client.calls.create(
                    twiml=twiml,
                    from_=self.settings.twilio_phone_number,
                    to=target_phone,
                )
                return DispatchResult(
                    channel="voice",
                    recipient_name=recipient_name,
                    recipient_phone=target_phone,
                    status="sent",
                    provider_sid=call.sid,
                    is_sandbox=False,
                    message_body=final_body,
                )
            except Exception as exc:
                logger.warning("Twilio Voice call failed: %s", exc)
                return DispatchResult(
                    channel="voice",
                    recipient_name=recipient_name,
                    recipient_phone=target_phone,
                    status="failed",
                    provider_sid=f"err:{exc}",
                    is_sandbox=False,
                    message_body=final_body,
                )

        logger.info("[SANDBOX VOICE] Calling %s (%s): %s", recipient_name, target_phone, final_body)
        return DispatchResult(
            channel="voice",
            recipient_name=recipient_name,
            recipient_phone=target_phone,
            status="sandbox_logged",
            provider_sid="CA_SANDBOX_MOCK",
            is_sandbox=True,
            message_body=final_body,
        )
