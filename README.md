# SafeGuard AI – Smart Emergency Response & Personal Safety Assistance System

> **College Mini-Project** — Guru Nanak Dev Engineering College, Bidar – Dept. of CSE

SafeGuard AI is a mobile-first Progressive Web App (PWA) and FastAPI backend designed to detect accidents or sudden falls during the **"golden hour"**, verify them via a 15-second anti-false-alarm countdown, orchestrate a 3-agent AI decision pipeline (**Triage**, **Spatial**, **Dispatch**), and automatically alert emergency services and family with live GPS tracking.

---

## Key Features
- **Automatic Accident & Fall Detection**: Browser `DeviceMotion` (accelerometer + gyroscope), `POST /api/sensor` for ESP32 + MPU6050 hardware, and a desktop **Simulate Crash** button.
- **15-Second Verification Countdown**: Full-screen audible alarm with a large **"I'm OK / Cancel"** button and optional microphone distress-keyword listener (`"help"`).
- **Multi-Agent AI Pipeline**:
  - **Triage Agent**: Validates sensor spikes, audio distress, and countdown outcome (`Normal` / `Suspicious` / `Critical`).
  - **Spatial Agent**: Reverse-geocodes GPS via OpenStreetMap Nominatim and locates the nearest hospital & police station via Overpass API with ETA.
  - **Dispatch Agent**: Composes urgent messages and triggers Voice, SMS, and WhatsApp alerts via Twilio (or safe Sandbox mode).
- **Strict Sandbox / Demo Safety**: Real emergency numbers (`112`) are **never** dialed in development/demo mode; calls redirect to `DEMO_REDIRECT_PHONE` and are clearly labeled `[SANDBOX/DEMO]`.
- **Battery Guard**: Auto-sends GPS updates to emergency contacts at `20%`, `10%`, and `5%` once per discharge cycle.
- **Offline / Bad-Network Backup**: IndexedDB SOS queue with auto-retry, `sms:` deep-link fallback, and `/api/gsm-fallback` for SIM800/ESP32 GSM modules.
- **Prank Prevention (3-Strike Rule)**: Tracks unverified/cancelled-after-escalation SOS events; blacklists authority escalation after 3 strikes (family alerts remain active), with Admin review & reset.
- **Crisis Guidance Chatbot**: Voice + text first-aid assistant with medical disclaimer and prominent **Call 112** CTA.

---

## Tech Stack
- **Backend**: Python 3.10+, FastAPI, SQLite (SQLAlchemy), WebSockets, LangChain (OpenAI `gpt-4o-mini` -> local Ollama `llama3` -> deterministic rule-based fallback), Twilio, Edge-TTS.
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Leaflet + OpenStreetMap (optional Google Maps), PWA (`manifest.webmanifest` + `sw.js`).

---

## Setup & Run Instructions

### 1. Environment Configuration
```bash
cp .env.example .env
```
By default, `.env` runs safely in **Sandbox / Demo Mode** without requiring paid API keys.

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --port 8000
```
API docs: http://localhost:8000/docs

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev -- --port 5173
```
App URL: http://localhost:5173

### 4. Run Automated Tests
```bash
cd backend
pytest -v
```

### Demo Credentials (from `seed.py`)
- **Demo User**: `arjun@gndec.ac.in` / `demo1234`
- **Admin User**: `admin@gndec.ac.in` / `admin1234`
