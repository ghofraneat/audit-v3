import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  Plus, 
  Download, 
  MoreVertical, 
  Eye, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  MapPin,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

const missions = [
  { id: 'AUD-2025-047', title: 'Audit ISO 9001', entity: 'BBS CMS2', line: 'L01', auditor: 'K. Mansouri', type: 'TECHNIQUE', status: 'Planifié', date: '2025-06-02', score: null },
  { id: 'AUD-2025-042', title: 'Audit Sécurité', entity: 'AVS CMS2', line: 'L09', auditor: 'S. Trabelsi', type: 'INTERNE', status: 'Terminé', date: '2025-05-19', score: 91 },
  { id: 'AUD-2025-049', title: 'Revue Technique', entity: 'BBS CMS2', line: 'L02', auditor: 'R. Ben Ali', type: 'SECURITE', status: 'Alerte', date: '2025-06-10', score: 52 },
  { id: 'AUD-2025-051', title: 'Audit Environnement', entity: 'AVS CMS2', line: 'L07', auditor: 'F. Khelifi', type: 'CERTIF.', status: 'Planifié', date: '2025-06-15', score: null },
  { id: 'AUD-2025-038', title: 'Audit Qualité', entity: 'BBS CMS2', line: 'L01', auditor: 'K. Mansouri', type: 'TECHNIQUE', status: 'Terminé', date: '2025-05-05', score: 84 },
];

export const MissionsModule: React.FC = () => {
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState('');

  const KanbanView = () => {
    const columns = [
      { id: 'scheduled', label: 'Planifié', color: 'bg-warning' },
      { id: 'in_progress', label: 'En cours', color: 'bg-primary' },
      { id: 'review', label: 'À valider', color: 'bg-accent' },
      { id: 'completed', label: 'Clôturé', color: 'bg-emerald-500' },
    ];
    
    // Map existing statuses to column IDs
    const getColumnId = (status: string) => {
      if (status === 'Planifié') return 'scheduled';
      if (status === 'En cours') return 'in_progress';
      if (status === 'Alerte') return 'review';
      if (status === 'Terminé') return 'completed';
      return 'scheduled';
    };

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 min-h-[500px] overflow-x-auto pb-4">
        {columns.map(column => (
          <div key={column.id} className="flex flex-col gap-4 min-w-[280px]">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <div className={cn("w-2 h-2 rounded-full", column.color)} />
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{column.label}</h3>
              </div>
              <span className="text-[10px] font-mono font-bold text-slate-400">
                {missions.filter(m => getColumnId(m.status) === column.id).length}
              </span>
            </div>
            
            <div className="flex-1 bg-slate-50/50 dark:bg-white/2 rounded-[32px] p-4 border border-slate-100 dark:border-white/5 space-y-4">
              {missions
                .filter(m => getColumnId(m.status) === column.id)
                .map(mission => (
                  <motion.div
                    layout
                    key={mission.id}
                    className="bg-white dark:bg-dark-surface p-5 rounded-2xl border border-slate-200 dark:border-white/5 shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <span className={cn(
                        "px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest",
                        mission.type === 'TECHNIQUE' ? "bg-blue-50 text-blue-600" : 
                        mission.type === 'SECURITE' ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"
                      )}>
                        {mission.type}
                      </span>
                    </div>
                    
                    <h4 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-2 group-hover:text-primary transition-all">
                      {mission.title || `Audit ${mission.id}`}
                    </h4>
                    
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 mb-4">
                      <MapPin className="w-3 h-3" />
                      {mission.entity} · {mission.line}
                    </div>
                    
                    <div className="pt-4 border-t border-slate-50 dark:border-white/5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[8px] font-bold text-slate-500">
                          {mission.auditor.charAt(0)}
                        </div>
                        <span className="text-[10px] font-medium text-slate-500">{mission.auditor}</span>
                      </div>
                      <div className="text-[10px] font-bold text-slate-400">
                        {mission.date}
                      </div>
                    </div>
                  </motion.div>
                ))}
              
              <button className="w-full py-3 border-2 border-dashed border-slate-200 dark:border-white/5 rounded-2xl text-[10px] font-bold text-slate-400 hover:border-primary hover:text-primary transition-all flex items-center justify-center gap-2">
                <Plus className="w-3 h-3" />
                Ajouter
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Gestion des <span className="text-primary">Missions</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Planifiez, suivez et analysez vos audits.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/5">
            <button 
              onClick={() => setView('list')}
              className={cn("px-4 py-2 rounded-xl text-xs font-bold transition-all", view === 'list' ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-slate-400 hover:text-slate-600")}
            >
              Liste
            </button>
            <button 
              onClick={() => setView('kanban')}
              className={cn("px-4 py-2 rounded-xl text-xs font-bold transition-all", view === 'kanban' ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-slate-400 hover:text-slate-600")}
            >
              Kanban
            </button>
          </div>
          <button className="px-6 py-3 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Nouvelle Mission
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher par ID, entité ou auditeur..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary transition-all"
            />
          </div>
          <button className="px-6 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-2 hover:bg-slate-50 transition-all">
            <Filter className="w-4 h-4" />
            Filtres Avancés
          </button>
          <button className="px-6 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-2 hover:bg-slate-50 transition-all">
            <Download className="w-4 h-4" />
            Exporter
          </button>
        </div>

        <AnimatePresence mode="wait">
          {view === 'list' ? (
            <motion.div
              key="list"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="overflow-x-auto"
            >
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-50 dark:border-white/5">
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Mission ID</th>
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Entité / Ligne</th>
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Auditeur</th>
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</th>
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date</th>
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Statut</th>
                    <th className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">Score</th>
                    <th className="px-6 py-4" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                  {missions.map((mission) => (
                    <tr key={mission.id} className="hover:bg-slate-50 dark:hover:bg-white/2 transition-all group">
                      <td className="px-6 py-5">
                        <span className="text-xs font-mono font-bold text-slate-400">{mission.id}</span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <MapPin className="w-3 h-3 text-primary" />
                            {mission.entity}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ligne {mission.line}</div>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[10px] font-bold text-slate-500">
                            {mission.auditor.charAt(0)}
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{mission.auditor}</span>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className={cn(
                          "px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border",
                          mission.type === 'TECHNIQUE' ? "bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20" :
                          mission.type === 'SECURITE' ? "bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20" :
                          "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20"
                        )}>
                          {mission.type}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="text-xs font-bold text-slate-500">{mission.date}</div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2">
                          <div className={cn("w-1.5 h-1.5 rounded-full", 
                            mission.status === 'Terminé' ? 'bg-emerald-500' : 
                            mission.status === 'En cours' ? 'bg-primary' : 
                            mission.status === 'Planifié' ? 'bg-warning' : 'bg-danger'
                          )} />
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{mission.status}</span>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        {mission.score ? (
                          <div className={cn("text-sm font-mono font-black", mission.score > 80 ? "text-emerald-500" : "text-danger")}>
                            {mission.score}%
                          </div>
                        ) : (
                          <span className="text-xs text-slate-300">--</span>
                        )}
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                          <button className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl text-slate-400 hover:text-primary transition-all">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl text-slate-400 hover:text-primary transition-all">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button className="p-2 hover:bg-slate-100 dark:hover:bg-white/2 rounded-xl text-slate-400 hover:text-danger transition-all">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          ) : (
            <motion.div
              key="kanban"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <KanbanView />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between mt-8 pt-8 border-t border-slate-50 dark:border-white/5">
          <div className="text-xs text-slate-400">Affichage de 5 missions sur 124</div>
          <div className="flex items-center gap-2">
            <button className="p-2 border border-slate-200 dark:border-white/5 rounded-xl text-slate-400 hover:bg-slate-50 transition-all">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex gap-1">
              <button className="w-8 h-8 bg-primary text-white rounded-lg text-xs font-bold">1</button>
              <button className="w-8 h-8 hover:bg-slate-50 dark:hover:bg-white/5 rounded-lg text-xs font-bold text-slate-400">2</button>
              <button className="w-8 h-8 hover:bg-slate-50 dark:hover:bg-white/5 rounded-lg text-xs font-bold text-slate-400">3</button>
            </div>
            <button className="p-2 border border-slate-200 dark:border-white/5 rounded-xl text-slate-400 hover:bg-slate-50 transition-all">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
