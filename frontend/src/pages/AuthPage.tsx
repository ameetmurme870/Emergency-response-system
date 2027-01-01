import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Siren,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { EarthGlobe3D } from '../components/EarthGlobe3D';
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
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup({ name, email, password, phone, blood_group: bloodGroup, medical_notes: medicalNotes });
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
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
    setSubmitting(true);
    try {
      await login(demoEmail, demoPass);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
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
      <div className="max-w-xl mx-auto glass-card p-6 sm:p-8 rounded-3xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">Medical &amp; Safety Profile</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Shared automatically with emergency responders during Critical SOS dispatches.
            </p>
          </div>
          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200 uppercase">
            {user.role}
          </span>
        </div>

        <form onSubmit={handleProfileUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">Full Name</label>
            <input
              defaultValue={user.name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">Phone</label>
              <input
                defaultValue={user.phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">Blood Group</label>
              <input
                defaultValue={user.blood_group}
                onChange={(e) => setBloodGroup(e.target.value)}
                placeholder="e.g. O+"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5 text-slate-700 dark:text-slate-300">Medical Notes / Allergies</label>
            <textarea
              rows={3}
              defaultValue={user.medical_notes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>
          <button className="w-full py-3 rounded-xl btn-primary text-sm">
            Save Medical Profile
          </button>
          {savedMsg && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{savedMsg}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-11rem)] flex items-center justify-center py-2 sm:py-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Hero Panel — Welcoming Brand & Safety Highlights */}
        <section className="lg:col-span-6 relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-700 via-red-700 to-slate-950 text-white p-7 sm:p-9 shadow-2xl shadow-rose-950/30 flex flex-col justify-between gap-7">
          {/* Ambient glow effects */}
          <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-rose-400/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-20 w-72 h-72 rounded-full bg-amber-400/20 blur-3xl" />

          <div className="relative space-y-6">
            {/* College & App Branding */}
            <div className="flex items-center gap-3.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="SurakshaSathi"
                  className="w-12 h-12 rounded-2xl object-cover shadow-lg ring-2 ring-white/30"
                />
                <img
                  src="/gndec-logo.png"
                  alt="GNDEC Bidar"
                  className="w-11 h-11 rounded-2xl object-contain bg-white p-1 shadow-md"
                />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight leading-none">
                  Suraksha<span className="text-amber-300">Sathi</span>
                </h1>
                <p className="text-[11px] font-semibold text-rose-100/85 mt-1">
                  GNDEC Bidar &bull; Dept. of CSE
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                24/7 AI Emergency Shield
              </div>
              <h2 className="text-3xl sm:text-4xl font-black leading-[1.12] tracking-tight">
                Your Life-Saving Safety Companion.
              </h2>
              <p className="text-sm text-rose-50/85 leading-relaxed max-w-md">
                Sign in to access one-tap SOS alerts, automatic crash &amp; fall detection, live GPS family tracking, and multi-agent AI emergency dispatch.
              </p>
            </div>

            {/* Interactive 3D Earth Globe */}
            <div className="relative w-full h-56 sm:h-64 rounded-2xl bg-slate-950/35 border border-white/10 overflow-hidden shadow-inner">
              <EarthGlobe3D className="w-full h-full" />
            </div>

            {/* Key feature tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Siren className="w-5 h-5 text-amber-300" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">One-Tap 112 SOS</p>
                  <p className="text-[11px] text-rose-100/75 mt-0.5">Always visible on every screen</p>
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5 text-emerald-300" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">Auto Crash Detection</p>
                  <p className="text-[11px] text-rose-100/75 mt-0.5">10s anti-false-alarm timer</p>
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5 text-sky-300" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">Live GPS Tracking</p>
                  <p className="text-[11px] text-rose-100/75 mt-0.5">Nearest hospital &amp; police</p>
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-pink-300" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">Family Alerts</p>
                  <p className="text-[11px] text-rose-100/75 mt-0.5">SMS, WhatsApp &amp; offline backup</p>
                </div>
              </div>
            </div>
          </div>

          {/* Direct Emergency Call Bar */}
          <div className="relative rounded-2xl bg-slate-950/40 border border-white/15 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-extrabold text-white">In immediate danger?</p>
              <p className="text-rose-100/75">No account needed to call 112.</p>
            </div>
            <a
              href="tel:112"
              className="px-4 py-2 rounded-xl bg-white text-rose-700 hover:bg-rose-50 font-black text-xs flex items-center gap-1.5 shadow-md transition active:scale-95"
            >
              <PhoneCall className="w-4 h-4" /> Call 112
            </a>
          </div>
        </section>

        {/* Right Auth Card — Login First */}
        <section className="lg:col-span-6 glass-card rounded-3xl p-6 sm:p-8 flex flex-col justify-center space-y-5 shadow-xl">
          <div className="space-y-1.5 text-center sm:text-left">
            <h2 className="text-2xl font-black tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Create your safety account'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login'
                ? 'Already have an account? Sign in directly below to access your SOS dashboard.'
                : 'New to SurakshaSathi? Register in seconds for instant protection.'}
            </p>
          </div>

          {/* Login / Sign Up Switcher */}
          <div className="flex gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/90 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-md shadow-rose-600/25'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-md shadow-rose-600/25'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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

          {/* Email / Password Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {mode === 'signup' && (
              <>
                <input
                  required
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    placeholder="Phone (+91...)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition"
                  />
                  <input
                    placeholder="Blood Group (O+)"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition"
                  />
                </div>
                <input
                  placeholder="Medical Notes / Allergies (optional)"
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition"
                />
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                required
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                required
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl btn-primary text-sm flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              {submitting
                ? mode === 'login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'login'
                ? 'Sign In to Dashboard'
                : 'Create Safety Account'}
            </button>
          </form>

          {/* Toggle helper link */}
          <p className="text-center text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                New to SurakshaSathi?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Sign in directly
                </button>
              </>
            )}
          </p>

          {/* Divider */}
          <div className="flex items-center gap-3 text-[11px] font-bold uppercase text-slate-400">
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            <span>or continue with</span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Continue with Google */}
          <div className="space-y-2">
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
          </div>

          {/* Demo quick login */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              College Demo Quick Login
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickLogin('arjun@gndec.ac.in', 'demo1234')}
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-rose-50 hover:border-rose-300 dark:hover:bg-rose-950/40 dark:hover:border-rose-700 flex items-center justify-center gap-1.5 transition"
              >
                <ShieldCheck className="w-4 h-4 text-rose-600" />
                Demo User
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickLogin('admin@gndec.ac.in', 'admin1234')}
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                Admin User
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
