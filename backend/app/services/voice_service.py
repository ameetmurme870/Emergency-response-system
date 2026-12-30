"""Optional backend voice helpers: Edge-TTS (TTS) and Whisper (STT) with graceful fallback."""

import io
import logging
import tempfile
from pathlib import Path

logger = logging.getLogger(__name__)


async def synthesize_speech_mp3(text: str, voice: str = "en-IN-NeerjaNeural") -> bytes | None:
    """Synthesize text to MP3 bytes using edge-tts; returns None if unavailable."""
    try:
        import edge_tts

        communicate = edge_tts.Communicate(text=text, voice=voice)
        buf = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                buf.write(chunk["data"])
        return buf.getvalue()
    except Exception as exc:
        logger.info("edge-tts unavailable or failed (%s); frontend Web Speech API will be used.", exc)
        return None


def transcribe_audio_bytes(audio_bytes: bytes, suffix: str = ".webm") -> dict:
    """
    Optional Whisper STT transcription.
    Gracefully reports unavailable when openai-whisper is not installed on Python 3.14.
    """
    try:
        import whisper  # type: ignore

        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = Path(tmp.name)
        try:
            model = whisper.load_model("base")
            result = model.transcribe(str(tmp_path))
            return {"available": True, "text": result.get("text", "").strip()}
        finally:
            tmp_path.unlink(missing_ok=True)
    except ImportError:
        return {
            "available": False,
            "text": "",
            "note": "Backend Whisper is not installed; using browser Web Speech API.",
        }
    except Exception as exc:
        return {"available": False, "text": "", "note": str(exc)}
