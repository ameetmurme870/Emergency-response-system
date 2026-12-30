"""Crisis Guidance Chatbot & Voice (TTS/STT) endpoints."""

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.auth import get_optional_user
from app.database import get_db
from app.models import ChatLog, User
from app.schemas import ChatRequest, ChatResponse, TTSRequest
from app.services.chatbot_service import generate_crisis_guidance
from app.services.voice_service import synthesize_speech_mp3, transcribe_audio_bytes

router = APIRouter(prefix="/api", tags=["chatbot-voice"])


@router.post("/chat", response_model=ChatResponse)
async def chat_crisis(
    payload: ChatRequest,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    user_id = current_user.id if current_user else None
    result = await generate_crisis_guidance(payload.message)

    db.add(
        ChatLog(
            user_id=user_id,
            session_id=payload.session_id,
            role="user",
            message=payload.message,
            topic=result["topic"],
        )
    )
    db.add(
        ChatLog(
            user_id=user_id,
            session_id=payload.session_id,
            role="assistant",
            message=result["reply"],
            topic=result["topic"],
        )
    )
    db.commit()

    return ChatResponse(**result)


@router.post("/voice/tts")
async def text_to_speech(payload: TTSRequest):
    mp3_bytes = await synthesize_speech_mp3(payload.text, payload.voice)
    if not mp3_bytes:
        return Response(status_code=204)
    return Response(content=mp3_bytes, media_type="audio/mpeg")


@router.post("/voice/stt")
async def speech_to_text(file: UploadFile = File(...)):
    content = await file.read()
    return transcribe_audio_bytes(content)
