// src/pages/manager/ManagerActionsTracker.tsx
// Tableau de suivi des actions envoyées par les auditeurs — temps réel
import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2, Clock, AlertTriangle, Send, X, Loader2,
  User, Calendar, ChevronDown, Filter, RefreshCw, Bell,
  ClipboardList, TrendingUp, Eye,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { useSocket } from '../../hooks/useSocket';

// ── Types ─────────────────────────────────────────────────────
interface Action {
  id: number;
  description: string;
  type: string;
  statut: string;
  date_limite: string | null;
  responsable: string | null;
  responsable_id: number | null;
  zone: string;
  critere_ref: string | null;
  // infos audit parent
  audit_id: number;
  auditeur: string;
  checklist_name: string;
  type_audit: string;
  created_at: string;
}

const STATUT_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  OUVERTE:    { label: 'Ouverte',    color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-500/20' },
  EN_COURS:   { label: 'En cours',   color: 'text-amber-500',   bg: 'bg-amber-500/10',   border: 'border-amber-500/20' },
  RESOLUE:    { label: 'Résolue',    color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  REJETEE:    { label: 'Rejetée',    color: 'text-rose-400',    bg: 'bg-rose-500/10',    border: 'border-rose-500/20' },
};

const TYPE_CONFIG: Record<string, string> = {
  CORRECTIVE:   'bg-rose-500/10 text-rose-400 border-rose-500/20',
  PREVENTIVE:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
  AMELIORATION: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
};

// ── Modal Détail Action ───────────────────────────────────────
const ModalAction: React.FC<{
  action: Action;
  onClose: () => void;
  onUpdate: (id: number, statut: string, commentaire: string) => void;
}> = ({ action, onClose, onUpdate }) => {
  const [statut,      setStatut]      = useState(action.statut);
  const [commentaire, setCommentaire] = useState('');
  const [saving,      setSaving]      = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdate(action.id, statut, commentaire);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const cfg = STATUT_CONFIG[statut] || STATUT_CONFIG['OUVERTE'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/5 flex items-start justify-between bg-gradient-to-r from-primary/5 to-transparent">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">Traiter l'action</h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Envoyée par {action.auditeur}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Description */}
          <div className="p-4 bg-slate-50 dark:bg-white/3 rounded-2xl border border-slate-100 dark:border-white/5">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Description</p>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{action.description}</p>
            <div className="flex items-center gap-3 mt-3 text-[10px] text-slate-400">
              <span className={cn('px-2 py-0.5 rounded border text-[8px] font-black', TYPE_CONFIG[action.type] || '')}>
                {action.type}
              </span>
              {action.date_limite && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Limite : {new Date(action.date_limite).toLocaleDateString('fr-FR')}
                </span>
              )}
              {action.critere_ref && (
                <span className="flex items-center gap-1">
                  <ClipboardList className="w-3 h-3" />
                  Critère : {action.critere_ref}
                </span>
              )}
            </div>
          </div>

          {/* Changer statut */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Nouveau statut</label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(STATUT_CONFIG).map(([key, config]) => (
                <button key={key} onClick={() => setStatut(key)}
                  className={cn('py-2.5 px-4 rounded-xl border text-xs font-bold transition-all',
                    statut === key
                      ? `${config.bg} ${config.color} ${config.border}`
                      : 'bg-slate-50 dark:bg-white/3 border-slate-200 dark:border-white/10 text-slate-400 hover:border-primary/30')}>
                  {config.label}
                </button>
              ))}
            </div>
          </div>

          {/* Commentaire manager */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">
              Commentaire (optionnel)
            </label>
            <textarea value={commentaire} onChange={e => setCommentaire(e.target.value)}
              placeholder="Votre retour à l'auditeur..."
              rows={3}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary dark:text-slate-200 resize-none" />
          </div>

          <button onClick={handleSave} disabled={saving}
            className="w-full py-3 bg-primary text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-60 shadow-lg shadow-primary/20">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Enregistrer la décision
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE PRINCIPALE — Suivi Actions Manager
// ══════════════════════════════════════════════════════════════
export const ManagerActionsTracker: React.FC<{ user: { id: number; name: string; role: string } }> = ({ user }) => {
  const [actions,         setActions]         = useState<Action[]>([]);
  const [loading,         setLoading]         = useState(true);
  const [filterStatut,    setFilterStatut]    = useState<string>('all');
  const [filterType,      setFilterType]      = useState<string>('all');
  const [selectedAction,  setSelectedAction]  = useState<Action | null>(null);
  const [newActionCount,  setNewActionCount]  = useState(0);
  const [toastMsg,        setToastMsg]        = useState<string | null>(null);

  // Socket.io
  const { on, off } = useSocket(user.id);

  const fetchActions = useCallback(async () => {
    try {
      const { data } = await api.get('/actions?role=manager');
      setActions(data.actions || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchActions(); }, [fetchActions]);

  // Écouter nouvelles actions en temps réel
  useEffect(() => {
    const handleNewAction = (data: any) => {
      console.log('📬 Nouvelle action reçue:', data);
      setNewActionCount(c => c + 1);
      setToastMsg(`Nouvelle action de ${data.auditeur || 'un auditeur'} : "${data.description?.slice(0, 60)}..."`);
      fetchActions();
      setTimeout(() => setToastMsg(null), 6000);
    };

    on('nouvelle_action', handleNewAction);
    return () => off('nouvelle_action', handleNewAction);
  }, [on, off, fetchActions]);

  const updateAction = async (id: number, statut: string, commentaire: string) => {
    await api.patch(`/actions/${id}`, { statut, commentaire });
    await fetchActions();
    setNewActionCount(c => Math.max(0, c - 1));
  };

  // Filtrer
  const filtered = actions.filter(a => {
    const matchStatut = filterStatut === 'all' || a.statut === filterStatut;
    const matchType   = filterType   === 'all' || a.type   === filterType;
    return matchStatut && matchType;
  });

  // Stats
  const stats = {
    total:    actions.length,
    ouvertes: actions.filter(a => a.statut === 'OUVERTE').length,
    enCours:  actions.filter(a => a.statut === 'EN_COURS').length,
    resolues: actions.filter(a => a.statut === 'RESOLUE').length,
    enRetard: actions.filter(a => a.date_limite && new Date(a.date_limite) < new Date() && a.statut !== 'RESOLUE').length,
  };

  return (
    <div className="space-y-8">
      {/* Toast nouvelle action */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ x: 400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 400, opacity: 0 }}
            className="fixed top-6 right-6 z-50 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-primary/30 shadow-2xl p-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                <Send className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">Action reçue d'un auditeur</p>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">{toastMsg}</p>
              </div>
              <button onClick={() => setToastMsg(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
                <X className="w-3 h-3" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Suivi des <span className="text-primary">Actions</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            Actions correctives envoyées par vos auditeurs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {newActionCount > 0 && (
            <span className="px-3 py-1.5 bg-primary/10 text-primary border border-primary/20 rounded-xl text-xs font-bold animate-pulse">
              {newActionCount} nouvelle(s) action(s)
            </span>
          )}
          <button onClick={fetchActions}
            className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl hover:border-primary/30 transition-all shadow-sm">
            <RefreshCw className={cn('w-5 h-5 text-slate-500', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total',    value: stats.total,    color: 'text-slate-600 dark:text-slate-300', bg: 'bg-slate-100 dark:bg-white/5' },
          { label: 'Ouvertes', value: stats.ouvertes, color: 'text-blue-400',    bg: 'bg-blue-500/10' },
          { label: 'En cours', value: stats.enCours,  color: 'text-amber-500',   bg: 'bg-amber-500/10' },
          { label: 'Résolues', value: stats.resolues, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'En retard',value: stats.enRetard, color: 'text-rose-400',    bg: 'bg-rose-500/10' },
        ].map(s => (
          <div key={s.label} className={cn('rounded-2xl border border-slate-200 dark:border-white/10 p-4 flex items-center gap-3', s.bg)}>
            <p className={cn('text-2xl font-black', s.color)}>{s.value}</p>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-tight">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm gap-0.5">
          {['all', 'OUVERTE', 'EN_COURS', 'RESOLUE', 'REJETEE'].map(s => {
            const cfg = s === 'all' ? null : STATUT_CONFIG[s];
            return (
              <button key={s} onClick={() => setFilterStatut(s)}
                className={cn('px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all',
                  filterStatut === s
                    ? cfg ? `${cfg.bg} ${cfg.color}` : 'bg-primary/10 text-primary'
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
                {s === 'all' ? 'Toutes' : STATUT_CONFIG[s]?.label}
              </button>
            );
          })}
        </div>
        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm gap-0.5">
          {['all', 'CORRECTIVE', 'PREVENTIVE', 'AMELIORATION'].map(t => (
            <button key={t} onClick={() => setFilterType(t)}
              className={cn('px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all',
                filterType === t ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
              {t === 'all' ? 'Tous types' : t.charAt(0) + t.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Tableau actions */}
      <div className="bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <ClipboardList className="w-12 h-12 text-slate-200 dark:text-slate-700 mx-auto" />
            <p className="text-slate-400 font-medium">Aucune action pour ces filtres.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-white/5">
            {/* En-tête */}
            <div className="px-6 py-3 bg-slate-50 dark:bg-white/2 grid grid-cols-12 gap-4 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
              <span className="col-span-4">Description</span>
              <span className="col-span-2">Auditeur</span>
              <span className="col-span-2">Type / Checklist</span>
              <span className="col-span-2">Statut</span>
              <span className="col-span-1">Délai</span>
              <span className="col-span-1">Action</span>
            </div>

            {filtered.map(action => {
              const cfg        = STATUT_CONFIG[action.statut] || STATUT_CONFIG['OUVERTE'];
              const isEnRetard = action.date_limite && new Date(action.date_limite) < new Date() && action.statut !== 'RESOLUE';

              return (
                <motion.div
                  key={action.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={cn('px-6 py-4 grid grid-cols-12 gap-4 items-center hover:bg-slate-50 dark:hover:bg-white/2 transition-all',
                    isEnRetard && 'bg-rose-50/30 dark:bg-rose-500/3')}
                >
                  {/* Description */}
                  <div className="col-span-4">
                    <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">{action.description}</p>
                    {action.critere_ref && (
                      <p className="text-[9px] text-slate-400 mt-0.5">Critère : {action.critere_ref}</p>
                    )}
                  </div>

                  {/* Auditeur */}
                  <div className="col-span-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                        <User className="w-3 h-3 text-primary" />
                      </div>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{action.auditeur}</span>
                    </div>
                    <p className="text-[9px] text-slate-400 mt-0.5 ml-8">{action.zone}</p>
                  </div>

                  {/* Type */}
                  <div className="col-span-2">
                    <span className={cn('px-2 py-0.5 rounded border text-[8px] font-black', TYPE_CONFIG[action.type] || '')}>
                      {action.type}
                    </span>
                    <p className="text-[9px] text-slate-400 mt-1 truncate">{action.checklist_name}</p>
                  </div>

                  {/* Statut */}
                  <div className="col-span-2">
                    <span className={cn('px-2.5 py-1 rounded-xl border text-[9px] font-black', cfg.bg, cfg.color, cfg.border)}>
                      {cfg.label}
                    </span>
                  </div>

                  {/* Délai */}
                  <div className="col-span-1">
                    {action.date_limite ? (
                      <span className={cn('text-[9px] font-bold', isEnRetard ? 'text-rose-400' : 'text-slate-400')}>
                        {isEnRetard && <AlertTriangle className="w-2.5 h-2.5 inline mr-0.5" />}
                        {new Date(action.date_limite).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-300">—</span>
                    )}
                  </div>

                  {/* Bouton traiter */}
                  <div className="col-span-1">
                    {action.statut !== 'RESOLUE' && action.statut !== 'REJETEE' && (
                      <button
                        onClick={() => setSelectedAction(action)}
                        className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary hover:text-white transition-all"
                        title="Traiter cette action"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(action.statut === 'RESOLUE' || action.statut === 'REJETEE') && (
                      <CheckCircle2 className={cn('w-4 h-4', action.statut === 'RESOLUE' ? 'text-emerald-400' : 'text-rose-400')} />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal traiter action */}
      <AnimatePresence>
        {selectedAction && (
          <ModalAction
            action={selectedAction}
            onClose={() => setSelectedAction(null)}
            onUpdate={updateAction}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default ManagerActionsTracker;