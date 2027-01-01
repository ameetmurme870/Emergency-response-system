import React, { useEffect, useState } from 'react';
import { Sliders } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { UserSettings } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [settings, setSettings] = useState<UserSettings>({
    impact_g_threshold: 5.0,
    gyro_dps_threshold: 300,
    countdown_seconds: 10,
    enable_voice_alerts: true,
    enable_sms_alerts: true,
    enable_whatsapp_alerts: true,
    allow_real_emergency_calls: false,
  });
  const [canEnableReal, setCanEnableReal] = useState(false);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (!user) return;
    apiRequest<{
      user_settings: UserSettings;
      server_mode: { can_enable_real_calls: boolean };
    }>('/api/settings')
      .then((res) => {
        setSettings(res.user_settings);
        setCanEnableReal(res.server_mode.can_enable_real_calls);
      })
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="glass-card p-6 rounded-2xl text-sm">
        Please sign in to configure safety thresholds and alert settings.
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved('');
    await apiRequest('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    await refreshUser();
    setSaved('Safety settings saved.');
  };

  return (
    <div className="max-w-xl mx-auto glass-card p-6 rounded-2xl space-y-5">
      <h1 className="text-xl font-black flex items-center gap-2">
        <Sliders className="w-5 h-5 text-rose-600" /> Safety &amp; Sensor Settings
      </h1>

      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-bold mb-1">
            Impact G-Force Threshold ({settings.impact_g_threshold}g)
          </label>
          <input
            type="range"
            min={2.0}
            max={15.0}
            step={0.2}
            value={settings.impact_g_threshold}
            onChange={(e) => setSettings({ ...settings, impact_g_threshold: Number(e.target.value) })}
            className="w-full accent-rose-600"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Real-world guide: 3g&ndash;4g = hard brake/bump &bull; <strong>5.0g (Recommended)</strong> = moderate crash/fall &bull; 8g+ = severe collision.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">
            Gyroscope Tumble Threshold ({settings.gyro_dps_threshold} deg/s)
          </label>
          <input
            type="range"
            min={100}
            max={600}
            step={10}
            value={settings.gyro_dps_threshold}
            onChange={(e) => setSettings({ ...settings, gyro_dps_threshold: Number(e.target.value) })}
            className="w-full accent-rose-600"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Real-world guide: <strong>300 deg/s (Recommended)</strong> filters normal phone turns while catching sudden falls or rollovers.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">
            Verification Countdown Duration ({settings.countdown_seconds}s)
          </label>
          <input
            type="range"
            min={5}
            max={30}
            step={1}
            value={settings.countdown_seconds}
            onChange={(e) => setSettings({ ...settings, countdown_seconds: Number(e.target.value) })}
            className="w-full accent-rose-600"
          />
        </div>

        <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={settings.enable_voice_alerts}
              onChange={(e) => setSettings({ ...settings, enable_voice_alerts: e.target.checked })}
            />
            Enable Automated Voice Call (112 / Sandbox)
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={settings.enable_sms_alerts}
              onChange={(e) => setSettings({ ...settings, enable_sms_alerts: e.target.checked })}
            />
            Enable SMS Alerts to Emergency Contacts
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={settings.enable_whatsapp_alerts}
              onChange={(e) => setSettings({ ...settings, enable_whatsapp_alerts: e.target.checked })}
            />
            Enable WhatsApp Alerts
          </label>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-1">
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              disabled={!canEnableReal}
              checked={settings.allow_real_emergency_calls}
              onChange={(e) => setSettings({ ...settings, allow_real_emergency_calls: e.target.checked })}
            />
            Enable Real 112 Dialing (Production Only)
          </label>
          <p className="text-[11px] text-amber-800 dark:text-amber-200">
            {canEnableReal
              ? 'Server is in production mode. Real dialing can be toggled.'
              : 'Locked in Sandbox/Demo Mode (ENV=development). Real 112 calls will never fire.'}
          </p>
        </div>

        <button className="w-full py-3 rounded-xl btn-primary">
          Save Settings
        </button>
        {saved && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{saved}</p>}
      </form>
    </div>
  );
};
