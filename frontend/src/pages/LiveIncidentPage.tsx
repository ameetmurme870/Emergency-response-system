import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle, Copy, ExternalLink, Hospital, Navigation, Shield } from 'lucide-react';
import { AgentTimeline } from '../components/AgentTimeline';
import { SafetyMap } from '../components/SafetyMap';
import { apiRequest } from '../lib/api';
import { connectWebSocket } from '../lib/ws';
import { AgentStep, Incident } from '../types';

export const LiveIncidentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadIncident = useCallback(async () => {
    if (!id) return;
    try {
      const data = await apiRequest<Incident>(`/api/incidents/${id}`);
      setIncident(data);
      setSteps(data.agent_log || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load incident');
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  useEffect(() => {
    if (!id) return;
    return connectWebSocket(`/ws/incident/${id}`, (msg) => {
      if (msg.type === 'agent_step' && msg.step) {
        setSteps((prev) => [...prev, msg.step as AgentStep]);
      } else if (msg.type === 'incident_dispatched') {
        loadIncident();
      }
    });
  }, [id, loadIncident]);

  const markOutcome = async (outcome: 'resolved_real' | 'cancelled_after_escalation') => {
    if (!id) return;
    const updated = await apiRequest<Incident>(`/api/incidents/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ outcome }),
    });
    setIncident(updated);
  };

  const simulateGpsMove = async () => {
    if (!id || !incident) return;
    const nextLat = Number((incident.latitude + 0.0012).toFixed(6));
    const nextLon = Number((incident.longitude + 0.0011).toFixed(6));
    await apiRequest(`/api/incidents/${id}/location`, {
      method: 'POST',
      body: JSON.stringify({ latitude: nextLat, longitude: nextLon }),
    });
    setIncident({ ...incident, latitude: nextLat, longitude: nextLon });
  };

  const copyTrackLink = () => {
    if (!incident) return;
    const url = `${window.location.origin}/track/${incident.id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (error) {
    return <div className="p-6 rounded-2xl bg-rose-50 text-rose-700 text-sm font-semibold">{error}</div>;
  }

  if (!incident) {
    return <div className="p-6 text-sm text-slate-500">Loading live incident...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-rose-600 text-white">
              {incident.severity}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-slate-100 dark:bg-slate-800">
              {incident.status}
            </span>
          </div>
          <h1 className="text-xl font-black mt-2">
            Live Incident — {incident.trigger_type.toUpperCase()}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{incident.address || 'Resolving address...'}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/track/${incident.id}`}
            className="px-3.5 py-2 rounded-xl btn-secondary text-xs flex items-center gap-1.5"
          >
            Public Family Track <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={copyTrackLink}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy Track Link'}
          </button>
          <button
            onClick={simulateGpsMove}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Navigation className="w-3.5 h-3.5 text-rose-600" /> Move GPS
          </button>
          {incident.status === 'dispatched' && (
            <>
              <button
                onClick={() => markOutcome('resolved_real')}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
              >
                <CheckCircle className="w-3.5 h-3.5" /> Mark Resolved
              </button>
              <button
                onClick={() => markOutcome('cancelled_after_escalation')}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1"
              >
                <AlertTriangle className="w-3.5 h-3.5" /> False Alarm (Log Strike)
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="font-black text-base">Multi-Agent Activity Timeline</h2>
          <AgentTimeline steps={steps} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="glass-card p-3.5 rounded-xl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 uppercase">
                <Hospital className="w-4 h-4" /> Nearest Hospital
              </div>
              <div className="font-bold text-sm mt-1">
                {incident.nearest_hospital?.name || 'Locating...'}
              </div>
              <div className="text-xs text-slate-500">
                {incident.nearest_hospital?.distance_km ?? '?'} km &bull; ETA ~{incident.eta_minutes} min
              </div>
            </div>

            <div className="glass-card p-3.5 rounded-xl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 uppercase">
                <Shield className="w-4 h-4" /> Nearest Police
              </div>
              <div className="font-bold text-sm mt-1">
                {incident.nearest_police?.name || 'Locating...'}
              </div>
              <div className="text-xs text-slate-500">
                {incident.nearest_police?.distance_km ?? '?'} km away
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-black text-base">Live Emergency Map</h2>
          <SafetyMap
            lat={incident.latitude}
            lon={incident.longitude}
            hospital={incident.nearest_hospital}
            police={incident.nearest_police}
          />
        </div>
      </div>

      {/* Alert Delivery Status */}
      <div className="glass-card p-5 rounded-2xl">
        <h2 className="font-black text-base mb-3">Alert Delivery Status ({incident.alerts.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <th className="py-2 pr-3">Recipient</th>
                <th className="py-2 pr-3">Channel</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {incident.alerts.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 pr-3 font-semibold">
                    {a.recipient_name}
                    <div className="text-[11px] font-mono text-slate-500">{a.recipient_phone}</div>
                  </td>
                  <td className="py-2.5 pr-3 uppercase font-bold">{a.channel}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">
                      {a.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-600 dark:text-slate-300 max-w-md">{a.message_body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
