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
}

const EMERGENCY_SERVICES: EmergencyServiceItem[] = [
  { id: 'police', label: 'POLICE', helpline: '100', description: 'Crime, theft, assault, or immediate threat', icon: Siren },
  { id: 'fire', label: 'FIRE', helpline: '101', description: 'Fire outbreak, gas leak, or smoke rescue', icon: Flame },
  { id: 'medical', label: 'MEDICAL', helpline: '108', description: 'Accident, injury, cardiac, or ambulance', icon: Ambulance },
  { id: 'disaster', label: 'DISASTER', helpline: '1078', description: 'Flood, earthquake, collapse, or hazard', icon: AlertTriangle },
  { id: 'woman', label: 'WOMAN', helpline: '181', description: 'Women safety & harassment helpline', icon: Shield },
  { id: 'child', label: 'CHILD', helpline: '1098', description: 'Child protection & emergency support', icon: Baby },
  { id: 'elderly', label: 'ELDERLY', helpline: '14567', description: 'Senior citizen urgent assistance', icon: HeartHandshake },
  { id: 'railway', label: 'RAILWAY', helpline: '139', description: 'Train/station medical or security help', icon: TrainFront },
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
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-700 via-red-700 to-rose-900 text-white p-5 sm:p-7 shadow-xl shadow-rose-950/25">
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-white/15 border border-white/20 px-3 py-1 rounded-full">
              <ShieldAlert className="w-3.5 h-3.5" /> 112 Smart Emergency Service
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              {user ? `Stay Safe, ${user.name.split(' ')[0]}` : 'One-Tap Emergency Protection'}
            </h1>
            <ul className="space-y-1 text-xs sm:text-sm text-rose-50/90 border-l-2 border-white/40 pl-3">
              <li>Automatic crash &amp; fall detection with 15s anti-false-alarm countdown</li>
              <li>Multi-Agent AI (Triage &rarr; Spatial &rarr; Dispatch) with live family tracking</li>
              <li>112 Services &mdash; Always available, offline SMS &amp; Battery Guard backup</li>
              <li>Check your request history &amp; crisis first-aid guidance anytime</li>
            </ul>
          </div>

          <button
            onClick={() => triggerSOS({ triggerType: selectedService?.id || 'manual_sos', gForce: 1.0 })}
            className="sos-pulse-ring self-center sm:self-auto shrink-0 w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-white text-rose-700 border-4 border-rose-200/80 flex flex-col items-center justify-center active:scale-95 hover:scale-[1.03] transition-transform"
            aria-label="Trigger SOS Emergency"
          >
            <span className="text-4xl font-black leading-none tracking-tighter bg-gradient-to-br from-rose-600 to-emerald-600 bg-clip-text text-transparent">
              112
            </span>
            <span className="text-[11px] font-black uppercase tracking-widest mt-1 text-rose-700">
              Tap SOS
            </span>
          </button>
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
                className={`p-3.5 sm:p-4 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition-all active:scale-[0.97] ${
                  isSelected
                    ? 'bg-rose-600 text-white border-rose-600 shadow-lg shadow-rose-600/25'
                    : 'glass-card hover:border-rose-400/70'
                }`}
              >
                <Icon className={`w-7 h-7 ${isSelected ? 'text-white' : 'text-rose-700 dark:text-rose-400'}`} />
                <span className="text-xs sm:text-sm font-black tracking-wide">{svc.label}</span>
                <span className={`text-[10px] font-bold ${isSelected ? 'text-rose-100' : 'text-slate-500'}`}>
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
