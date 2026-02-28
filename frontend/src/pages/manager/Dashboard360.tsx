import React from 'react';
import { motion } from 'motion/react';
import { 
  ClipboardList, 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  Users, 
  ArrowUpRight,
  Clock,
  Search,
  ChevronRight
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { cn } from '../../lib/utils';

const progressData = [
  { name: 'Jan', completed: 12, planned: 15 },
  { name: 'Fév', completed: 18, planned: 20 },
  { name: 'Mar', completed: 15, planned: 18 },
  { name: 'Avr', completed: 22, planned: 25 },
  { name: 'Mai', completed: 28, planned: 30 },
  { name: 'Juin', completed: 25, planned: 28 },
];

const KpiCard = ({ label, value, trend, icon: Icon, color }: any) => (
  <motion.div 
    whileHover={{ y: -5 }}
    className="bg-white dark:bg-dark-surface p-6 rounded-[32px] border border-slate-100 dark:border-white/5 shadow-sm relative overflow-hidden group"
  >
    <div className={cn("absolute top-0 right-0 w-32 h-32 rounded-full -mr-16 -mt-16 blur-3xl opacity-10 transition-all group-hover:opacity-20", color)} />
    <div className="flex items-start justify-between relative z-10">
      <div className="space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-white/5 flex items-center justify-center text-slate-400 dark:text-slate-500 group-hover:scale-110 transition-transform">
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</div>
          <div className="text-3xl font-display font-black text-slate-900 dark:text-white">{value}</div>
        </div>
      </div>
      {trend && (
        <div className={cn("flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold", trend > 0 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400")}>
          {trend > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingUp className="w-3 h-3 rotate-180" />}
          {Math.abs(trend)}%
        </div>
      )}
    </div>
  </motion.div>
);

export const Dashboard360: React.FC = () => {
  return (
    <div className="space-y-8 pb-12">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Dashboard <span className="text-primary">Global</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Bienvenue sur AuditPro360. Voici l'état de vos missions.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher une mission..." 
              className="pl-11 pr-4 py-3 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none w-64 focus:ring-4 focus:ring-primary/5 transition-all"
            />
          </div>
          <button className="p-3 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">
            <ArrowUpRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="Audits en cours" value="12" trend={12} icon={Clock} color="bg-primary" />
        <KpiCard label="Audits planifiés" value="24" trend={-5} icon={CalendarIcon} color="bg-accent" />
        <KpiCard label="Audits clôturés" value="156" trend={8} icon={CheckCircle2} color="bg-emerald-500" />
        <KpiCard label="Non-conformités" value="34" trend={-15} icon={AlertTriangle} color="bg-danger" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-dark-surface rounded-[32px] border border-slate-100 dark:border-white/5 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Avancement des audits</h3>
              <p className="text-xs text-slate-400">Comparaison mensuelle : Planifié vs Réalisé</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-primary" />
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Réalisé</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-warning" />
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Planifié</span>
              </div>
            </div>
          </div>
          
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={progressData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip 
                  cursor={{ fill: 'rgba(0,200,83,0.05)' }}
                  contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="completed" fill="#00C853" radius={[6, 6, 0, 0]} barSize={20} />
                <Bar dataKey="planned" fill="#FFB300" radius={[6, 6, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Auditor of the Day */}
        <div className="space-y-8">
          <div className="bg-primary rounded-[32px] p-8 text-white shadow-2xl shadow-primary/20 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl group-hover:scale-110 transition-transform" />
            <div className="relative z-10 space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white overflow-hidden border border-white/20">
                  <img src="https://picsum.photos/seed/auditor/200/200" alt="Auditor" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h4 className="text-xl font-display font-black">Dr. Daisy</h4>
                  <p className="text-xs text-white/70">Auditeur Senior / Lead ISO</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/60">Mission Prioritaire</div>
                <div className="p-4 bg-white/10 rounded-2xl border border-white/10">
                  <div className="text-sm font-bold mb-1">Audit Sécurité L02 BBS</div>
                  <div className="text-[10px] font-mono opacity-80">Aujourd'hui · 14:30 - 17:00</div>
                </div>
                <button className="w-full py-3 bg-white text-primary rounded-xl font-bold text-xs hover:bg-accent hover:text-secondary transition-all">
                  Voir le planning
                </button>
              </div>
            </div>
          </div>

          {/* Mini Calendar Placeholder */}
          <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-100 dark:border-white/5 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-display font-bold text-slate-900 dark:text-white">Calendrier</h4>
              <button className="text-[10px] font-bold text-primary uppercase tracking-widest">Voir tout</button>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 31 }).map((_, i) => (
                <div 
                  key={i} 
                  className={cn(
                    "aspect-square rounded-lg flex items-center justify-center text-[10px] font-bold transition-all cursor-pointer",
                    i + 1 === 25 ? "bg-primary text-white shadow-lg shadow-primary/20" : 
                    [5, 12, 18].includes(i + 1) ? "bg-warning/10 text-warning" :
                    "text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5"
                  )}
                >
                  {i + 1}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Missions Table */}
      <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-100 dark:border-white/5 overflow-hidden shadow-sm">
        <div className="p-8 border-b border-slate-50 dark:border-white/5 flex items-center justify-between">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Missions Récentes</h3>
          <button className="flex items-center gap-2 text-xs font-bold text-primary hover:underline">
            Toutes les missions <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 dark:bg-white/2">
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Entité</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Auditeur</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Statut</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-white/5">
              {[
                { entity: 'BBS CMS2', auditor: 'K. Mansouri', type: 'Technique', status: 'Terminé', score: 84, color: 'text-emerald-500' },
                { entity: 'AVS CMS2', auditor: 'S. Trabelsi', type: 'Interne', status: 'En cours', score: 91, color: 'text-primary' },
                { entity: 'AVS CMS2', auditor: 'F. Khelifi', type: 'Certif.', status: 'Planifié', score: 79, color: 'text-warning' },
                { entity: 'AVS CMS2', auditor: 'R. Ben Ali', type: 'Sécurité', status: 'Alerte', score: 52, color: 'text-danger' },
              ].map((mission, i) => (
                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-white/2 transition-all group">
                  <td className="px-8 py-5">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{mission.entity}</div>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[10px] font-bold text-slate-500">
                        {mission.auditor.charAt(0)}
                      </div>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{mission.auditor}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-xs font-bold text-slate-500">{mission.type}</span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2">
                      <div className={cn("w-1.5 h-1.5 rounded-full", 
                        mission.status === 'Terminé' ? 'bg-emerald-500' : 
                        mission.status === 'En cours' ? 'bg-primary' : 
                        mission.status === 'Planifié' ? 'bg-warning' : 'bg-danger'
                      )} />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{mission.status}</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <div className={cn("text-sm font-mono font-black", mission.color)}>{mission.score}%</div>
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
