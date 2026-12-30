# SafeGuard AI – Live Demo Walkthrough (`DEMO.md`)

Use this scripted walkthrough for project evaluation and viva demonstrations.

## Pre-Demo Checklist
1. Ensure Backend is running on `http://localhost:8000` and `python seed.py` has been executed.
2. Ensure Frontend is running on `http://localhost:5173`.
3. Confirm the top status bar shows **`SANDBOX / DEMO MODE`** (112 calls are safely redirected/logged).

---

## Scripted Flow
1. **Login & Medical Profile (`/auth`)**
   - Sign in as `arjun@gndec.ac.in` / `demo1234` (or click **Quick Demo Login**).
   - Verify Blood Group (`O+`) and Medical Notes appear on the profile card.
2. **Emergency Contacts (`/contacts`)**
   - Show the 3 seeded contacts (`Sunita Sharma`, `Rohan Verma`, `GNDEC Campus Security`) with WhatsApp opt-in toggles.
3. **Simulate Crash -> 15s Countdown -> Escalation (`/`)**
   - On the Home screen, click **Simulate Crash (4.8g)**.
   - Observe the full-screen **15-second Verification Countdown** modal and audible alarm.
   - Let the countdown expire (or click **Escalate Now** for fast demo).
4. **Live Incident Screen & Multi-Agent Timeline (`/incident/:id`)**
   - Watch **Triage Agent -> Spatial Agent -> Dispatch Agent** complete in real time.
   - Inspect the Leaflet map showing User GPS, Nearest Hospital, Nearest Police Station, and route line.
   - Check the **Alert Delivery Log** showing `[SANDBOX/DEMO]` Voice, SMS, and WhatsApp dispatches.
5. **Public Family Tracking Page (`/track/:id`)**
   - Open the generated `/track/{incident_id}` URL (works without login).
   - Show the live moving marker and hospital/ETA info.
6. **Battery Guard (`/settings` or Home)**
   - Trigger the **Battery Guard Demo** at `19%` -> observe `20%` threshold alert sent once. Trigger `18%` in the same cycle -> confirm deduplication prevents duplicate spam.
7. **Prank Prevention – 3-Strike Rule & Admin Dashboard (`/admin`)**
   - On an escalated incident, click **False Alarm / Cancel After Escalation** 3 times (or test via History/Incident).
   - Observe the **Blacklisted** warning banner (112 authority calls suppressed; family alerts still active).
   - Log in as `admin@gndec.ac.in` / `admin1234` and open **Admin Dashboard** (`/admin`) to view charts (Incidents per Day, False-Alarm Rate) and click **Reset Strikes** to restore the user.
8. **Crisis Guidance Chatbot (`/chat`)**
   - Ask `"Someone is bleeding heavily from the arm"` or tap the **Bleeding** quick chip.
   - Show step-by-step first-aid instructions, persistent medical disclaimer, voice readout, and sticky **Call 112** button.
