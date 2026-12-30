import React from 'react';

const TEAM_MEMBERS = [
  { name: 'Ameet Kumar', usn: '3GN24CS015' },
  { name: 'Adarsh Gawali', usn: '3GN24CS0006' },
  { name: 'Indra Bai', usn: '3GN24CS044' },
];

export const TeamBanner: React.FC = () => {
  return (
    <section className="glass-card rounded-2xl p-5 sm:p-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* College Branding (Left) */}
        <div className="md:col-span-4 flex items-start gap-4">
          <img
            src="/gndec-logo.png"
            alt="Guru Nanak Dev Engineering College, Bidar"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-contain bg-white p-1.5 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
          />
          <div>
            <h2 className="text-base sm:text-lg font-extrabold leading-snug text-slate-900 dark:text-slate-100">
              Guru Nanak Dev Engineering College, Bidar
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Department of Computer Science and Engineering
            </p>
          </div>
        </div>

        {/* Team List (Center) */}
        <div className="md:col-span-5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1">
            Team
          </div>
          <div className="flex items-center gap-2 text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            G-13
          </div>
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-slate-200/80 dark:border-slate-800">
            {TEAM_MEMBERS.map((member) => (
              <div
                key={member.usn}
                className="py-2 flex items-center justify-between gap-4 text-xs sm:text-sm"
              >
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {member.name}
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {member.usn}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Project Guide (Right) */}
        <div className="md:col-span-3 md:text-left">
          <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1">
            Project Guide
          </div>
          <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
            Prof. Rahul Kulkarni
          </div>
        </div>
      </div>

      {/* Subtle Bottom Strip */}
      <div className="mt-5 pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        <span>SurakshaSathi &mdash; Smart Emergency Response</span>
        <span>Dept. of CSE &bull; 2026</span>
      </div>
    </section>
  );
};
