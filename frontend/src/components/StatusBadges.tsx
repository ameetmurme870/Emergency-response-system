import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Battery, MapPin, Wifi, WifiOff } from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { LiveLocationModal } from './LiveLocationModal';

export const StatusBadges: React.FC = () => {
  const { sensorsActive, gpsStatus, coords, battery, online, backendOnline, queuedCount } = useSafety();
  const [mapOpen, setMapOpen] = useState(false);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Link
          to="/settings"
          className="group p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400/70 hover:shadow-sm flex items-center gap-2.5 transition"
          title="Configure impact G-force & gyro thresholds"
        >
          <Activity
            className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${
              sensorsActive ? 'text-emerald-500' : 'text-slate-400'
            }`}
          />
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500 uppercase font-semibold">Sensors</div>
            <div className="text-xs font-bold truncate">
              {sensorsActive ? 'Active (IMU)' : 'Paused'}
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMapOpen(true)}
          className="group text-left p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 hover:ring-2 hover:ring-rose-500/15 hover:shadow-md flex items-center gap-2.5 transition active:scale-[0.98]"
          title="Open live GPS map, nearby hospital/police & share location"
        >
          <MapPin
            className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${
              gpsStatus === 'locked' ? 'text-emerald-500' : 'text-amber-500'
            }`}
          />
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500 uppercase font-semibold flex items-center gap-1">
              GPS
              <span className="text-[9px] font-extrabold text-rose-600 dark:text-rose-400 uppercase">
                &bull; Map
              </span>
            </div>
            <div className="text-xs font-bold truncate">
              {coords.lat.toFixed(3)}, {coords.lon.toFixed(3)}
            </div>
          </div>
        </button>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <Battery
            className={`w-5 h-5 shrink-0 ${battery.level <= 20 ? 'text-red-600' : 'text-emerald-500'}`}
          />
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500 uppercase font-semibold">Battery</div>
            <div className="text-xs font-bold truncate">
              {battery.level}% {battery.charging ? '(Charging)' : ''}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          {!online ? (
            <WifiOff className="w-5 h-5 shrink-0 text-red-600" />
          ) : backendOnline ? (
            <Wifi className="w-5 h-5 shrink-0 text-emerald-500" />
          ) : (
            <Wifi className="w-5 h-5 shrink-0 text-amber-500" />
          )}
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500 uppercase font-semibold">Network</div>
            <div className="text-xs font-bold truncate">
              {!online
                ? `Offline (${queuedCount} queued)`
                : backendOnline
                  ? 'Online'
                  : 'Online (API offline)'}
            </div>
          </div>
        </div>
      </div>

      <LiveLocationModal open={mapOpen} onClose={() => setMapOpen(false)} />
    </>
  );
};
