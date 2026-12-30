"""Crisis Guidance Chatbot with first-aid knowledge base, LLM enhancement, and safety guardrails."""

from dataclasses import dataclass
from app.agents.llm_provider import generate_text_with_fallback

MEDICAL_DISCLAIMER = (
    "MEDICAL DISCLAIMER: SafeGuard AI provides general first-aid guidance only and is NOT a substitute "
    "for professional medical care. In any life-threatening emergency, call 112 (or local emergency services) immediately."
)


@dataclass
class FirstAidGuide:
    topic: str
    keywords: tuple[str, ...]
    steps: list[str]
    summary: str


FIRST_AID_KB: list[FirstAidGuide] = [
    FirstAidGuide(
        topic="bleeding",
        keywords=("bleed", "blood", "cut", "wound", "hemorrhage", "gash"),
        summary="Control severe bleeding while waiting for emergency responders.",
        steps=[
            "Call 112 immediately if bleeding is heavy, spurting, or does not stop after 10 minutes.",
            "Apply firm, direct pressure over the wound using a clean cloth, gauze, or sterile dressing.",
            "Do NOT remove soaked cloths; add fresh layers on top and keep pressing firmly.",
            "If possible, elevate the injured limb above heart level (unless a fracture is suspected).",
            "Keep the person lying down, warm, and calm to reduce shock until paramedics arrive.",
        ],
    ),
    FirstAidGuide(
        topic="fracture",
        keywords=("fracture", "broken", "bone", "sprain", "dislocation", "limb"),
        summary="Immobilize the injured area and avoid unnecessary movement.",
        steps=[
            "Call 112 for suspected head, neck, spine, hip, or open fractures (bone visible).",
            "Do NOT try to realign or push a broken bone back into place.",
            "Immobilize the limb in the position found using a padded splint or rolled cloth.",
            "Apply an ice pack wrapped in cloth (never directly on skin) to reduce swelling.",
            "Monitor for numbness, pale skin, or coldness below the injury.",
        ],
    ),
    FirstAidGuide(
        topic="unconsciousness",
        keywords=("unconscious", "faint", "passed out", "not responding", "coma", "cpr", "breathing"),
        summary="Check responsiveness and breathing; place in recovery position or start CPR if trained.",
        steps=[
            "Call 112 on speakerphone immediately before starting care.",
            "Check for response by tapping the shoulder and shouting loudly.",
            "Check for normal breathing for no more than 10 seconds.",
            "If breathing normally: place them on their side in the recovery position to keep the airway clear.",
            "If NOT breathing normally and you are trained: begin chest compressions (100–120/min, center of chest) until help arrives.",
        ],
    ),
    FirstAidGuide(
        topic="burns",
        keywords=("burn", "fire", "scald", "steam", "chemical", "hot"),
        summary="Cool the burn gently with running water and protect the area.",
        steps=[
            "Call 112 for large burns, facial/airway burns, electrical burns, or chemical burns.",
            "Cool the burn under cool (NOT ice-cold) running water for at least 20 minutes.",
            "Remove rings, watches, or tight clothing near the area gently, unless stuck to the skin.",
            "Do NOT apply butter, toothpaste, oil, or ice, and do NOT pop blisters.",
            "Cover loosely with a clean, non-fluffy cloth or sterile cling film.",
        ],
    ),
    FirstAidGuide(
        topic="choking",
        keywords=("choke", "choking", "airway", "swallow", "cannot breathe", "heimlich"),
        summary="Clear the airway safely using back blows and abdominal thrusts if trained.",
        steps=[
            "Call 112 immediately if the person cannot cough, speak, or breathe.",
            "If they can cough forcefully, encourage them to keep coughing.",
            "If they cannot breathe or speak: deliver 5 firm back blows between the shoulder blades with the heel of your hand.",
            "If still blocked and trained, perform 5 abdominal thrusts (Heimlich maneuver), alternating 5 back blows and 5 thrusts.",
            "If the person becomes unconscious, lower them to the ground and call 112 / begin CPR.",
        ],
    ),
    FirstAidGuide(
        topic="cardiac",
        keywords=("chest pain", "heart", "cardiac", "stroke", "dizzy", "shortness of breath"),
        summary="Treat sudden chest pain or stroke signs as an immediate emergency.",
        steps=[
            "Call 112 immediately—do not drive yourself to the hospital.",
            "Have the person rest seated or semi-reclined and loosen tight clothing around the neck/chest.",
            "Keep them calm and avoid any physical exertion.",
            "Do NOT give food, water, or unprescribed medication.",
            "Be ready to start CPR if they become unresponsive and stop breathing.",
        ],
    ),
]


def _match_topic(message: str) -> FirstAidGuide | None:
    lower = message.lower()
    for guide in FIRST_AID_KB:
        if any(kw in lower for kw in guide.keywords):
            return guide
    return None


async def generate_crisis_guidance(message: str) -> dict:
    """
    Generate safe, step-by-step crisis first-aid guidance.
    Uses matched verified KB steps, optionally refined by the configured LLM with strict safety prompt.
    """
    guide = _match_topic(message)
    if guide:
        base_reply = (
            f"**{guide.topic.title()} First-Aid Guidance**\n\n"
            f"{guide.summary}\n\n"
            + "\n".join(f"{i + 1}. {step}" for i, step in enumerate(guide.steps))
        )
        return {
            "reply": base_reply,
            "topic": guide.topic,
            "disclaimer": MEDICAL_DISCLAIMER,
            "steps": guide.steps,
            "should_call_112": True,
        }

    # General fallback or LLM-assisted safe response
    system_prompt = (
        "You are SafeGuard AI Crisis Guidance Assistant. Provide calm, concise, step-by-step first-aid "
        "and personal safety instructions. NEVER prescribe medications, NEVER diagnose conditions, and "
        "ALWAYS advise calling 112 / emergency services first for serious symptoms. Keep response under 120 words."
    )
    fallback_text = (
        "Stay calm and ensure the scene is safe for both you and the victim. "
        "If anyone is injured, unresponsive, bleeding heavily, or in danger, **call 112 immediately**. "
        "You can ask me about specific situations like **bleeding**, **fractures**, **unconsciousness**, "
        "**burns**, **choking**, or **chest pain** for step-by-step first-aid instructions."
    )
    reply, _provider = await generate_text_with_fallback(
        system_prompt=system_prompt,
        user_prompt=message,
        fallback_text=fallback_text,
    )
    return {
        "reply": reply,
        "topic": "general",
        "disclaimer": MEDICAL_DISCLAIMER,
        "steps": [
            "Ensure personal safety and move away from immediate hazards (traffic, fire, electricity).",
            "Call 112 immediately if there is severe injury or danger.",
            "Keep the victim calm, still, and breathing until responders arrive.",
        ],
        "should_call_112": True,
    }
