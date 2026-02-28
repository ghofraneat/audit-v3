import React from 'react';
import { 
  Zap, 
  Target, 
  Award, 
  Flame, 
  CheckCircle2, 
  Clock, 
  TrendingDown,
  ChevronRight,
  Trophy,
  Star
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

const ringData = [
  { label: 'Actions', value: 85, color: 'text-primary', bg: 'text-primary/10' },
  { label: 'Rapports', value: 64, color: 'text-accent', bg: 'text-accent/10' },
  { label: 'Formations', value: 42, color: 'text-warning', bg: 'text-warning/10' },
];

const activityDays = [
  { day: 1, active: true }, { day: 2, active: true }, { day: 3, active: false },
  { day: 4, active: true }, { day: 5, active: true }, { day: 6, active: false },
  { day: 7, active: false }, { day: 8, active: true }, { day: 9, active: true },
  { day: 10, active: true }, { day: 11, active: true }, { day: 12, active: true },
  { day: 13, active: false }, { day: 14, active: false }, { day: 15, active: true },
];

export const AuditorTracker: React.FC = () => {
  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Mon <span className="text-primary">Tracker</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Suivez votre activité, vos objectifs et gagnez des récompenses.</p>
        </div>
        
        <div className="flex items-center gap-4 px-6 py-3 bg-white dark:bg-dark-surface rounded-2xl border border-slate-200 dark:border-white/5 shadow-sm">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-500 fill-orange-500" />
            <span className="text-lg font-display font-black text-slate-900 dark:text-white">12 Jours</span>
          </div>
          <div className="w-px h-8 bg-slate-100 dark:bg-white/5" />
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-warning fill-warning" />
            <span className="text-lg font-display font-black text-slate-900 dark:text-white">Level 8</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Activity Rings - Inspired by Image 3 */}
        <div className="lg:col-span-1 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-10 shadow-sm flex flex-col items-center justify-center space-y-10">
          <div className="relative w-64 h-64">
            {ringData.map((ring, i) => (
              <svg key={i} className="absolute inset-0 w-full h-full -rotate-90">
                <circle 
                  cx="128" cy="128" r={100 - i * 20} 
                  fill="transparent" stroke="currentColor" strokeWidth="12" 
                  className={cn(ring.bg)} 
                />
                <circle 
                  cx="128" cy="128" r={100 - i * 20} 
                  fill="transparent" stroke="currentColor" strokeWidth="12" 
                  strokeDasharray={2 * Math.PI * (100 - i * 20)} 
                  strokeDashoffset={2 * Math.PI * (100 - i * 20) * (1 - ring.value / 100)} 
                  strokeLinecap="round" 
                  className={cn("transition-all duration-1000", ring.color)} 
                />
              </svg>
            ))}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Zap className="w-8 h-8 text-primary mb-2 fill-primary" />
              <span className="text-3xl font-display font-black text-slate-900 dark:text-white">82%</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Daily Goal</span>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4 w-full">
            {ringData.map((ring, i) => (
              <div key={i} className="text-center space-y-1">
                <div className={cn("text-lg font-display font-black", ring.color)}>{ring.value}%</div>
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{ring.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Actions Tracker */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Actions du jour</h3>
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                6 / 8 complétées
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            
            <div className="space-y-4">
              {[
                { title: 'Valider rapport Audit #047', time: '10:30', category: 'Rapport', status: 'done' },
                { title: 'Entretien avec S. Trabelsi', time: '14:00', category: 'Équipe', status: 'done' },
                { title: 'Revue preuves NC L09', time: '15:45', category: 'Audit', status: 'todo' },
                { title: 'Mise à jour planning Juillet', time: '17:00', category: 'Admin', status: 'todo' },
              ].map((action, i) => (
                <div key={i} className={cn(
                  "p-5 rounded-3xl border transition-all flex items-center justify-between group cursor-pointer",
                  action.status === 'done' ? "bg-slate-50 dark:bg-white/2 border-slate-100 dark:border-white/5 opacity-60" : "bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 hover:border-primary"
                )}>
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                      action.status === 'done' ? "bg-emerald-500 text-white" : "bg-slate-100 dark:bg-white/5 text-slate-400 group-hover:bg-primary group-hover:text-white"
                    )}>
                      {action.status === 'done' ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className={cn("text-sm font-bold", action.status === 'done' ? "line-through text-slate-400" : "text-slate-900 dark:text-white")}>{action.title}</h4>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{action.category} · {action.time}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-all" />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Activity Calendar - Inspired by Image 3 */}
            <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Activité Mensuelle</h3>
              <div className="grid grid-cols-7 gap-2">
                {activityDays.map((day, i) => (
                  <div 
                    key={i} 
                    className={cn(
                      "aspect-square rounded-lg transition-all",
                      day.active ? "bg-primary shadow-lg shadow-primary/20 scale-105" : "bg-slate-100 dark:bg-white/5"
                    )}
                  />
                ))}
              </div>
              <div className="mt-6 flex items-center justify-between">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Score d'activité</div>
                <div className="text-sm font-display font-black text-primary">84%</div>
              </div>
            </div>

            {/* Weight Loss Plan -> NC Reduction */}
            <div className="bg-primary rounded-[40px] p-8 text-white shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
              <div className="relative z-10 space-y-6">
                <div className="flex items-center gap-3">
                  <TrendingDown className="w-5 h-5" />
                  <h3 className="text-sm font-display font-bold uppercase tracking-widest">Plan de Réduction NC</h3>
                </div>
                <div className="flex items-end gap-4">
                  <div className="text-4xl font-display font-black">80</div>
                  <ChevronRight className="w-6 h-6 mb-1 text-white/40" />
                  <div className="text-4xl font-display font-black text-accent">70</div>
                </div>
                <p className="text-xs text-white/70 leading-relaxed">Objectif : Réduire les non-conformités de 10 points d'ici la fin du mois.</p>
                <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                  <div className="h-full bg-accent" style={{ width: '65%' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Gamification Badges */}
      <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Mes Badges</h3>
          <Award className="w-5 h-5 text-accent" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
          {[
            { name: 'Early Bird', icon: <Zap />, color: 'bg-amber-500' },
            { name: 'Precision', icon: <Target />, color: 'bg-primary' },
            { name: 'Team Lead', icon: <Star />, color: 'bg-accent' },
            { name: 'Closer', icon: <CheckCircle2 />, color: 'bg-emerald-500' },
            { name: 'Risk Master', icon: <ShieldCheck />, color: 'bg-rose-500' },
            { name: 'Expert ISO', icon: <Award />, color: 'bg-indigo-500' },
          ].map((badge, i) => (
            <div key={i} className="flex flex-col items-center gap-3 group cursor-pointer">
              <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg transition-all group-hover:scale-110 group-hover:rotate-6", badge.color)}>
                {React.cloneElement(badge.icon as React.ReactElement<any>, { className: 'w-8 h-8' })}
              </div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{badge.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const ShieldCheck = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);
