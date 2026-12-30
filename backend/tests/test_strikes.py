"""Tests for Prank Prevention 3-Strike Rule and Admin reset."""

from app.auth import hash_password
from app.models import Incident, User
from app.services.strike_service import record_strike, reset_user_strikes


def test_three_strikes_blacklists_user_and_admin_can_reset(db_session):
    user = User(
        name="Prank Tester",
        email="prank@test.local",
        hashed_password=hash_password("pass1234"),
        phone="+919900000001",
        role="user",
    )
    admin = User(
        name="Admin",
        email="admin@test.local",
        hashed_password=hash_password("admin1234"),
        phone="+919900000002",
        role="admin",
    )
    db_session.add_all([user, admin])
    db_session.commit()
    db_session.refresh(user)
    db_session.refresh(admin)

    # Strikes 1 and 2: not blacklisted yet
    for i in range(1, 3):
        inc = Incident(user_id=user.id, trigger_type="manual_sos", status="dispatched")
        db_session.add(inc)
        db_session.commit()
        record_strike(db_session, user, inc, f"Prank #{i}")
        assert user.strike_count == i
        assert user.is_blacklisted is False

    # Strike 3: blacklisted!
    inc3 = Incident(user_id=user.id, trigger_type="manual_sos", status="dispatched")
    db_session.add(inc3)
    db_session.commit()
    record_strike(db_session, user, inc3, "Prank #3")
    assert user.strike_count == 3
    assert user.is_blacklisted is True
    assert inc3.status == "strike"

    # Admin reset clears strikes and blacklist
    reset_user_strikes(db_session, user, admin)
    assert user.strike_count == 0
    assert user.is_blacklisted is False
