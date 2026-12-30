import React, { useState } from 'react';
import { Mic, PhoneCall, RotateCcw, Send, Volume2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { isSpeechRecognitionSupported, speakText, startSingleUtteranceSTT } from '../lib/speech';
import { ChatMessage } from '../types';

const QUICK_TOPICS = ['Bleeding', 'Fracture', 'Unconsciousness', 'Burns', 'Choking', 'Chest Pain'];

const WELCOME_MSG: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'I am the SurakshaSathi Crisis Guidance Assistant. Tell me what happened or tap a first-aid topic below.',
};

export const ChatbotPage: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = { id: `${Date.now()}-u`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        reply: string;
        steps: string[];
        disclaimer: string;
        topic: string;
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, session_id: 'web-session' }),
      });
      const botMsg: ChatMessage = {
        id: `${Date.now()}-b`,
        role: 'assistant',
        text: res.reply,
        steps: res.steps,
        disclaimer: res.disclaimer,
        topic: res.topic,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: 'assistant',
          text: 'Network error reaching Crisis AI. Please call 112 immediately for emergencies.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleMic = () => {
    if (!isSpeechRecognitionSupported()) return;
    setListening(true);
    startSingleUtteranceSTT(
      (transcript) => {
        setListening(false);
        sendMessage(transcript);
      },
      () => setListening(false)
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Persistent Disclaimer & Call 112 */}
      <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-rose-900 dark:text-rose-100 flex-1 min-w-[220px]">
          <strong>Medical Disclaimer:</strong> General first-aid guidance only—not a substitute for professional medical care. Always prioritize calling emergency services.
        </p>
        <a
          href="tel:112"
          className="px-4 py-2.5 rounded-xl btn-primary text-xs flex items-center gap-1.5"
        >
          <PhoneCall className="w-4 h-4" /> Call 112 Now
        </a>
      </div>

      {/* Topic Chips + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              onClick={() => sendMessage(`First aid for ${topic}`)}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold glass-card hover:border-rose-500 transition"
            >
              {topic}
            </button>
          ))}
        </div>
        <button
          onClick={() => setMessages([WELCOME_MSG])}
          className="px-3 py-1.5 rounded-full text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Clear
        </button>
      </div>

      {/* Chat Transcript */}
      <div className="glass-card rounded-2xl p-4 h-[420px] overflow-y-auto space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                m.role === 'user'
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100'
              }`}
            >
              {m.text}
              {m.role === 'assistant' && (
                <button
                  onClick={() => speakText(m.text)}
                  className="mt-2 flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Read Aloud
                </button>
              )}
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-slate-400">Preparing safe first-aid steps...</div>}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe emergency (e.g., severe bleeding, burn, choking)..."
          className="flex-1 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        />
        {isSpeechRecognitionSupported() && (
          <button
            type="button"
            onClick={handleMic}
            className={`px-3.5 rounded-xl border ${
              listening
                ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
            }`}
            aria-label="Voice input"
          >
            <Mic className="w-5 h-5" />
          </button>
        )}
        <button className="px-4 py-3 rounded-xl btn-primary text-sm flex items-center gap-1.5">
          <Send className="w-4 h-4" /> Send
        </button>
      </form>
    </div>
  );
};
