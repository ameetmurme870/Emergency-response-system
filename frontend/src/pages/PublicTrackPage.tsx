import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, ShieldAlert } from 'lucide-react';
import { SafetyMap } from '../components/SafetyMap';
import { getApiBase } from '../lib/api';
import { connectWebSocket } from '../lib/ws';
import { POILocation } from '../types';

interface PublicTrackData {
  incident_id: string;
  victim_name: string;
  blood_group: string;
  trigger_type: string;
  severity: string;
  status: string;
  latitude: number;
  longitude: number;
  address: string;
  nearest_hospital: POILocation;
  nearest_police: POILocation;
  eta_minutes: number;
}

export const PublicTrackPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<PublicTrackData | null>(null);
  const [error, setError] = useState('');

  const fetchTrack = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`${getApiBase()}/api/incidents/public/${id}`);
      if (!res.ok) throw new Error('Tracking session not found');
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tracking');
    }
  }, [id]);

  useEffect(() => {
    fetchTrack();
    const poll = window.setInterval(fetchTrack, 10000);
    return () => window.clearInterval(poll);
  }, [fetchTrack]);

  useEffect(() => {
    if (!id) return;
    return connectWebSocket(`/ws/track/${id}`, (msg) => {
      if (msg.type === 'location_update') {
        setData((prev) =>
          prev
            ? {
                ...prev,
                latitude: Number(msg.latitude),
                longitude: Number(msg.longitude),
              }
            : prev
        );
      }
    });
  }, [id]);

  if (error) {
    return <div className="glass-card p-6 rounded-2xl text-rose-600 text-sm font-bold">{error}</div>;
  }
  if (!data) {
    return <div className="p-6 text-sm text-slate-500">Connecting to live tracking feed...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-2xl bg-gradient-to-r from-rose-600 to-red-700 text-white shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase font-bold tracking-wider">
            <ShieldAlert className="w-4 h-4" /> Public Live Emergency Tracker
          </div>
          <h1 className="text-2xl font-black mt-1">{data.victim_name}</h1>
          <p className="text-xs text-rose-100 mt-0.5">
            Trigger: {data.trigger_type.toUpperCase()} &bull; Severity: {data.severity} &bull; Blood Group:{' '}
            {data.blood_group || 'Unknown'}
          </p>
        </div>
        <div className="bg-white/15 backdrop-blur-sm border border-white/20 px-4 py-2 rounded-xl text-xs font-bold">
          Ambulance ETA: ~{data.eta_minutes} min
        </div>
      </div>

      <div className="glass-card p-4 rounded-2xl space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{data.address || `${data.latitude.toFixed(5)}, ${data.longitude.toFixed(5)}`}</span>
        </div>
        <SafetyMap
          lat={data.latitude}
          lon={data.longitude}
          hospital={data.nearest_hospital}
          police={data.nearest_police}
          heightClass="h-80 sm:h-96"
        />
      </div>
    </div>
  );
};
