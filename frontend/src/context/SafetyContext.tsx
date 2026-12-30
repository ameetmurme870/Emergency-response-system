import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, getApiBase } from '../lib/api';
import { analyzeDeviceMotion } from '../lib/motionDetector';
import { enqueueOfflineSOS, getQueuedSOS, removeQueuedSOS } from '../lib/offlineQueue';
import { connectWebSocket } from '../lib/ws';
import { Contact, Incident } from '../types';
import { useAuth } from './AuthContext';

interface BatteryInfo {
  level: number;
  charging: boolean;
  supported: boolean;
}

interface SafetyContextValue {
  coords: { lat: number; lon: number };
  gpsStatus: 'locked' | 'simulated' | 'pending';
  online: boolean;
  backendOnline: boolean;
  queuedCount: number;
  battery: BatteryInfo;
  sensorsActive: boolean;
  demoMode: boolean;
  pendingIncident: Incident | null;
  pendingGForce: number;
  contacts: Contact[];
  darkMode: boolean;
  toggleDarkMode: () => void;
  setSensorsActive: (v: boolean) => void;
  triggerSOS: (opts: {
    triggerType: string;
    gForce?: number;
    gyroMag?: number;
    skipCountdown?: boolean;
    note?: string;
  }) => Promise<void>;
  resolveCountdown: (
    outcome: 'cancelled_safe' | 'escalate_now',
    distressDetected?: boolean,
    distressTranscript?: string
  ) => Promise<void>;
  reportBatteryLevel: (levelPercent: number, charging?: boolean) => Promise<{ message: string; triggered: boolean }>;
  refreshContacts: () => Promise<void>;
}

const SafetyContext = createContext<SafetyContextValue | null>(null);

export const SafetyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Default coordinates: Guru Nanak Dev Engineering College, Bidar
  const [coords, setCoords] = useState({ lat: 17.9104, lon: 77.5199 });
  const [gpsStatus, setGpsStatus] = useState<'locked' | 'simulated' | 'pending'>('simulated');
  const [online, setOnline] = useState<boolean>(navigator.onLine);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [queuedCount, setQueuedCount] = useState<number>(0);
  const [battery, setBattery] = useState<BatteryInfo>({ level: 82, charging: false, supported: false });
  const [sensorsActive, setSensorsActive] = useState<boolean>(true);
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [pendingIncident, setPendingIncident] = useState<Incident | null>(null);
  const [pendingGForce, setPendingGForce] = useState<number>(1.0);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('safeguard_dark') === 'true');
  const cycleIdRef = useRef<string>(`cycle-${Date.now()}`);
  const lastMotionTriggerRef = useRef<number>(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('safeguard_dark', String(darkMode));
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode((d) => !d);

  const refreshContacts = useCallback(async () => {
    if (!user) {
      setContacts([]);
      return;
    }
    try {
      const list = await apiRequest<Contact[]>('/api/contacts');
      setContacts(list);
    } catch {
      // ignore offline
    }
  }, [user]);

  useEffect(() => {
    refreshContacts();
  }, [refreshContacts]);

  // Health & Sandbox mode check
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch(`${getApiBase()}/api/health`);
        if (res.ok) {
          const data = await res.json();
          setDemoMode(Boolean(data.demo_mode));
          setBackendOnline(true);
        } else {
          setBackendOnline(false);
        }
      } catch {
        setBackendOnline(false);
      }
    };
    checkHealth();
    const id = window.setInterval(checkHealth, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Geolocation watcher
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setGpsStatus('locked');
      },
      () => {
        setGpsStatus('simulated');
      },
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Flush offline IndexedDB queue when online
  const flushOfflineQueue = useCallback(async () => {
    const items = await getQueuedSOS().catch(() => []);
    setQueuedCount(items.length);
    if (!online || !user || items.length === 0) return;

    for (const item of items) {
      try {
        await apiRequest<Incident>('/api/incidents/trigger', {
          method: 'POST',
          body: JSON.stringify({
            trigger_type: 'offline_sync',
            latitude: item.latitude,
            longitude: item.longitude,
            g_force: item.g_force,
            gyro_magnitude: item.gyro_magnitude,
            audio_distress_detected: item.audio_distress_detected,
            distress_transcript: item.distress_transcript,
            skip_countdown: true,
          }),
        });
        if (item.id !== undefined) {
          await removeQueuedSOS(item.id);
        }
      } catch {
        break;
      }
    }
    const remaining = await getQueuedSOS().catch(() => []);
    setQueuedCount(remaining.length);
  }, [online, user]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      flushOfflineQueue();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    flushOfflineQueue();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushOfflineQueue]);

  const reportBatteryLevel = useCallback(
    async (levelPercent: number, charging = false) => {
      setBattery((b) => ({ ...b, level: levelPercent, charging }));
      if (charging) {
        cycleIdRef.current = `cycle-${Date.now()}`;
      }
      if (!user) {
        return { triggered: false, message: 'Sign in to enable Battery Guard alerts.' };
      }
      return apiRequest<{ triggered: boolean; message: string }>('/api/battery/report', {
        method: 'POST',
        body: JSON.stringify({
          level_percent: levelPercent,
          is_charging: charging,
          discharge_cycle_id: cycleIdRef.current,
          latitude: coords.lat,
          longitude: coords.lon,
        }),
      });
    },
    [user, coords]
  );

  // Battery Status API
  useEffect(() => {
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, cb: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    nav.getBattery().then((bat) => {
      const update = () => {
        const pct = Math.round(bat.level * 100);
        setBattery({ level: pct, charging: bat.charging, supported: true });
        if (bat.charging) {
          cycleIdRef.current = `cycle-${Date.now()}`;
        } else if (pct <= 20 && user) {
          reportBatteryLevel(pct, false).catch(() => {});
        }
      };
      update();
      bat.addEventListener('levelchange', update);
      bat.addEventListener('chargingchange', update);
    });
  }, [user, reportBatteryLevel]);

  const triggerSOS = useCallback(
    async ({
      triggerType,
      gForce = 1.0,
      gyroMag = 0.0,
      skipCountdown = false,
      note = '',
    }: {
      triggerType: string;
      gForce?: number;
      gyroMag?: number;
      skipCountdown?: boolean;
      note?: string;
    }) => {
      if (!user) {
        navigate('/auth');
        return;
      }
      setPendingGForce(gForce);

      if (!navigator.onLine) {
        await enqueueOfflineSOS({
          trigger_type: triggerType,
          latitude: coords.lat,
          longitude: coords.lon,
          g_force: gForce,
          gyro_magnitude: gyroMag,
          audio_distress_detected: Boolean(note),
          distress_transcript: note,
          created_at: new Date().toISOString(),
        });
        const items = await getQueuedSOS();
        setQueuedCount(items.length);
        return;
      }

      try {
        const inc = await apiRequest<Incident>('/api/incidents/trigger', {
          method: 'POST',
          body: JSON.stringify({
            trigger_type: triggerType,
            latitude: coords.lat,
            longitude: coords.lon,
            g_force: gForce,
            gyro_magnitude: gyroMag,
            audio_distress_detected: Boolean(note),
            distress_transcript: note,
            skip_countdown: skipCountdown,
          }),
        });
        if (skipCountdown) {
          navigate(`/incident/${inc.id}`);
        } else {
          setPendingIncident(inc);
        }
      } catch {
        // Queue locally if request failed due to flaky network
        await enqueueOfflineSOS({
          trigger_type: triggerType,
          latitude: coords.lat,
          longitude: coords.lon,
          g_force: gForce,
          gyro_magnitude: gyroMag,
          audio_distress_detected: Boolean(note),
          distress_transcript: note,
          created_at: new Date().toISOString(),
        });
        const items = await getQueuedSOS();
        setQueuedCount(items.length);
      }
    },
    [user, coords, navigate]
  );

  // DeviceMotion sensor listener
  useEffect(() => {
    if (!sensorsActive || !user || pendingIncident) return;
    const handler = (ev: DeviceMotionEvent) => {
      const now = Date.now();
      if (now - lastMotionTriggerRef.current < 10000) return;
      const spike = analyzeDeviceMotion(ev, {
        impactGThreshold: user.settings.impact_g_threshold,
        gyroDpsThreshold: user.settings.gyro_dps_threshold,
      });
      if (spike) {
        lastMotionTriggerRef.current = now;
        triggerSOS({ triggerType: spike.type, gForce: spike.gForce, gyroMag: spike.gyroMag });
      }
    };
    window.addEventListener('devicemotion', handler);
    return () => window.removeEventListener('devicemotion', handler);
  }, [sensorsActive, user, pendingIncident, triggerSOS]);

  // WebSocket listener for hardware ESP32 sensor alerts
  useEffect(() => {
    if (!user) return;
    return connectWebSocket(`/ws/user/${user.id}`, (msg) => {
      if (msg.type === 'sensor_alert' && typeof msg.incident_id === 'string') {
        apiRequest<Incident>(`/api/incidents/${msg.incident_id}`)
          .then((inc) => {
            setPendingGForce(Number(msg.g_force || 3.5));
            setPendingIncident(inc);
          })
          .catch(() => {});
      }
    });
  }, [user]);

  const resolveCountdown = async (
    outcome: 'cancelled_safe' | 'escalate_now',
    distressDetected = false,
    distressTranscript = ''
  ) => {
    if (!pendingIncident) return;
    const incId = pendingIncident.id;
    setPendingIncident(null);

    const updated = await apiRequest<Incident>(`/api/incidents/${incId}/verify`, {
      method: 'POST',
      body: JSON.stringify({
        outcome,
        audio_distress_detected: distressDetected,
        distress_transcript: distressTranscript,
        latitude: coords.lat,
        longitude: coords.lon,
      }),
    });

    if (outcome === 'escalate_now') {
      navigate(`/incident/${updated.id}`);
    }
  };

  return (
    <SafetyContext.Provider
      value={{
        coords,
        gpsStatus,
        online,
        backendOnline,
        queuedCount,
        battery,
        sensorsActive,
        demoMode,
        pendingIncident,
        pendingGForce,
        contacts,
        darkMode,
        toggleDarkMode,
        setSensorsActive,
        triggerSOS,
        resolveCountdown,
        reportBatteryLevel,
        refreshContacts,
      }}
    >
      {children}
    </SafetyContext.Provider>
  );
};

export function useSafety(): SafetyContextValue {
  const ctx = useContext(SafetyContext);
  if (!ctx) throw new Error('useSafety must be used inside SafetyProvider');
  return ctx;
}
