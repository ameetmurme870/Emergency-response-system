import React, { useState } from 'react';
import { PhoneCall, ShieldAlert, Siren, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';

export const FloatingSOSButton: React.FC = () => {
  const { user } = useAuth();
  const { triggerSOS, pendingIncident } = useSafety();
  const [guestOpen, setGuestOpen] = useState(false);

  // Countdown modal is fullscreen above this; hide FAB while countdown is active
  if (pendingIncident) return null;

  const handlePress = () => {
    if (user) {
      triggerSOS({ triggerType: 'manual_sos', gForce: 1.0, note: 'Floating SOS button pressed' });
    } else {
      setGuestOpen(true);
    }
  };

  return (
    <>
      {/* Always-visible Floating SOS Button */}
      <div className="fixed bottom-20 right-4 md:bottom-7 md:right-7 z-40 flex flex-col items-center">
        {/* Expanding radar rings */}
        <span className="pointer-events-none absolute inset-0 rounded-full bg-rose-500/40 sos-radar-ring" />
        <span className="pointer-events-none absolute inset-0 rounded-full bg-red-500/30 sos-radar-ring-delayed" />

        <button
          type="button"
          onClick={handlePress}
          aria-label="Trigger Emergency SOS"
          title="Tap for Emergency SOS (112)"
          className="sos-fab group relative w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] rounded-full bg-gradient-to-br from-rose-500 via-red-600 to-rose-800 text-white border-[3px] border-white/90 dark:border-rose-100/90 flex flex-col items-center justify-center shadow-2xl shadow-red-600/50 transition-transform duration-200 hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400"
        >
          {/* Gloss highlight */}
          <span className="pointer-events-none absolute top-1.5 inset-x-3 h-5 rounded-full bg-gradient-to-b from-white/40 to-transparent" />

          <Siren className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-sm transition-transform duration-200 group-hover:rotate-12" />
          <span className="text-lg sm:text-xl font-black leading-none tracking-wider drop-shadow-sm mt-0.5">
            SOS
          </span>
          <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-widest text-rose-100/95 leading-none mt-0.5">
            112
          </span>
        </button>

        {/* Subtle label pill */}
        <span className="pointer-events-none mt-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-white text-[10px] font-bold tracking-wide shadow-md backdrop-blur-sm border border-white/10">
          {user ? 'TAP FOR SOS' : 'EMERGENCY'}
        </span>
      </div>

      {/* Quick Emergency Sheet for unauthenticated users on Login page */}
      {guestOpen && !user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-sos-title"
        >
          <div className="relative w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/80 shadow-2xl p-6 space-y-5">
            <button
              type="button"
              onClick={() => setGuestOpen(false)}
              aria-label="Close emergency dialog"
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center text-center gap-2.5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-red-700 text-white flex items-center justify-center shadow-lg shadow-rose-600/35">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h2 id="guest-sos-title" className="text-xl font-black tracking-tight">
                Need Immediate Help?
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                You can dial <strong>112</strong> right now without signing in. Sign in to enable AI dispatch, GPS family tracking, and trusted contact alerts.
              </p>
            </div>

            <div className="space-y-2.5">
              <a
                href="tel:112"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 hover:from-rose-500 hover:to-red-600 text-white font-black text-base flex items-center justify-center gap-2.5 shadow-lg shadow-rose-600/30 active:scale-[0.98] transition"
              >
                <PhoneCall className="w-5 h-5" />
                Call 112 Now
              </a>
              <button
                type="button"
                onClick={() => setGuestOpen(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-sm transition"
              >
                Back to Sign In
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
