"""Seed script for SafeGuard AI: creates demo user, admin user, contacts, sample incidents, strikes, and chat logs."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.models import Alert, BatteryEvent, ChatLog, Contact, Incident, Strike, User


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. Demo User
        demo_user = db.query(User).filter(User.email == "arjun@gndec.ac.in").first()
        if not demo_user:
            demo_user = User(
                name="Arjun Sharma",
                email="arjun@gndec.ac.in",
                hashed_password=hash_password("demo1234"),
                phone="+919876543210",
                role="user",
                blood_group="O+",
                medical_notes="No known drug allergies. Emergency contact: Mother.",
                settings_json=json.dumps(
                    {
                        "impact_g_threshold": 3.2,
                        "gyro_dps_threshold": 250.0,
                        "countdown_seconds": 15,
                        "enable_voice_alerts": True,
                        "enable_sms_alerts": True,
                        "enable_whatsapp_alerts": True,
                        "allow_real_emergency_calls": False,
                    }
                ),
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)

        # 2. Admin User
        admin_user = db.query(User).filter(User.email == "admin@gndec.ac.in").first()
        if not admin_user:
            admin_user = User(
                name="CSE Dept Admin",
                email="admin@gndec.ac.in",
                hashed_password=hash_password("admin1234"),
                phone="+919876500001",
                role="admin",
                blood_group="A+",
                medical_notes="System Administrator – GNDEC Bidar",
            )
            db.add(admin_user)
            db.commit()
            db.refresh(admin_user)

        # 3. Emergency Contacts for demo user
        if db.query(Contact).filter(Contact.user_id == demo_user.id).count() == 0:
            db.add_all(
                [
                    Contact(
                        user_id=demo_user.id,
                        name="Sunita Sharma (Mother)",
                        phone="+919876543211",
                        relationship_type="Mother",
                        whatsapp_opt_in=True,
                        priority=1,
                    ),
                    Contact(
                        user_id=demo_user.id,
                        name="Rohan Verma (Friend)",
                        phone="+919876543212",
                        relationship_type="Friend",
                        whatsapp_opt_in=True,
                        priority=2,
                    ),
                    Contact(
                        user_id=demo_user.id,
                        name="GNDEC Campus Security",
                        phone="+918482226949",
                        relationship_type="Campus Security",
                        whatsapp_opt_in=False,
                        priority=3,
                    ),
                ]
            )
            db.commit()

        # 4. Sample Incidents (Bidar / GNDEC coordinates: 17.9104, 77.5199)
        if db.query(Incident).filter(Incident.user_id == demo_user.id).count() == 0:
            inc1 = Incident(
                id="demo-inc-real-001",
                user_id=demo_user.id,
                trigger_type="crash",
                severity="Critical",
                status="resolved_real",
                latitude=17.9104,
                longitude=77.5199,
                address="Mailoor Road, near Guru Nanak Dev Engineering College, Bidar, Karnataka",
                nearest_hospital_json=json.dumps(
                    {
                        "name": "Bidar Institute of Medical Sciences (BRIMS) Hospital",
                        "lat": 17.9212,
                        "lon": 77.5174,
                        "distance_km": 1.24,
                        "phone": "112",
                    }
                ),
                nearest_police_json=json.dumps(
                    {
                        "name": "New Town Police Station, Bidar",
                        "lat": 17.9148,
                        "lon": 77.5261,
                        "distance_km": 0.82,
                        "phone": "112",
                    }
                ),
                eta_minutes=4.5,
                agent_log_json=json.dumps(
                    [
                        {
                            "agent": "Triage Agent",
                            "status": "completed",
                            "severity": "Critical",
                            "provider": "rule_based",
                            "detail": "High-G impact 4.8g detected and 15s countdown expired.",
                        },
                        {
                            "agent": "Spatial Agent",
                            "status": "completed",
                            "provider": "rule_based",
                            "detail": "Located BRIMS Hospital (1.24 km, ETA 4.5 min).",
                        },
                        {
                            "agent": "Dispatch Agent",
                            "status": "completed",
                            "provider": "rule_based",
                            "detail": "Dispatched sandbox alerts to 112 and 3 contacts.",
                        },
                    ]
                ),
            )
            inc2 = Incident(
                id="demo-inc-cancel-002",
                user_id=demo_user.id,
                trigger_type="fall",
                severity="Normal",
                status="cancelled",
                latitude=17.9130,
                longitude=77.5210,
                address="GNDEC Campus Quadrangle, Bidar, Karnataka",
            )
            db.add_all([inc1, inc2])
            db.commit()

            db.add(
                Alert(
                    incident_id=inc1.id,
                    recipient_name="Sunita Sharma (Mother)",
                    recipient_phone="+919876543211",
                    channel="sms",
                    status="sandbox_logged",
                    message_body="[SANDBOX/DEMO] EMERGENCY: Arjun Sharma triggered CRASH alert near GNDEC Bidar.",
                    provider_sid="SM_SANDBOX_SEED",
                    is_sandbox=True,
                )
            )
            db.add(
                BatteryEvent(
                    user_id=demo_user.id,
                    level_percent=18,
                    threshold=20,
                    is_charging=False,
                    discharge_cycle_id="seed-cycle-1",
                    latitude=17.9104,
                    longitude=77.5199,
                    alerts_sent_count=3,
                )
            )
            db.add(
                ChatLog(
                    user_id=demo_user.id,
                    session_id="seed",
                    role="assistant",
                    message="Hello! I am the SafeGuard AI Crisis Assistant. Ask about bleeding, burns, fractures, choking, or unconsciousness.",
                    topic="general",
                )
            )
            db.commit()

        print("Seed completed successfully.")
        print("  Demo User : arjun@gndec.ac.in / demo1234")
        print("  Admin User: admin@gndec.ac.in / admin1234")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
