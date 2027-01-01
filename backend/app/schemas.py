"""Pydantic request and response schemas."""

from datetime import datetime
from typing import Any
from pydantic import BaseModel, EmailStr, Field


class UserSettings(BaseModel):
    impact_g_threshold: float = Field(default=5.0, ge=1.5, le=15.0)
    gyro_dps_threshold: float = Field(default=300.0, ge=50.0, le=1000.0)
    countdown_seconds: int = Field(default=10, ge=5, le=60)
    enable_voice_alerts: bool = True
    enable_sms_alerts: bool = True
    enable_whatsapp_alerts: bool = True
    allow_real_emergency_calls: bool = False


class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    phone: str = ""
    blood_group: str = ""
    medical_notes: str = ""


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class GoogleLoginRequest(BaseModel):
    credential: str = ""
    demo_email: EmailStr | None = None
    demo_name: str | None = None


class SupabaseLoginRequest(BaseModel):
    access_token: str = Field(..., min_length=10)


class UserUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    blood_group: str | None = None
    medical_notes: str | None = None


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    role: str
    blood_group: str
    medical_notes: str
    is_blacklisted: bool
    strike_count: int
    settings: UserSettings
    last_login_at: datetime | None = None
    login_count: int = 0
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ContactCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    phone: str = Field(..., min_length=5, max_length=32)
    relationship: str = "Family"
    whatsapp_opt_in: bool = True
    priority: int = Field(default=1, ge=1, le=100)


class ContactUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    relationship: str | None = None
    whatsapp_opt_in: bool | None = None
    priority: int | None = Field(default=None, ge=1, le=100)


class ContactOut(BaseModel):
    id: int
    user_id: int
    name: str
    phone: str
    relationship: str
    whatsapp_opt_in: bool
    priority: int
    created_at: datetime


class SensorPayload(BaseModel):
    user_id: int | None = None
    source: str = "esp32_mpu6050"
    ax: float = 0.0
    ay: float = 0.0
    az: float = 9.81
    gx: float = 0.0
    gy: float = 0.0
    gz: float = 0.0
    latitude: float = 17.9104
    longitude: float = 77.5199
    auto_escalate: bool = False


class GsmFallbackPayload(BaseModel):
    secret: str = ""
    user_id: int | None = None
    phone: str = ""
    latitude: float = 17.9104
    longitude: float = 77.5199
    message: str = "GSM SOS Triggered"


class IncidentTriggerRequest(BaseModel):
    trigger_type: str = "manual_sos"  # crash | fall | manual_sos | offline_sync
    latitude: float = 17.9104
    longitude: float = 77.5199
    g_force: float = 1.0
    gyro_magnitude: float = 0.0
    audio_distress_detected: bool = False
    distress_transcript: str = ""
    skip_countdown: bool = False


class IncidentVerifyRequest(BaseModel):
    outcome: str = Field(..., pattern="^(cancelled_safe|escalate_now|cancelled_after_escalation|resolved_real)$")
    audio_distress_detected: bool = False
    distress_transcript: str = ""
    latitude: float | None = None
    longitude: float | None = None


class LocationUpdateRequest(BaseModel):
    latitude: float
    longitude: float


class AlertOut(BaseModel):
    id: int
    incident_id: str
    recipient_name: str
    recipient_phone: str
    channel: str
    status: str
    message_body: str
    provider_sid: str
    is_sandbox: bool
    created_at: datetime


class IncidentOut(BaseModel):
    id: str
    user_id: int
    trigger_type: str
    severity: str
    status: str
    latitude: float
    longitude: float
    address: str
    nearest_hospital: dict[str, Any]
    nearest_police: dict[str, Any]
    eta_minutes: float
    agent_log: list[dict[str, Any]]
    audio_distress_detected: bool
    alerts: list[AlertOut] = []
    created_at: datetime
    updated_at: datetime


class BatteryReportRequest(BaseModel):
    level_percent: int = Field(..., ge=0, le=100)
    is_charging: bool = False
    discharge_cycle_id: str = "cycle-1"
    latitude: float = 17.9104
    longitude: float = 77.5199


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    session_id: str = "default"


class ChatResponse(BaseModel):
    reply: str
    topic: str
    disclaimer: str
    steps: list[str]
    should_call_112: bool = True


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    voice: str = "en-IN-NeerjaNeural"
