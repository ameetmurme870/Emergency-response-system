"""Authentication & Medical Profile endpoints."""

import secrets
import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, user_to_out, verify_password
from app.config import get_settings
from app.database import get_db
from app.models import User, utcnow
from app.schemas import GoogleLoginRequest, SupabaseLoginRequest, TokenOut, UserCreate, UserLogin, UserOut, UserUpdate

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.get("/google/config")
def google_oauth_config():
    settings = get_settings()
    return {
        "configured": bool(settings.google_client_id),
        "demo_mode": settings.demo_mode,
        "client_id": settings.google_client_id,
    }


@router.post("/google", response_model=TokenOut)
async def google_login(payload: GoogleLoginRequest, db: Session = Depends(get_db)):
    """
    Sign in or sign up using a Google Identity Services ID token.
    In local DEMO_MODE when GOOGLE_CLIENT_ID is not configured, accepts a sandbox Google profile.
    """
    settings = get_settings()
    email = ""
    name = ""

    if payload.credential:
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                resp = await client.get(
                    "https://oauth2.googleapis.com/tokeninfo",
                    params={"id_token": payload.credential},
                )
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid Google ID token",
                )
            data = resp.json()
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not verify Google token: {exc}",
            )

        if settings.google_client_id and data.get("aud") != settings.google_client_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Google token audience mismatch",
            )
        if str(data.get("email_verified", "")).lower() != "true":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Google email is not verified",
            )
        email = str(data.get("email", "")).lower().strip()
        name = str(data.get("name") or email.split("@")[0]).strip()
    elif settings.demo_mode and payload.demo_email:
        email = str(payload.demo_email).lower().strip()
        name = (payload.demo_name or email.split("@")[0]).strip()
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google credential token is required",
        )

    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(
            name=name,
            email=email,
            hashed_password=hash_password(secrets.token_urlsafe(24)),
            phone="",
            blood_group="",
            medical_notes="Signed in with Google",
            role="user",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    user.last_login_at = utcnow()
    user.login_count = (user.login_count or 0) + 1
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return TokenOut(access_token=token, user=user_to_out(user))


@router.post("/supabase", response_model=TokenOut)
async def supabase_login(payload: SupabaseLoginRequest, db: Session = Depends(get_db)):
    """
    Verify a Supabase Auth access token (e.g. from Google OAuth) by calling
    Supabase Auth's /auth/v1/user endpoint, then issue an app JWT.
    """
    settings = get_settings()
    supabase_url = settings.supabase_url.rstrip("/")
    supabase_key = settings.supabase_publishable_key
    if not supabase_url or not supabase_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase Auth is not configured on the backend",
        )

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                f"{supabase_url}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {payload.access_token}",
                    "apikey": supabase_key,
                },
            )
        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Supabase session token",
            )
        data = resp.json()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not verify Supabase session: {exc}",
        )

    email = str(data.get("email", "")).lower().strip()
    if not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Supabase account did not return an email address",
        )

    meta = data.get("user_metadata") or {}
    name = str(meta.get("full_name") or meta.get("name") or email.split("@")[0]).strip()

    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(
            name=name,
            email=email,
            hashed_password=hash_password(secrets.token_urlsafe(24)),
            phone="",
            blood_group="",
            medical_notes="Signed in with Google (Supabase)",
            role="user",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    user.last_login_at = utcnow()
    user.login_count = (user.login_count or 0) + 1
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return TokenOut(access_token=token, user=user_to_out(user))


@router.post("/signup", response_model=TokenOut)
def signup(payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    user = User(
        name=payload.name.strip(),
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        phone=payload.phone.strip(),
        blood_group=payload.blood_group.strip(),
        medical_notes=payload.medical_notes.strip(),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    user.last_login_at = utcnow()
    user.login_count = (user.login_count or 0) + 1
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return TokenOut(access_token=token, user=user_to_out(user))


@router.post("/login", response_model=TokenOut)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    user.last_login_at = utcnow()
    user.login_count = (user.login_count or 0) + 1
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return TokenOut(access_token=token, user=user_to_out(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return user_to_out(current_user)


@router.put("/me", response_model=UserOut)
def update_profile(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
    if payload.blood_group is not None:
        current_user.blood_group = payload.blood_group.strip()
    if payload.medical_notes is not None:
        current_user.medical_notes = payload.medical_notes.strip()
    db.commit()
    db.refresh(current_user)
    return user_to_out(current_user)
