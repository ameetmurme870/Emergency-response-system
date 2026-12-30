import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Incident } from '../types';

export const HistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<Incident[]>([]);

  useEffect(() => {
    if (!user) return;
    apiRequest<Incident[]>('/api/incidents').then(setIncidents).catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="glass-card p-6 rounded-2xl text-center text-sm">
        Please sign in to view your incident history.
      </div>
    );
  }

  const badgeClass = (status: string) => {
    if (status === 'strike') return 'bg-rose-600 text-white';
    if (status === 'cancelled') return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
    if (status === 'resolved_real') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200';
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black flex items-center gap-2">
          <History className="w-5 h-5 text-rose-600" /> Incident History
        </h1>
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          Strikes: {user.strike_count} / 3
        </span>
      </div>

      {incidents.length === 0 ? (
        <div className="glass-card p-6 rounded-2xl text-sm text-slate-500">
          No incidents recorded yet.
        </div>
      ) : (
        <div className="space-y-3">
          {incidents.map((inc) => (
            <div
              key={inc.id}
              className="glass-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${badgeClass(inc.status)}`}>
                    {inc.status.replace('_', ' ')}
                  </span>
                  <span className="text-xs font-bold uppercase text-slate-500">
                    {inc.trigger_type} &bull; {inc.severity}
                  </span>
                </div>
                <p className="text-sm font-semibold mt-1">
                  {inc.address || `${inc.latitude.toFixed(4)}, ${inc.longitude.toFixed(4)}`}
                </p>
                <p className="text-[11px] text-slate-500">
                  {new Date(inc.created_at).toLocaleString()}
                </p>
              </div>
              <Link
                to={`/incident/${inc.id}`}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                View Details <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
