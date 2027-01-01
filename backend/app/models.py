"""SQLAlchemy ORM models for all 8 SafeGuard AI tables."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(256), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="user", nullable=False)  # user | admin
    blood_group: Mapped[str] = mapped_column(String(16), default="", nullable=False)
    medical_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_blacklisted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    strike_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    settings_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    login_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    contacts: Mapped[list["Contact"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    incidents: Mapped[list["Incident"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    strikes: Mapped[list["Strike"]] = relationship(
        back_populates="user",
        foreign_keys="Strike.user_id",
        cascade="all, delete-orphan",
    )


class Contact(Base):
    __tablename__ = "contacts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    relationship_type: Mapped[str] = mapped_column("relationship", String(60), default="Family")
    whatsapp_opt_in: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    priority: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User"] = relationship(back_populates="contacts")


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    trigger_type: Mapped[str] = mapped_column(String(40), default="manual_sos")
    severity: Mapped[str] = mapped_column(String(20), default="Suspicious")  # Normal | Suspicious | Critical
    status: Mapped[str] = mapped_column(String(30), default="verifying")  # verifying | escalated | dispatched | resolved_real | cancelled | strike
    latitude: Mapped[float] = mapped_column(Float, default=17.9104)
    longitude: Mapped[float] = mapped_column(Float, default=77.5199)
    address: Mapped[str] = mapped_column(Text, default="")
    nearest_hospital_json: Mapped[str] = mapped_column(Text, default="{}")
    nearest_police_json: Mapped[str] = mapped_column(Text, default="{}")
    eta_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    agent_log_json: Mapped[str] = mapped_column(Text, default="[]")
    audio_distress_detected: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(back_populates="incidents")
    alerts: Mapped[list["Alert"]] = relationship(back_populates="incident", cascade="all, delete-orphan")
    sensor_events: Mapped[list["SensorEvent"]] = relationship(back_populates="incident")


class SensorEvent(Base):
    __tablename__ = "sensor_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    incident_id: Mapped[str | None] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True)
    source: Mapped[str] = mapped_column(String(40), default="web_devicemotion")
    ax: Mapped[float] = mapped_column(Float, default=0.0)
    ay: Mapped[float] = mapped_column(Float, default=0.0)
    az: Mapped[float] = mapped_column(Float, default=0.0)
    gx: Mapped[float] = mapped_column(Float, default=0.0)
    gy: Mapped[float] = mapped_column(Float, default=0.0)
    gz: Mapped[float] = mapped_column(Float, default=0.0)
    g_force: Mapped[float] = mapped_column(Float, default=1.0)
    fall_detected: Mapped[bool] = mapped_column(Boolean, default=False)
    raw_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    incident: Mapped["Incident | None"] = relationship(back_populates="sensor_events")


class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), index=True)
    contact_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    recipient_name: Mapped[str] = mapped_column(String(120), default="")
    recipient_phone: Mapped[str] = mapped_column(String(40), default="")
    channel: Mapped[str] = mapped_column(String(20), nullable=False)  # voice | sms | whatsapp | gsm
    status: Mapped[str] = mapped_column(String(30), default="sandbox_logged")
    message_body: Mapped[str] = mapped_column(Text, default="")
    provider_sid: Mapped[str] = mapped_column(String(80), default="")
    is_sandbox: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    incident: Mapped["Incident"] = relationship(back_populates="alerts")


class Strike(Base):
    __tablename__ = "strikes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    incident_id: Mapped[str | None] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True)
    reason: Mapped[str] = mapped_column(Text, default="Cancelled after escalation")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    reviewed_by: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User"] = relationship(back_populates="strikes", foreign_keys=[user_id])


class BatteryEvent(Base):
    __tablename__ = "battery_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    level_percent: Mapped[int] = mapped_column(Integer, nullable=False)
    threshold: Mapped[int] = mapped_column(Integer, nullable=False)  # 20 | 10 | 5
    is_charging: Mapped[bool] = mapped_column(Boolean, default=False)
    discharge_cycle_id: Mapped[str] = mapped_column(String(64), default="cycle-1")
    latitude: Mapped[float] = mapped_column(Float, default=17.9104)
    longitude: Mapped[float] = mapped_column(Float, default=77.5199)
    alerts_sent_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ChatLog(Base):
    __tablename__ = "chat_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    session_id: Mapped[str] = mapped_column(String(64), default="default", index=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # user | assistant
    message: Mapped[str] = mapped_column(Text, nullable=False)
    topic: Mapped[str] = mapped_column(String(40), default="general")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
