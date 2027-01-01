import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  Baby,
  BatteryCharging,
  BatteryWarning,
  Bell,
  Car,
  Flame,
  HeartHandshake,
  History,
  MapPin,
  MessageSquareHeart,
  Mic,
  PhoneCall,
  Send,
  Shield,
  ShieldAlert,
  Siren,
  Smartphone,
  TrainFront,
  User,
  Users,
} from 'lucide-react';
import { StatusBadges } from '../components/StatusBadges';
import { TeamBanner } from '../components/TeamBanner';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';
import { buildSmsFallbackUri } from '../lib/offlineQueue';
import { isSpeechRecognitionSupported, startSingleUtteranceSTT } from '../lib/speech';

interface EmergencyServiceItem {
  id: string;
  label: string;
  helpline: string;
  description: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
  iconBg: string;
}

const EMERGENCY_SERVICES: EmergencyServiceItem[] = [
  { id: 'police', label: 'POLICE', helpline: '100', description: 'Crime, theft, assault, or immediate threat', icon: Siren, accent: 'text-blue-600 dark:text-blue-400', iconBg: 'bg-blue-50 dark:bg-blue-950/50' },
  { id: 'fire', label: 'FIRE', helpline: '101', description: 'Fire outbreak, gas leak, or smoke rescue', icon: Flame, accent: 'text-orange-600 dark:text-orange-400', iconBg: 'bg-orange-50 dark:bg-orange-950/50' },
  { id: 'medical', label: 'MEDICAL', helpline: '108', description: 'Accident, injury, cardiac, or ambulance', icon: Ambulance, accent: 'text-rose-600 dark:text-rose-400', iconBg: 'bg-rose-50 dark:bg-rose-950/50' },
  { id: 'disaster', label: 'DISASTER', helpline: '1078', description: 'Flood, earthquake, collapse, or hazard', icon: AlertTriangle, accent: 'text-amber-600 dark:text-amber-400', iconBg: 'bg-amber-50 dark:bg-amber-950/50' },
  { id: 'woman', label: 'WOMAN', helpline: '181', description: 'Women safety & harassment helpline', icon: Shield, accent: 'text-purple-600 dark:text-purple-400', iconBg: 'bg-purple-50 dark:bg-purple-950/50' },
  { id: 'child', label: 'CHILD', helpline: '1098', description: 'Child protection & emergency support', icon: Baby, accent: 'text-pink-600 dark:text-pink-400', iconBg: 'bg-pink-50 dark:bg-pink-950/50' },
  { id: 'elderly', label: 'ELDERLY', helpline: '14567', description: 'Senior citizen urgent assistance', icon: HeartHandshake, accent: 'text-teal-600 dark:text-teal-400', iconBg: 'bg-teal-50 dark:bg-teal-950/50' },
  { id: 'railway', label: 'RAILWAY', helpline: '139', description: 'Train/station medical or security help', icon: TrainFront, accent: 'text-indigo-600 dark:text-indigo-400', iconBg: 'bg-indigo-50 dark:bg-indigo-950/50' },
];

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { triggerSOS, coords, contacts, reportBatteryLevel, online } = useSafety();
  const [selectedService, setSelectedService] = useState<EmergencyServiceItem | null>(null);
  const [situation, setSituation] = useState('');
  const [listening, setListening] = useState(false);
  const [batteryMsg, setBatteryMsg] = useState('');
  const [trackNotice, setTrackNotice] = useState('');

  const primaryPhone = contacts[0]?.phone || '112';
  const smsFallbackHref = buildSmsFallbackUri(
    primaryPhone,
    user?.name || 'SafeGuard User',
    coords.lat,
    coords.lon
  );

  const handleBatteryDemo = async (level: number, charging = false) => {
    const res = await reportBatteryLevel(level, charging);
    setBatteryMsg(res.message);
  };

  const handleMicInput = () => {
    if (!isSpeechRecognitionSupported()) return;
    setListening(true);
    startSingleUtteranceSTT(
      (transcript) => {
        setListening(false);
        setSituation((prev) => (prev ? `${prev} ${transcript}` : transcript));
      },
      () => setListening(false)
    );
  };

  const handleSituationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const category = selectedService?.id || 'manual_sos';
    const note = situation.trim() || (selectedService ? `${selectedService.label} emergency requested` : 'Immediate SOS requested');
    triggerSOS({ triggerType: category, gForce: 1.0, note });
    setSituation('');
  };

  const handleTrackMe = () => {
    const shareUrl = `https://www.openstreetmap.org/?mlat=${coords.lat.toFixed(5)}&mlon=${coords.lon.toFixed(5)}#map=16/${coords.lat.toFixed(5)}/${coords.lon.toFixed(5)}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setTrackNotice(`GPS copied (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)})`);
    window.setTimeout(() => setTrackNotice(''), 3000);
  };

  return (
    <div className="space-y-5">
      {/* College & Team Credits Banner */}
      <TeamBanner />

      {/* Compact Live Status Row */}
      <StatusBadges />

      {/* 112-Inspired Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-700 via-red-700 to-slate-950 text-white p-6 sm:p-9 shadow-2xl shadow-rose-950/30 border border-white/10">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-rose-400/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3.5 max-w-xl text-center md:text-left">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider bg-white/15 border border-white/20 px-3.5 py-1.5 rounded-full backdrop-blur-sm">
              <ShieldAlert className="w-4 h-4 text-amber-300" /> 112 Smart Emergency Command
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {user ? `Stay Safe, ${user.name.split(' ')[0]}` : 'One-Tap Emergency Protection'}
            </h1>
            <ul className="space-y-1.5 text-xs sm:text-sm text-rose-50/90 md:border-l-2 md:border-amber-300/70 md:pl-3.5">
              <li>Automatic crash &amp; fall detection with 15s anti-false-alarm countdown</li>
              <li>Multi-Agent AI (Triage &rarr; Spatial &rarr; Dispatch) with live family tracking</li>
              <li>112 Services &mdash; Always available, offline SMS &amp; Battery Guard backup</li>
              <li>Check your request history &amp; crisis first-aid guidance anytime</li>
            </ul>
          </div>

          {/* Big Attractive Centerpiece SOS Button */}
          <div className="relative flex flex-col items-center shrink-0 py-3">
            <span className="pointer-events-none absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-rose-400/30 sos-radar-ring" />
            <span className="pointer-events-none absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-amber-300/20 sos-radar-ring-delayed" />

            <button
              onClick={() => triggerSOS({ triggerType: selectedService?.id || 'manual_sos', gForce: 1.0 })}
              className="sos-pulse-ring group relative w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-gradient-to-br from-white via-rose-50 to-rose-100 p-2.5 border-4 border-white/70 shadow-2xl active:scale-95 hover:scale-105 transition-transform duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
              aria-label="Trigger SOS Emergency"
            >
              <div className="w-full h-full rounded-full bg-gradient-to-br from-rose-500 via-red-600 to-rose-800 text-white flex flex-col items-center justify-center shadow-inner relative overflow-hidden">
                <span className="pointer-events-none absolute top-2 inset-x-6 h-10 rounded-full bg-gradient-to-b from-white/35 to-transparent" />
                <Siren className="w-8 h-8 sm:w-9 sm:h-9 mb-1 drop-shadow transition-transform duration-200 group-hover:rotate-12" />
                <span className="text-4xl sm:text-5xl font-black leading-none tracking-tight drop-shadow-md">
                  SOS
                </span>
                <span className="mt-1.5 px-3 py-0.5 rounded-full bg-white/20 border border-white/30 text-[11px] font-black uppercase tracking-[0.2em]">
                  Tap &bull; 112
                </span>
              </div>
            </button>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-widest text-rose-100/90">
              {selectedService ? `Triggers ${selectedService.label} (${selectedService.helpline})` : 'Instant Alert & Live GPS Dispatch'}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Actions 4x2 Grid (Inspired by 112 India) */}
      <section className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
          <Link to="/auth" className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <User className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">Profile</span>
          </Link>

          <Link to="/history" className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <History className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">SOS History</span>
          </Link>

          <Link to="/contacts" className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <Users className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">Contacts</span>
          </Link>

          <Link to="/settings" className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <Bell className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">Alerts</span>
          </Link>

          <a href="tel:112" className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <PhoneCall className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">Dial 112</span>
          </a>

          <Link to="/chat" className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <MessageSquareHeart className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">Chat AI</span>
          </Link>

          <button onClick={handleTrackMe} className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition">
              <MapPin className="w-5 h-5" />
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">TrackMe</span>
          </button>

          <button
            onClick={() => triggerSOS({ triggerType: 'manual_sos', gForce: 1.0 })}
            className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-rose-100 dark:hover:bg-rose-950/50 transition"
          >
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-red-600 text-white flex items-center justify-center font-black text-xs shadow-sm group-hover:scale-105 transition">
              SOS
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-rose-700 dark:text-rose-400">Emergency</span>
          </button>
        </div>
        {trackNotice && (
          <p className="mt-2 text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {trackNotice} — ready to paste &amp; share!
          </p>
        )}
      </section>

      {/* Contact Emergency Services 4x2 Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-black tracking-tight">
            Contact Emergency Services
          </h2>
          {selectedService && (
            <button
              onClick={() => setSelectedService(null)}
              className="text-xs font-bold text-rose-600 hover:underline"
            >
              Clear ({selectedService.label})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {EMERGENCY_SERVICES.map((svc) => {
            const Icon = svc.icon;
            const isSelected = selectedService?.id === svc.id;
            return (
              <button
                key={svc.id}
                onClick={() => setSelectedService(isSelected ? null : svc)}
                className={`group p-3.5 sm:p-4 rounded-2xl border text-center flex flex-col items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] ${
                  isSelected
                    ? 'bg-gradient-to-br from-rose-600 to-red-700 text-white border-rose-600 shadow-lg shadow-rose-600/30'
                    : 'glass-card hover:border-rose-400/70 hover:shadow-md'
                }`}
              >
                <span
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${
                    isSelected ? 'bg-white/20 text-white' : `${svc.iconBg} ${svc.accent}`
                  }`}
                >
                  <Icon className="w-6 h-6" />
                </span>
                <span className="text-xs sm:text-sm font-black tracking-wide">{svc.label}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                  Helpline {svc.helpline}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Service Context Action */}
        {selectedService && (
          <div className="glass-card p-3.5 rounded-2xl border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <strong className="text-rose-600 dark:text-rose-400">{selectedService.label}:</strong>{' '}
              {selectedService.description}
            </div>
            <div className="flex gap-2">
              <a
                href={`tel:${selectedService.helpline}`}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <PhoneCall className="w-3.5 h-3.5" /> Call {selectedService.helpline}
              </a>
              <button
                onClick={() =>
                  triggerSOS({
                    triggerType: selectedService.id,
                    gForce: 1.0,
                    note: `${selectedService.label} emergency selected`,
                  })
                }
                className="px-3.5 py-2 rounded-xl btn-primary text-xs"
              >
                Send {selectedService.label} SOS
              </button>
            </div>
          </div>
        )}

        {/* Interactive "Briefly describe the situation..." Input Bar */}
        <form onSubmit={handleSituationSubmit} className="glass-card p-2 rounded-2xl flex items-center gap-2">
          <input
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            placeholder={
              selectedService
                ? `Briefly describe the ${selectedService.label.toLowerCase()} situation...`
                : 'Briefly describe the situation (e.g. accident, bleeding, fire)...'
            }
            className="flex-1 bg-transparent px-3 py-2.5 text-sm focus:outline-none"
          />
          {isSpeechRecognitionSupported() && (
            <button
              type="button"
              onClick={handleMicInput}
              className={`p-2.5 rounded-xl border transition ${
                listening
                  ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              aria-label="Speak situation"
              title="Voice input"
            >
              <Mic className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl btn-primary text-xs sm:text-sm flex items-center gap-1.5 shrink-0"
          >
            <Send className="w-4 h-4" /> Send SOS
          </button>
        </form>
      </section>

      {/* SafeGuard AI Sensors, Simulation & Backup Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Desktop Crash & Fall Simulator */}
        <div className="glass-card p-4 rounded-2xl space-y-2.5 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Car className="w-4 h-4 text-rose-600" /> Auto-Detection Demo
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Test the 15-second verification countdown &amp; multi-agent AI pipeline on desktop.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => triggerSOS({ triggerType: 'crash', gForce: 4.8, gyroMag: 310 })}
              className="flex-1 py-2 px-3 rounded-xl btn-secondary text-xs flex items-center justify-center gap-1.5"
            >
              <Car className="w-3.5 h-3.5 text-amber-400" /> Crash (4.8g)
            </button>
            <button
              onClick={() => triggerSOS({ triggerType: 'fall', gForce: 0.35, gyroMag: 280 })}
              className="flex-1 py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-500" /> Fall (0.35g)
            </button>
          </div>
        </div>

        {/* Battery Guard */}
        <div className="glass-card p-4 rounded-2xl space-y-2.5 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <BatteryWarning className="w-4 h-4 text-amber-500" /> Battery Guard (20/10/5%)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Auto-sends GPS once per discharge cycle when battery runs low.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {[19, 9, 4].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => handleBatteryDemo(lvl, false)}
                  className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 hover:bg-amber-200"
                >
                  {lvl}%
                </button>
              ))}
              <button
                onClick={() => handleBatteryDemo(85, true)}
                className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200 flex items-center gap-1"
              >
                <BatteryCharging className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
            {batteryMsg && (
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{batteryMsg}</p>
            )}
          </div>
        </div>

        {/* Offline SMS Fallback */}
        <div className="glass-card p-4 rounded-2xl space-y-2.5 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-rose-600" /> Offline SMS Backup
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Network: <strong>{online ? 'Online' : 'Offline (Queued)'}</strong>. Pre-filled GPS SMS fallback.
            </p>
          </div>
          <a
            href={smsFallbackHref}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl btn-secondary"
          >
            <Send className="w-3.5 h-3.5" /> SMS Fallback ({primaryPhone})
          </a>
        </div>
      </section>
    </div>
  );
};
