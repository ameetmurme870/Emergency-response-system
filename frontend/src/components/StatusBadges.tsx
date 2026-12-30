import React from 'react';
import { Activity, Battery, MapPin, Wifi, WifiOff } from 'lucide-react';
import { useSafety } from '../context/SafetyContext';

export const StatusBadges: React.FC = () => {
  const { sensorsActive, gpsStatus, coords, battery, online, backendOnline, queuedCount } = useSafety();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        <Activity className={`w-5 h-5 ${sensorsActive ? 'text-emerald-500' : 'text-slate-400'}`} />
        <div className="min-w-0">
          <div className="text-[11px] text-slate-500 uppercase font-semibold">Sensors</div>
          <div className="text-xs font-bold truncate">{sensorsActive ? 'Active (IMU)' : 'Paused'}</div>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        <MapPin className={`w-5 h-5 ${gpsStatus === 'locked' ? 'text-emerald-500' : 'text-amber-500'}`} />
        <div className="min-w-0">
          <div className="text-[11px] text-slate-500 uppercase font-semibold">GPS</div>
          <div className="text-xs font-bold truncate">
            {coords.lat.toFixed(3)}, {coords.lon.toFixed(3)}
          </div>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        <Battery className={`w-5 h-5 ${battery.level <= 20 ? 'text-red-600' : 'text-emerald-500'}`} />
        <div className="min-w-0">
          <div className="text-[11px] text-slate-500 uppercase font-semibold">Battery</div>
          <div className="text-xs font-bold truncate">
            {battery.level}% {battery.charging ? '(Charging)' : ''}
          </div>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        {!online ? (
          <WifiOff className="w-5 h-5 text-red-600" />
        ) : backendOnline ? (
          <Wifi className="w-5 h-5 text-emerald-500" />
        ) : (
          <Wifi className="w-5 h-5 text-amber-500" />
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
  );
};
