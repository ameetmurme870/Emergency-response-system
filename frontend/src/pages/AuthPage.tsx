import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { consumeSupabaseAuthCallback, startSupabaseGoogleSignIn } from '../lib/supabaseAuth';
import { User } from '../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: Record<string, string | number>
          ) => void;
        };
      };
    };
  }
}

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

export const AuthPage: React.FC = () => {
  const { user, login, loginWithGoogle, loginWithSupabase, signup, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showDemoGoogle, setShowDemoGoogle] = useState(false);
  const [demoGoogleName, setDemoGoogleName] = useState('GNDEC Student');
  const [demoGoogleEmail, setDemoGoogleEmail] = useState('student.google@gmail.com');
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  // Login / Signup state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState(user?.blood_group || 'O+');
  const [medicalNotes, setMedicalNotes] = useState(user?.medical_notes || '');

  // Handle Supabase Google OAuth callback hash (#access_token=...)
  useEffect(() => {
    const { accessToken, error: authError } = consumeSupabaseAuthCallback();
    if (authError) {
      setError(authError);
      return;
    }
    if (!accessToken) return;

    setError('');
    setGoogleLoading(true);
    loginWithSupabase(accessToken)
      .then(() => navigate('/'))
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Supabase Google sign-in failed');
      })
      .finally(() => setGoogleLoading(false));
  }, [loginWithSupabase, navigate]);

  // Dynamically load Google Identity Services when VITE_GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (user || !googleClientId) return;

    const initGsi = () => {
      if (!window.google || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (res) => {
          setError('');
          setGoogleLoading(true);
          try {
            await loginWithGoogle({ credential: res.credential });
            navigate('/');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Google sign-in failed');
          } finally {
            setGoogleLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 360,
        text: 'continue_with',
      });
    };

    if (window.google) {
      initGsi();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
  }, [user, googleClientId, loginWithGoogle, navigate]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup({ name, email, password, phone, blood_group: bloodGroup, medical_notes: medicalNotes });
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    }
  };

  const handleDemoGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle({
        demo_email: demoGoogleEmail,
        demo_name: demoGoogleName,
      });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google demo sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPass: string) => {
    setError('');
    try {
      await login(demoEmail, demoPass);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    await apiRequest<User>('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify({
        name: name || user?.name,
        phone: phone || user?.phone,
        blood_group: bloodGroup,
        medical_notes: medicalNotes,
      }),
    });
    await refreshUser();
    setSavedMsg('Medical profile updated.');
  };

  if (user) {
    return (
      <div className="max-w-xl mx-auto glass-card p-6 rounded-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-black">Medical &amp; Safety Profile</h1>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200 uppercase">
            {user.role}
          </span>
        </div>
        <p className="text-xs text-slate-500">
          This information is shared automatically with emergency responders during Critical SOS dispatches.
        </p>

        <form onSubmit={handleProfileUpdate} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Full Name</label>
            <input
              defaultValue={user.name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Phone</label>
              <input
                defaultValue={user.phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Blood Group</label>
              <input
                defaultValue={user.blood_group}
                onChange={(e) => setBloodGroup(e.target.value)}
                placeholder="e.g. O+"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Medical Notes / Allergies</label>
            <textarea
              rows={3}
              defaultValue={user.medical_notes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>
          <button className="w-full py-2.5 rounded-xl btn-primary text-sm">
            Save Medical Profile
          </button>
          {savedMsg && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{savedMsg}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto glass-card p-6 rounded-2xl space-y-5">
      <div className="flex flex-col items-center text-center gap-2">
        <div className="flex items-center justify-center gap-4">
          <img
            src="/gndec-logo.png"
            alt="Guru Nanak Dev Engineering College, Bidar"
            className="w-16 h-16 rounded-2xl object-contain bg-white p-1 shadow-md ring-1 ring-slate-200 dark:ring-slate-700"
          />
          <div className="h-10 w-px bg-slate-200 dark:bg-slate-700" />
          <img
            src="/logo.png"
            alt="SurakshaSathi"
            className="w-16 h-16 rounded-2xl object-cover shadow-md ring-1 ring-sky-400/40"
          />
        </div>
        <div>
          <h1 className="text-xl font-black tracking-tight">
            Suraksha<span className="text-sky-600 dark:text-sky-400">Sathi</span>
          </h1>
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
            Guru Nanak Dev Engineering College, Bidar &ndash; Dept. of CSE
          </p>
        </div>
      </div>

      <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
        <button
          onClick={() => setMode('login')}
          className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${
            mode === 'login' ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Login
        </button>
        <button
          onClick={() => setMode('signup')}
          className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${
            mode === 'signup' ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Sign Up
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Continue with Google */}
      <div className="space-y-2.5">
        {googleClientId ? (
          <div ref={googleBtnRef} className="flex justify-center" />
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setError('');
                setGoogleLoading(true);
                startSupabaseGoogleSignIn();
              }}
              disabled={googleLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 shadow-sm transition"
            >
              <GoogleIcon />
              {googleLoading ? 'Signing in with Google...' : 'Continue with Google'}
            </button>
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowDemoGoogle((s) => !s)}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline"
              >
                {showDemoGoogle ? 'Hide demo Google login' : 'Use demo Google login instead'}
              </button>
            </div>
          </div>
        )}

        {showDemoGoogle && !googleClientId && (
          <form
            onSubmit={handleDemoGoogleSubmit}
            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
          >
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Demo Google Sign-In (set <code>VITE_GOOGLE_CLIENT_ID</code> &amp; <code>GOOGLE_CLIENT_ID</code> in <code>.env</code> for live OAuth)
            </p>
            <input
              required
              placeholder="Google Display Name"
              value={demoGoogleName}
              onChange={(e) => setDemoGoogleName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <input
              required
              type="email"
              placeholder="Google Email"
              value={demoGoogleEmail}
              onChange={(e) => setDemoGoogleEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="submit"
              disabled={googleLoading}
              className="w-full py-2 rounded-lg btn-secondary text-xs"
            >
              {googleLoading ? 'Signing in...' : 'Confirm Google Account'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-3 text-[11px] font-bold uppercase text-slate-400">
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
          <span>or with email</span>
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>

      <form onSubmit={handleAuthSubmit} className="space-y-3">
        {mode === 'signup' && (
          <>
            <input
              required
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Phone (+91...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
              <input
                placeholder="Blood Group (O+)"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>
            <input
              placeholder="Medical Notes / Allergies"
              value={medicalNotes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </>
        )}
        <input
          required
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
        />
        <input
          required
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
        />
        <button className="w-full py-3 rounded-xl btn-primary text-sm flex items-center justify-center gap-2">
          <UserPlus className="w-4 h-4" />
          {mode === 'login' ? 'Sign In' : 'Create Safety Account'}
        </button>
      </form>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <p className="text-xs font-bold text-slate-500 uppercase">College Demo Quick Login</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => quickLogin('arjun@gndec.ac.in', 'demo1234')}
            className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1 transition"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />
            Demo User
          </button>
          <button
            onClick={() => quickLogin('admin@gndec.ac.in', 'admin1234')}
            className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            Admin User
          </button>
        </div>
      </div>
    </div>
  );
};
