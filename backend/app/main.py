"""SafeGuard AI FastAPI Application Entrypoint."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.agents.llm_provider import get_active_llm_mode
from app.config import get_settings
from app.database import Base, engine
from app.routers import (
    admin_router,
    auth_router,
    battery_router,
    chat_router,
    contacts_router,
    incidents_router,
    sensor_router,
    settings_router,
)
from app.ws_manager import ws_manager


def _ensure_user_login_columns() -> None:
    """Safely add login tracking columns to existing SQLite databases."""
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("users")}
    with engine.begin() as conn:
        if "last_login_at" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN last_login_at DATETIME"))
        if "login_count" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN login_count INTEGER NOT NULL DEFAULT 0"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_user_login_columns()
    yield


settings = get_settings()
app = FastAPI(
    title="SafeGuard AI API",
    description="Smart Emergency Response & Personal Safety Assistance System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(contacts_router.router)
app.include_router(sensor_router.router)
app.include_router(incidents_router.router)
app.include_router(battery_router.router)
app.include_router(chat_router.router)
app.include_router(admin_router.router)
app.include_router(settings_router.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "SafeGuard AI",
        "env": settings.env,
        "demo_mode": settings.demo_mode,
        "production_dialing_allowed": settings.is_production_dialing_allowed,
        "llm_mode": get_active_llm_mode(),
    }


@app.websocket("/ws/user/{user_id}")
async def ws_user(websocket: WebSocket, user_id: int):
    room = f"user:{user_id}"
    await ws_manager.connect(room, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)


@app.websocket("/ws/incident/{incident_id}")
async def ws_incident(websocket: WebSocket, incident_id: str):
    room = f"incident:{incident_id}"
    await ws_manager.connect(room, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)


@app.websocket("/ws/track/{incident_id}")
async def ws_track(websocket: WebSocket, incident_id: str):
    room = f"track:{incident_id}"
    await ws_manager.connect(room, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)
