"""User Safety Settings endpoints (thresholds, countdown, sandbox/production toggle)."""

import json
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user, parse_user_settings, user_to_out
from app.config import get_settings
from app.database import get_db
from app.models import User
from app.schemas import UserSettings

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def get_settings_endpoint(current_user: User = Depends(get_current_user)):
    env_settings = get_settings()
    return {
        "user_settings": parse_user_settings(current_user),
        "server_mode": {
            "env": env_settings.env,
            "demo_mode": env_settings.demo_mode,
            "can_enable_real_calls": env_settings.env.lower() == "production" and not env_settings.demo_mode,
            "demo_redirect_phone": env_settings.demo_redirect_phone,
        },
    }


@router.put("")
def update_settings_endpoint(
    payload: UserSettings,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    env_settings = get_settings()
    # Enforce server-side safety: real emergency calls cannot be turned on unless ENV=production & DEMO_MODE=false
    if env_settings.env.lower() != "production" or env_settings.demo_mode:
        payload.allow_real_emergency_calls = False

    current_user.settings_json = json.dumps(payload.model_dump())
    db.commit()
    db.refresh(current_user)
    return {"user": user_to_out(current_user), "user_settings": payload}
