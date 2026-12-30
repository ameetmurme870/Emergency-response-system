import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Incident, User } from '../types';

interface AdminOverview {
  kpis: {
    total_users: number;
    blacklisted_users: number;
    total_incidents: number;
    active_strikes: number;
    alerts_logged: number;
    false_alarm_rate_pct: number;
  };
  charts: {
    incidents_per_day: { date: string; count: number }[];
    status_breakdown: Record<string, number>;
  };
  system_health: {
    env: string;
    demo_mode: boolean;
    production_dialing_allowed: boolean;
    llm_mode: string;
    twilio_configured: boolean;
  };
  users: User[];
  recent_incidents: Incident[];
}

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access required');
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') load();
  }, [user, load]);

  const handleResetStrikes = async (userId: number) => {
    await apiRequest(`/api/admin/users/${userId}/reset-strikes`, { method: 'POST' });
    await load();
  };

  if (user?.role !== 'admin') {
    return (
      <div className="glass-card p-6 rounded-2xl text-sm">
        Admin access required. Sign in with <code>admin@gndec.ac.in</code> / <code>admin1234</code>.
      </div>
    );
  }

  if (error) return <div className="p-4 text-rose-600 text-sm">{error}</div>;
  if (!data) return <div className="p-4 text-sm text-slate-500">Loading admin dashboard...</div>;

  const maxDayCount = Math.max(1, ...data.charts.incidents_per_day.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-rose-600" /> Admin Command Dashboard
        </h1>
        <button
          onClick={load}
          className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          ['Users', data.kpis.total_users],
          ['Blacklisted', data.kpis.blacklisted_users],
          ['Incidents', data.kpis.total_incidents],
          ['Active Strikes', data.kpis.active_strikes],
          ['Alerts Logged', data.kpis.alerts_logged],
          ['False-Alarm %', `${data.kpis.false_alarm_rate_pct}%`],
        ].map(([label, val]) => (
          <div key={String(label)} className="glass-card p-4 rounded-2xl">
            <div className="text-[11px] text-slate-500 uppercase font-bold">{label}</div>
            <div className="text-2xl font-black mt-1">{val}</div>
          </div>
        ))}
      </div>

      {/* Charts + System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-5 rounded-2xl">
          <h2 className="font-black text-sm mb-3">Incidents Per Day</h2>
          {data.charts.incidents_per_day.length === 0 ? (
            <p className="text-xs text-slate-500">No incident data yet.</p>
          ) : (
            <div className="flex items-end gap-3 h-36 pt-4">
              {data.charts.incidents_per_day.map((d) => (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-bold">{d.count}</span>
                  <div
                    className="w-full max-w-[40px] bg-gradient-to-t from-rose-700 to-rose-500 rounded-t-lg transition-all"
                    style={{ height: `${Math.max(12, (d.count / maxDayCount) * 90)}px` }}
                  />
                  <span className="text-[10px] text-slate-500">{d.date.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5 rounded-2xl space-y-2">
          <h2 className="font-black text-sm mb-2">System Health &amp; Safety Guard</h2>
          <div className="text-xs space-y-2">
            <div>Environment: <strong>{data.system_health.env}</strong></div>
            <div>Demo / Sandbox Mode: <strong>{data.system_health.demo_mode ? 'ENABLED (Safe)' : 'DISABLED'}</strong></div>
            <div>Real 112 Dialing Allowed: <strong>{data.system_health.production_dialing_allowed ? 'YES' : 'NO'}</strong></div>
            <div>LLM Provider: <strong>{data.system_health.llm_mode}</strong></div>
            <div>Twilio Credentials: <strong>{data.system_health.twilio_configured ? 'Configured' : 'Mocked (Sandbox)'}</strong></div>
          </div>
        </div>
      </div>

      {/* Blacklist & Strike Management */}
      <div className="glass-card p-5 rounded-2xl">
        <h2 className="font-black text-sm mb-3">Users &amp; 3-Strike Blacklist Management</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Strikes</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-bold">{u.name}</td>
                  <td className="py-2.5 pr-3">{u.email}</td>
                  <td className="py-2.5 pr-3 font-mono">{u.strike_count} / 3</td>
                  <td className="py-2.5 pr-3">
                    {u.is_blacklisted ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-bold">BLACKLISTED</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200 font-bold">
                        ACTIVE
                      </span>
                    )}
                  </td>
                  <td className="py-2.5">
                    {u.strike_count > 0 && (
                      <button
                        onClick={() => handleResetStrikes(u.id)}
                        className="px-3 py-1.5 rounded-lg btn-secondary text-xs"
                      >
                        Reset Strikes
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
