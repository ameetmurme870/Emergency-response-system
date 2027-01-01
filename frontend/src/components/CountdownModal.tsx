import React, { useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Mic, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';
import { alarmAudio } from '../lib/alarmAudio';
import { startDistressKeywordListener } from '../lib/speech';

export const CountdownModal: React.FC = () => {
  const { user } = useAuth();
  const { pendingIncident, pendingGForce, resolveCountdown } = useSafety();
  const initialSeconds = user?.settings.countdown_seconds || 10;
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [distressText, setDistressText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!pendingIncident) return;
    setSecondsLeft(initialSeconds);
    setDistressText('');
    setSubmitting(false);

    alarmAudio.start();
    const stopMic = startDistressKeywordListener((transcript) => {
      setDistressText(transcript);
    });

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(interval);
      alarmAudio.stop();
      stopMic();
    };
  }, [pendingIncident, initialSeconds]);

  useEffect(() => {
    if (!pendingIncident) return;
    alarmAudio.setUrgent(secondsLeft > 0 && secondsLeft <= 3);
    if (secondsLeft === 0 && !submitting) {
      setSubmitting(true);
      alarmAudio.stop();
      resolveCountdown('escalate_now', Boolean(distressText), distressText);
    }
  }, [pendingIncident, secondsLeft, submitting, distressText, resolveCountdown]);

  if (!pendingIncident) return null;

  const handleCancel = async () => {
    if (submitting) return;
    setSubmitting(true);
    alarmAudio.stop();
    await resolveCountdown('cancelled_safe', false, '');
  };

  const handleEscalateNow = async () => {
    if (submitting) return;
    setSubmitting(true);
    alarmAudio.stop();
    await resolveCountdown('escalate_now', Boolean(distressText), distressText);
  };

  return (
    <div className="fixed inset-0 z-50 bg-red-700 text-white flex flex-col items-center justify-between p-6 text-center">
      <div className="w-full max-w-md flex items-center justify-between text-xs uppercase tracking-wider font-bold bg-red-900/60 px-4 py-2 rounded-full">
        <span className="flex items-center gap-1.5">
          <Volume2 className="w-4 h-4 animate-pulse" /> Audible Alarm Active
        </span>
        <span className="flex items-center gap-1.5">
          <Mic className="w-4 h-4" /> Distress Mic On
        </span>
      </div>

      <div className="my-auto flex flex-col items-center">
        <AlertOctagon className="w-16 h-16 mb-3 animate-bounce" />
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wide">
          {pendingIncident.trigger_type.replace('_', ' ')} Detected
        </h1>
        <p className="text-red-100 text-sm mt-1">
          Peak Impact: <strong>{pendingGForce.toFixed(2)}g</strong> — Escalating to Emergency Services &amp; Contacts
        </p>

        <div className="my-8 w-40 h-40 rounded-full border-8 border-white/80 bg-red-900/50 flex flex-col items-center justify-center shadow-2xl">
          <span className="text-6xl font-black tabular-nums">{secondsLeft}</span>
          <span className="text-xs uppercase tracking-widest text-red-200">seconds</span>
        </div>

        {distressText && (
          <div className="mb-4 bg-amber-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-bold">
            Distress Keyword Heard: &ldquo;{distressText}&rdquo;
          </div>
        )}
      </div>

      <div className="w-full max-w-md space-y-3">
        <button
          onClick={handleCancel}
          disabled={submitting}
          className="w-full py-5 rounded-2xl bg-white text-red-700 font-black text-xl shadow-xl flex items-center justify-center gap-2 active:scale-95 transition"
        >
          <CheckCircle2 className="w-7 h-7" />
          I&apos;M OK / CANCEL SOS
        </button>

        <button
          onClick={handleEscalateNow}
          disabled={submitting}
          className="w-full py-3 rounded-xl bg-red-950/70 hover:bg-red-950 text-white font-bold text-sm border border-white/30"
        >
          Escalate Immediately Now
        </button>
      </div>
    </div>
  );
};
