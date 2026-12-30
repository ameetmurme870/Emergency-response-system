"""Pytest fixtures using an isolated temporary SQLite database."""

import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

os.environ["ENV"] = "development"
os.environ["DEMO_MODE"] = "true"
os.environ["ALLOW_REAL_EMERGENCY_CALLS"] = "false"
os.environ["LLM_PROVIDER"] = "rule_based"

from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def db_session(tmp_path):
    db_file = tmp_path / "test_safeguard.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False}, future=True)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session):
    def _override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
