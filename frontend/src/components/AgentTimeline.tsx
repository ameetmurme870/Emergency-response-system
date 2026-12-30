import React from 'react';
import { Bot, CheckCircle2, Loader2 } from 'lucide-react';
import { AgentStep } from '../types';

export const AgentTimeline: React.FC<{ steps: AgentStep[] }> = ({ steps }) => {
  if (!steps || steps.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
        Waiting for Multi-Agent pipeline execution...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {steps.map((step, idx) => {
        const done = step.status === 'completed';
        return (
          <div
            key={`${step.agent}-${idx}`}
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3"
          >
            <div className="mt-0.5">
              {done ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              ) : (
                <Loader2 className="w-5 h-5 text-red-600 animate-spin" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm flex items-center gap-1">
                  <Bot className="w-4 h-4 text-red-600" />
                  {step.agent}
                </span>
                {step.severity && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-200">
                    {step.severity}
                  </span>
                )}
                {step.provider && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {step.provider}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 break-words">
                {step.detail}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
