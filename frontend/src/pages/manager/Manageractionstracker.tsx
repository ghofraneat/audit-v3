// src/pages/manager/ManagerActionsTracker.tsx
// Tableau de suivi des actions — redesign propre et structuré
import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2, Clock, AlertTriangle, Send, X, Loader2,
  User, Calendar, ClipboardList, RefreshCw, Eye,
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
  audit_id: number;
  auditeur: string;
  checklist_name: string;
  type_audit: string;
  created_at: string;
}

// ── Config statuts ─────────────────────────────────────────────
const STATUT_CONFIG: Record<string, {
  label: string;
  dot: string;
  badge: string;
  filterActive: string;
}> = {
  OUVERTE:  { label: 'Ouverte',   dot: 'bg-blue-400',    badge: 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20',    filterActive: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400' },
  EN_COURS: { label: 'En cours',  dot: 'bg-amber-400',   badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',  filterActive: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400' },
  RESOLUE:  { label: 'Résolue',   dot: 'bg-emerald-400', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20', filterActive: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400' },
  REJETEE:  { label: 'Rejetée',   dot: 'bg-rose-400',    badge: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',    filterActive: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400' },
};

// ── Config types ───────────────────────────────────────────────
const TYPE_CONFIG: Record<string, { label: string; cls: string }> = {
  CORRECTIVE:   { label: 'Corrective',   cls: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400' },
  PREVENTIVE:   { label: 'Préventive',   cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400' },
  AMELIORATION: { label: 'Amélioration', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400' },
};

// ── Helpers ────────────────────────────────────────────────────
function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function isOverdue(action: Action) {
  return action.date_limite &&
    new Date(action.date_limite) < new Date() &&
    action.statut !== 'RESOLUE';
}

function fmtDate(d: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

// ══════════════════════════════════════════════════════════════
//  KPI Card
// ══════════════════════════════════════════════════════════════
const KpiCard: React.FC<{ label: string; value: number; valueClass?: string }> = ({ label, value, valueClass }) => (
  <div className="bg-slate-50 dark:bg-white/5 rounded-2xl p-4 flex flex-col gap-1.5">
    <span className={cn('text-2xl font-semibold', valueClass ?? 'text-slate-800 dark:text-white')}>{value}</span>
    <span className="text-[11px] text-slate-400 uppercase tracking-widest font-medium">{label}</span>
  </div>
);

// ══════════════════════════════════════════════════════════════
//  Statut Badge
// ══════════════════════════════════════════════════════════════
const StatutBadge: React.FC<{ statut: string }> = ({ statut }) => {
  const cfg = STATUT_CONFIG[statut] ?? STATUT_CONFIG['OUVERTE'];
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border',
      cfg.badge
    )}>
      <span className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  );
};

// ══════════════════════════════════════════════════════════════
//  Type Pill
// ══════════════════════════════════════════════════════════════
const TypePill: React.FC<{ type: string }> = ({ type }) => {
  const cfg = TYPE_CONFIG[type];
  if (!cfg) return null;
  return (
    <span className={cn('inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium', cfg.cls)}>
      {cfg.label}
    </span>
  );
};

// ══════════════════════════════════════════════════════════════
//  Modal traiter action
// ══════════════════════════════════════════════════════════════
const ModalAction: React.FC<{
  action: Action;
  onClose: () => void;
  onUpdate: (id: number, statut: string, commentaire: string) => Promise<void>;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-start justify-between">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Traiter l'action</h3>
            <p className="text-[12px] text-slate-400 mt-0.5">Envoyée par {action.auditeur} · {action.zone}</p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-white/5 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Description */}
          <div className="bg-slate-50 dark:bg-white/3 rounded-xl p-3.5">
            <p className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">{action.description}</p>
            <div className="flex items-center gap-2.5 mt-3 flex-wrap">
              <TypePill type={action.type} />
              {action.critere_ref && (
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <ClipboardList className="w-3 h-3" />
                  {action.critere_ref}
                </span>
              )}
              {action.date_limite && (
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Calendar className="w-3 h-3" />
                  Limite : {fmtDate(action.date_limite)}
                </span>
              )}
            </div>
          </div>

          {/* Choix statut */}
          <div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mb-2.5">Nouveau statut</p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(STATUT_CONFIG).map(([key, cfg]) => (
                <button
                  key={key}
                  onClick={() => setStatut(key)}
                  className={cn(
                    'py-2.5 px-4 rounded-xl text-[12px] font-medium transition-all border',
                    statut === key
                      ? cfg.badge
                      : 'border-slate-200 dark:border-white/10 text-slate-400 hover:border-slate-300 dark:hover:border-white/20 bg-transparent'
                  )}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Commentaire */}
          <div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mb-2.5">Commentaire (optionnel)</p>
            <textarea
              value={commentaire}
              onChange={e => setCommentaire(e.target.value)}
              placeholder="Votre retour à l'auditeur..."
              rows={3}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[13px] outline-none focus:border-primary dark:text-slate-200 resize-none transition-colors"
            />
          </div>

          {/* Save */}
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 bg-primary text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-60"
          >
            {saving
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <CheckCircle2 className="w-4 h-4" />}
            Enregistrer la décision
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  Toast
// ══════════════════════════════════════════════════════════════
const Toast: React.FC<{ msg: string; onClose: () => void }> = ({ msg, onClose }) => (
  <motion.div
    initial={{ x: 360, opacity: 0 }}
    animate={{ x: 0, opacity: 1 }}
    exit={{ x: 360, opacity: 0 }}
    transition={{ duration: 0.22 }}
    className="fixed top-5 right-5 z-50 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xl p-4"
  >
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
        <Send className="w-4 h-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-semibold text-slate-900 dark:text-white">Nouvelle action reçue</p>
        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed truncate">{msg}</p>
      </div>
      <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg shrink-0">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  </motion.div>
);

// ══════════════════════════════════════════════════════════════
//  PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const ManagerActionsTracker: React.FC<{
  user: { id: number; name: string; role: string };
}> = ({ user }) => {
  const [actions,        setActions]        = useState<Action[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [filterStatut,   setFilterStatut]   = useState('all');
  const [filterType,     setFilterType]     = useState('all');
  const [selectedAction, setSelectedAction] = useState<Action | null>(null);
  const [newCount,       setNewCount]       = useState(0);
  const [toastMsg,       setToastMsg]       = useState<string | null>(null);

  const { on, off } = useSocket(user.id);

  const fetchActions = useCallback(async () => {
    try {
      const { data } = await api.get('/actions?role=manager');
      setActions(data.actions ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchActions(); }, [fetchActions]);

  useEffect(() => {
    const handle = (data: any) => {
      setNewCount(c => c + 1);
      setToastMsg(`${data.auditeur ?? 'Un auditeur'} : "${String(data.description ?? '').slice(0, 60)}…"`);
      fetchActions();
      setTimeout(() => setToastMsg(null), 6000);
    };
    on('nouvelle_action', handle);
    return () => off('nouvelle_action', handle);
  }, [on, off, fetchActions]);

  const updateAction = async (id: number, statut: string, commentaire: string) => {
    await api.patch(`/actions/${id}`, { statut, commentaire });
    await fetchActions();
    setNewCount(c => Math.max(0, c - 1));
  };

  // Filtres
  const filtered = actions.filter(a =>
    (filterStatut === 'all' || a.statut === filterStatut) &&
    (filterType   === 'all' || a.type   === filterType)
  );

  // KPIs
  const stats = {
    total:    actions.length,
    ouvertes: actions.filter(a => a.statut === 'OUVERTE').length,
    enCours:  actions.filter(a => a.statut === 'EN_COURS').length,
    resolues: actions.filter(a => a.statut === 'RESOLUE').length,
    enRetard: actions.filter(isOverdue).length,
  };

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="space-y-7">

      {/* Toast */}
      <AnimatePresence>
        {toastMsg && <Toast msg={toastMsg} onClose={() => setToastMsg(null)} />}
      </AnimatePresence>

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Suivi des <span className="text-primary">actions</span>
          </h1>
          <p className="text-[14px] text-slate-400 mt-1">
            Actions correctives envoyées par vos auditeurs
          </p>
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          {newCount > 0 && (
            <span className="px-3 py-1.5 bg-primary/10 text-primary rounded-xl text-[11px] font-medium animate-pulse">
              {newCount} nouvelle{newCount > 1 ? 's' : ''}
            </span>
          )}
          <button
            onClick={fetchActions}
            className="w-9 h-9 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl hover:border-primary/30 transition-all shadow-sm"
          >
            <RefreshCw className={cn('w-4 h-4 text-slate-400', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard label="Total"     value={stats.total} />
        <KpiCard label="Ouvertes"  value={stats.ouvertes} valueClass="text-blue-500 dark:text-blue-400" />
        <KpiCard label="En cours"  value={stats.enCours}  valueClass="text-amber-500 dark:text-amber-400" />
        <KpiCard label="Résolues"  value={stats.resolues} valueClass="text-emerald-500 dark:text-emerald-400" />
        <KpiCard label="En retard" value={stats.enRetard} valueClass="text-rose-500 dark:text-rose-400" />
      </div>

      {/* ── Filtres ── */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {/* Filtre statut */}
        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-white/10 gap-0.5 shadow-sm">
          <button
            onClick={() => setFilterStatut('all')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
              filterStatut === 'all'
                ? 'bg-primary/10 text-primary'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            )}
          >
            Toutes
          </button>
          {Object.entries(STATUT_CONFIG).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => setFilterStatut(key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
                filterStatut === key ? cfg.filterActive : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
              )}
            >
              {cfg.label}
            </button>
          ))}
        </div>

        {/* Filtre type */}
        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-white/10 gap-0.5 shadow-sm">
          <button
            onClick={() => setFilterType('all')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
              filterType === 'all' ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            )}
          >
            Tous types
          </button>
          {Object.entries(TYPE_CONFIG).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => setFilterType(key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
                filterType === key ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
              )}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Table ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">

        {/* Header row */}
        <div className="grid grid-cols-12 gap-4 px-5 py-3 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/5">
          {['Description', 'Auditeur', 'Type / Checklist', 'Statut', 'Délai', ''].map((h, i) => (
            <span
              key={i}
              className={cn(
                'text-[10px] font-semibold text-slate-400 uppercase tracking-widest',
                i === 0 ? 'col-span-4' :
                i === 1 ? 'col-span-2' :
                i === 2 ? 'col-span-2' :
                i === 3 ? 'col-span-2' :
                i === 4 ? 'col-span-1' : 'col-span-1'
              )}
            >
              {h}
            </span>
          ))}
        </div>

        {/* Body */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <ClipboardList className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto" />
            <p className="text-[13px] text-slate-400">Aucune action pour ces filtres.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-white/5">
            {filtered.map(action => {
              const overdue = isOverdue(action);
              const canTreat = action.statut !== 'RESOLUE' && action.statut !== 'REJETEE';

              return (
                <motion.div
                  key={action.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={cn(
                    'grid grid-cols-12 gap-4 px-5 py-4 items-center transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.02]',
                    overdue && 'bg-rose-50/40 dark:bg-rose-500/[0.03]'
                  )}
                >
                  {/* Description */}
                  <div className="col-span-4">
                    <p className="text-[13px] font-medium text-slate-900 dark:text-white line-clamp-2 leading-snug">
                      {action.description}
                    </p>
                    {action.critere_ref && (
                      <p className="text-[11px] text-slate-400 mt-1">Critère : {action.critere_ref}</p>
                    )}
                  </div>

                  {/* Auditeur */}
                  <div className="col-span-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-[10px] font-semibold text-primary shrink-0">
                        {initials(action.auditeur)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-slate-700 dark:text-slate-300 truncate">{action.auditeur}</p>
                        <p className="text-[11px] text-slate-400">{action.zone}</p>
                      </div>
                    </div>
                  </div>

                  {/* Type / Checklist */}
                  <div className="col-span-2">
                    <TypePill type={action.type} />
                    <p className="text-[11px] text-slate-400 mt-1.5 truncate">{action.checklist_name}</p>
                  </div>

                  {/* Statut */}
                  <div className="col-span-2">
                    <StatutBadge statut={action.statut} />
                  </div>

                  {/* Délai */}
                  <div className="col-span-1">
                    {action.date_limite ? (
                      <span className={cn(
                        'flex items-center gap-1 text-[11px] font-medium',
                        overdue ? 'text-rose-500' : 'text-slate-400'
                      )}>
                        {overdue && <AlertTriangle className="w-3 h-3" />}
                        {fmtDate(action.date_limite)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-300">—</span>
                    )}
                  </div>

                  {/* Action */}
                  <div className="col-span-1 flex items-center justify-end">
                    {canTreat ? (
                      <button
                        onClick={() => setSelectedAction(action)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-transparent text-slate-400 hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all"
                        title="Traiter"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <CheckCircle2 className={cn(
                        'w-4 h-4',
                        action.statut === 'RESOLUE' ? 'text-emerald-400' : 'text-rose-400'
                      )} />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal */}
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

