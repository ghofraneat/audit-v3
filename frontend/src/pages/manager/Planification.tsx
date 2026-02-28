import React, { useState } from 'react';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Clock, 
  User, 
  MapPin, 
  AlertCircle,
  MoreHorizontal,
  Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

const auditors = [
  { id: 1, name: 'K. Mansouri', role: 'Senior', color: 'bg-emerald-500' },
  { id: 2, name: 'S. Trabelsi', role: 'Junior', color: 'bg-primary' },
  { id: 3, name: 'R. Ben Ali', role: 'Lead', color: 'bg-accent' },
];

const missions = [
  { id: 1, title: 'Audit ISO 9001', entity: 'BBS CMS2', date: 15, time: '09:00', auditor: 'K. Mansouri', type: 'Certif.', status: 'confirmed' },
  { id: 2, title: 'Audit Sécurité', entity: 'AVS CMS2', date: 18, time: '14:30', auditor: 'S. Trabelsi', type: 'Interne', status: 'pending' },
  { id: 3, title: 'Revue Technique', entity: 'BBS CMS2', date: 22, time: '10:00', auditor: 'R. Ben Ali', type: 'Technique', status: 'confirmed' },
  { id: 4, title: 'Audit Environnement', entity: 'AVS CMS2', date: 25, time: '11:00', auditor: 'K. Mansouri', type: 'Interne', status: 'conflict' },
];

export const Planification: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(25);

  const daysInMonth = 31; // Simplified
  const startDay = 2; // Tuesday

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Planification <span className="text-primary">Missions</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Gérez l'agenda de vos auditeurs et évitez les conflits.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="px-6 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-2 hover:bg-slate-50 transition-all">
            <Filter className="w-4 h-4" />
            Filtres
          </button>
          <button className="px-6 py-3 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Nouvelle Mission
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Calendar Main */}
        <div className="xl:col-span-2 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-4">
              <h2 className="text-2xl font-display font-black text-slate-900 dark:text-white">Juin 2025</h2>
              <div className="flex gap-1">
                <button className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all"><ChevronLeft className="w-5 h-5 text-slate-400" /></button>
                <button className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all"><ChevronRight className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            
            <div className="flex bg-slate-50 dark:bg-white/5 p-1 rounded-2xl border border-slate-100 dark:border-white/5">
              <button className="px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest bg-white dark:bg-dark-surface shadow-sm text-primary">Mois</button>
              <button className="px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest text-slate-400">Semaine</button>
              <button className="px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest text-slate-400">Jour</button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-px bg-slate-100 dark:bg-white/5 rounded-3xl overflow-hidden border border-slate-100 dark:border-white/5">
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => (
              <div key={day} className="bg-slate-50 dark:bg-white/2 py-4 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{day}</span>
              </div>
            ))}
            
            {Array.from({ length: startDay }).map((_, i) => (
              <div key={`empty-${i}`} className="bg-white dark:bg-dark-surface h-32 p-4 opacity-30" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayMissions = missions.filter(m => m.date === day);
              const isSelected = selectedDay === day;
              
              return (
                <div 
                  key={day} 
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "bg-white dark:bg-dark-surface h-32 p-4 border-t border-l border-slate-50 dark:border-white/5 transition-all cursor-pointer group relative",
                    isSelected && "ring-2 ring-inset ring-primary z-10",
                    dayMissions.some(m => m.status === 'conflict') && "bg-rose-50/30 dark:bg-rose-500/5"
                  )}
                >
                  <span className={cn(
                    "text-xs font-bold",
                    isSelected ? "text-primary" : "text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white"
                  )}>
                    {day}
                  </span>
                  
                  <div className="mt-2 space-y-1">
                    {dayMissions.map(mission => (
                      <div 
                        key={mission.id}
                        className={cn(
                          "px-2 py-1 rounded-lg text-[8px] font-bold truncate border",
                          mission.status === 'conflict' ? "bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20" :
                          mission.status === 'pending' ? "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20" :
                          "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                        )}
                      >
                        {mission.title}
                      </div>
                    ))}
                  </div>

                  {dayMissions.some(m => m.status === 'conflict') && (
                    <div className="absolute top-2 right-2">
                      <AlertCircle className="w-3 h-3 text-danger animate-bounce" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar Details */}
        <div className="space-y-8">
          <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Détails du jour</h3>
              <div className="text-xs font-bold text-primary">{selectedDay} Juin 2025</div>
            </div>

            <div className="space-y-6">
              {missions.filter(m => m.date === selectedDay).length > 0 ? (
                missions.filter(m => m.date === selectedDay).map(mission => (
                  <div key={mission.id} className="p-6 bg-slate-50 dark:bg-white/2 rounded-[24px] border border-slate-100 dark:border-white/5 relative group">
                    <button className="absolute top-4 right-4 p-2 text-slate-300 hover:text-slate-600 transition-all">
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-2 h-2 rounded-full", mission.status === 'conflict' ? 'bg-danger' : 'bg-primary')} />
                        <span className="text-sm font-display font-bold text-slate-900 dark:text-white">{mission.title}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-500">{mission.time}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-500">{mission.entity}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-500">{mission.auditor}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-500">{mission.type}</span>
                        </div>
                      </div>

                      {mission.status === 'conflict' && (
                        <div className="p-3 bg-rose-50 dark:bg-rose-500/10 rounded-xl border border-rose-100 dark:border-rose-500/20 flex items-center gap-3">
                          <AlertCircle className="w-4 h-4 text-danger flex-shrink-0" />
                          <p className="text-[9px] font-bold text-danger leading-tight">Conflit détecté : L'auditeur est déjà assigné à une autre mission à cette heure.</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center space-y-4">
                  <div className="w-16 h-16 bg-slate-50 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto text-slate-200">
                    <CalendarIcon className="w-8 h-8" />
                  </div>
                  <p className="text-xs text-slate-400 font-medium">Aucune mission planifiée pour ce jour.</p>
                  <button className="text-xs font-bold text-primary hover:underline">Planifier maintenant</button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-secondary rounded-[32px] p-8 text-white shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -mr-24 -mt-24 blur-3xl" />
            <div className="relative z-10 space-y-6">
              <h4 className="text-sm font-display font-bold uppercase tracking-widest text-white/60">Auditeurs Disponibles</h4>
              <div className="space-y-4">
                {auditors.map(auditor => (
                  <div key={auditor.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-2 h-2 rounded-full", auditor.color)} />
                      <span className="text-xs font-bold">{auditor.name}</span>
                    </div>
                    <span className="text-[10px] font-mono text-white/40">{auditor.role}</span>
                  </div>
                ))}
              </div>
              <button className="w-full py-3 bg-white/10 hover:bg-white/20 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all">
                Gérer les équipes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
