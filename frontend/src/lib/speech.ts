/**
 * Browser Web Speech API helpers for Crisis Chatbot voice I/O and Distress Keyword Listening.
 */

import { getApiBase } from './api';

type SpeechRecCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognitionCtor(): SpeechRecCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function startSingleUtteranceSTT(
  onTranscript: (text: string) => void,
  onEnd?: () => void
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onEnd?.();
    return () => {};
  }
  const rec = new Ctor();
  rec.continuous = false;
  rec.interimResults = false;
  rec.lang = 'en-IN';
  rec.onresult = (ev) => {
    const transcript = ev.results?.[0]?.[0]?.transcript || '';
    if (transcript) onTranscript(transcript);
  };
  rec.onerror = () => onEnd?.();
  rec.onend = () => onEnd?.();
  try {
    rec.start();
  } catch {
    onEnd?.();
  }
  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}

export function startDistressKeywordListener(
  onDistressDetected: (transcript: string) => void
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return () => {};
  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = 'en-IN';
  const keywords = ['help', 'emergency', 'accident', 'bachao', 'save me', 'ambulance', 'hurt'];

  rec.onresult = (ev) => {
    const idx = ev.results.length - 1;
    const text = (ev.results[idx]?.[0]?.transcript || '').toLowerCase();
    if (keywords.some((k) => text.includes(k))) {
      onDistressDetected(text);
    }
  };
  try {
    rec.start();
  } catch {
    // ignore mic permission errors
  }
  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}

export async function speakText(text: string): Promise<void> {
  const clean = text.replace(/\*\*/g, '');
  // Try browser Web Speech API first for zero-latency demo
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'en-IN';
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
    return;
  }

  // Fallback to backend Edge-TTS if Web Speech synthesis unavailable
  try {
    const res = await fetch(`${getApiBase()}/api/voice/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean }),
    });
    if (res.ok && res.status === 200) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      await audio.play();
    }
  } catch {
    // ignore
  }
}
