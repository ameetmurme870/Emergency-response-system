"""Triage Agent: validates sensor metrics, audio distress, and countdown outcome."""

from dataclasses import dataclass
from app.agents.llm_provider import generate_text_with_fallback


@dataclass
class TriageOutput:
    severity: str  # Normal | Suspicious | Critical
    confidence: float
    reasoning: str
    provider: str


async def run_triage_agent(
    trigger_type: str,
    g_force: float,
    gyro_magnitude: float,
    audio_distress_detected: bool,
    distress_transcript: str,
    countdown_expired: bool,
) -> TriageOutput:
    """Classify emergency severity and explain reasoning."""
    if trigger_type in ("manual_sos", "gsm_fallback", "offline_sync") or countdown_expired:
        if g_force >= 3.0 or audio_distress_detected or trigger_type in ("manual_sos", "gsm_fallback"):
            severity = "Critical"
            confidence = 0.96
        else:
            severity = "Critical"
            confidence = 0.88
    elif g_force >= 2.2 or gyro_magnitude >= 200 or audio_distress_detected:
        severity = "Suspicious"
        confidence = 0.72
    else:
        severity = "Normal"
        confidence = 0.90

    fallback_reason = (
        f"Classified as {severity} (confidence {int(confidence * 100)}%). "
        f"Trigger={trigger_type}, peak={g_force:.2f}g, gyro={gyro_magnitude:.1f} deg/s, "
        f"distress_audio={audio_distress_detected}, countdown_expired={countdown_expired}."
    )
    if distress_transcript:
        fallback_reason += f" Audio transcript: '{distress_transcript[:80]}'."

    reasoning, provider = await generate_text_with_fallback(
        system_prompt=(
            "You are the SafeGuard AI Triage Agent. Summarize why this incident was classified as "
            f"{severity} in 1-2 concise sentences for an emergency responder."
        ),
        user_prompt=fallback_reason,
        fallback_text=fallback_reason,
    )

    return TriageOutput(
        severity=severity,
        confidence=confidence,
        reasoning=reasoning,
        provider=provider,
    )
