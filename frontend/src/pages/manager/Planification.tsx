// src/pages/Planification.tsx — v5 avec gestion audits en retard
import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, Clock, User, MapPin,
  AlertCircle, Upload, X, Loader2, FileSpreadsheet, CheckCircle2,
  Calendar, Terminal, ChevronDown, ChevronUp, Search, Zap,
  RefreshCw, UserCheck, Trash2, CalendarClock, TriangleAlert,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Interfaces ────────────────────────────────────────────────────────────────
interface Planif {
  id: number; date: number; dateStr: string;
  typeAudit: string; statut: string; checklistName: string;
  zone: string; equipement: string; auditeur: string;
  auditeurId: number; auditId: number | null;
  auditStatut: string | null; score: number | null; hasConflict: boolean;
}
interface OverdueAudit {
  id: number; dateStr: string; typeAudit: string; statut: string;
  checklistName: string; checklistId: number;
  zone: string; equipement: string;
  auditeur: string; auditeurId: number; manager: string;
  auditId: number | null; auditStatut: string | null;
  joursRetard: number;
}
interface ActionPlanif {
  id: number; description: string; type: string; statut: string;
  responsable: string; zone: string; dateLimite: string; overdue: boolean;
}
interface Auditeur { id: number; name: string; role: string; }
interface Zone { id: number; name: string; code: string; equipements: { id: number; name: string; identifier: string }[] }
interface Checklist { id: number; name: string; type_audit: string; version: number; }
interface CalData { planifications: Planif[]; auditeurs: Auditeur[]; assignables: Auditeur[]; zones: Zone[]; checklists: Checklist[]; year: number; month: number; }
interface CritereImport { ordre: number; libelle: string; categorie: string; coefficient: number; criticite: string; modeVerification: 'MANUEL' | 'SSH'; sshCommand: string; sshExpected: string; }
interface LigneManuelle { id: number; ordre: number; testeur: string; action: string; criticite: string; commentaire: string; }

// ── Constantes ────────────────────────────────────────────────────────────────
const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const DAYS_FR   = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const TYPE_COLORS: Record<string, string> = {
  TECHNIQUE:  'bg-blue-500/15 text-blue-400 border-blue-500/20',
  SECURITE:   'bg-rose-500/15 text-rose-400 border-rose-500/20',
  INTERNE:    'bg-amber-500/15 text-amber-400 border-amber-500/20',
  EXTERNE:    'bg-purple-500/15 text-purple-400 border-purple-500/20',
  CERTIFICAT: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
  SOCIAL:     'bg-pink-500/15 text-pink-400 border-pink-500/20',
};

function getDaysInMonth(y: number, m: number) { return new Date(y, m, 0).getDate(); }
function getStartDay(y: number, m: number) { const d = new Date(y, m - 1, 1).getDay(); return d === 0 ? 6 : d - 1; }
function getTodayStr() { return new Date().toISOString().slice(0, 10); }
function isPastDate(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return new Date(dateStr + 'T00:00:00') < today;
}
function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getDate()} ${MONTHS_FR[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

// ══════════════════════════════════════════════════════════════════════════════
// Modal : Gérer un audit en retard
// ══════════════════════════════════════════════════════════════════════════════
const ModalGererOverdue: React.FC<{
  audit: OverdueAudit;
  auditeurs: Auditeur[];
  onClose: () => void;
  onDone: () => void;
}> = ({ audit, auditeurs, onClose, onDone }) => {
  const [action, setAction] = useState<'reassign' | 'reschedule' | 'delete' | null>(null);
  const [newAuditeurId, setNewAuditeurId] = useState('');
  const [newDate, setNewDate] = useState('');
  const [includeNewDate, setIncludeNewDate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const todayStr = getTodayStr();
  const joursLabel = audit.joursRetard === 1 ? '1 jour' : `${audit.joursRetard} jours`;

  const handleSubmit = async () => {
    setError('');
    setLoading(true);
    try {
      if (action === 'delete') {
        await api.delete(`/planification/${audit.id}`);
      } else if (action === 'reassign') {
        if (!newAuditeurId) { setError('Sélectionnez un auditeur.'); setLoading(false); return; }
        const body: any = { auditeur_id: parseInt(newAuditeurId) };
        if (includeNewDate && newDate) body.new_date = newDate;
        await api.patch(`/planification/${audit.id}/reassign`, body);
      } else if (action === 'reschedule') {
        if (!newDate) { setError('Sélectionnez une date.'); setLoading(false); return; }
        await api.patch(`/planification/${audit.id}/reschedule`, { new_date: newDate });
      }
      onDone();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur lors de l\'opération.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/5 bg-rose-500/5 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <TriangleAlert className="w-4 h-4 text-rose-500" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Audit en retard — {joursLabel}</h3>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">Planifié le {formatDate(audit.dateStr)} · {audit.checklistName}</p>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <span className="flex items-center gap-1 text-[10px] text-slate-500"><User className="w-3 h-3" />{audit.auditeur}</span>
              <span className="flex items-center gap-1 text-[10px] text-slate-500"><MapPin className="w-3 h-3" />{audit.zone}</span>
              <span className={cn('px-2 py-0.5 rounded text-[8px] font-black border', TYPE_COLORS[audit.typeAudit] || '')}>{audit.typeAudit}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="p-6 space-y-3">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Choisir une action</p>

          {/* Réaffecter */}
          <button
            onClick={() => { setAction('reassign'); setConfirmDelete(false); }}
            className={cn(
              'w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left',
              action === 'reassign'
                ? 'border-primary/50 bg-primary/5'
                : 'border-slate-100 dark:border-white/5 hover:border-primary/30 hover:bg-slate-50 dark:hover:bg-white/3'
            )}
          >
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', action === 'reassign' ? 'bg-primary/15' : 'bg-slate-100 dark:bg-white/5')}>
              <UserCheck className={cn('w-4.5 h-4.5', action === 'reassign' ? 'text-primary' : 'text-slate-400')} />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800 dark:text-white">Réaffecter à un autre auditeur</div>
              <div className="text-[10px] text-slate-400">Changer l'auditeur assigné à cette mission</div>
            </div>
          </button>

          {action === 'reassign' && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="overflow-hidden">
              <div className="pt-2 pl-12 space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nouvel auditeur *</label>
                  {/* Auditeur actuel affiché en référence */}
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-white/5 rounded-xl text-xs text-slate-400 font-medium mb-1">
                    <User className="w-3 h-3 shrink-0" />
                    <span>Actuellement assigné : <strong className="text-slate-600 dark:text-slate-300">{audit.auditeur}</strong></span>
                  </div>
                  <select
                    value={newAuditeurId}
                    onChange={e => setNewAuditeurId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200"
                  >
                    <option value="">— Sélectionner un auditeur —</option>
                    {auditeurs
                      .filter(a => a.id !== audit.auditeurId)
                      .map(a => (
                        <option key={a.id} value={a.id}>
                          {a.role === 'MANAGER' ? '👔' : '🔍'} {a.name} ({a.role === 'MANAGER' ? 'Manager' : 'Auditeur'})
                        </option>
                      ))
                    }
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeNewDate}
                    onChange={e => setIncludeNewDate(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-300">Reporter aussi la date</span>
                </label>
                {includeNewDate && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nouvelle date</label>
                    <input
                      type="date" value={newDate} min={todayStr}
                      onChange={e => setNewDate(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200"
                    />
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Reporter */}
          <button
            onClick={() => { setAction('reschedule'); setConfirmDelete(false); }}
            className={cn(
              'w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left',
              action === 'reschedule'
                ? 'border-amber-400/50 bg-amber-500/5'
                : 'border-slate-100 dark:border-white/5 hover:border-amber-400/30 hover:bg-slate-50 dark:hover:bg-white/3'
            )}
          >
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', action === 'reschedule' ? 'bg-amber-500/15' : 'bg-slate-100 dark:bg-white/5')}>
              <CalendarClock className={cn('w-4.5 h-4.5', action === 'reschedule' ? 'text-amber-500' : 'text-slate-400')} />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800 dark:text-white">Reporter à une nouvelle date</div>
              <div className="text-[10px] text-slate-400">Garder le même auditeur, changer uniquement la date</div>
            </div>
          </button>

          {action === 'reschedule' && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="overflow-hidden">
              <div className="pt-2 pl-12">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nouvelle date *</label>
                  <input
                    type="date" value={newDate} min={todayStr}
                    onChange={e => setNewDate(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* Supprimer */}
          <button
            onClick={() => { setAction('delete'); setConfirmDelete(false); }}
            className={cn(
              'w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left',
              action === 'delete'
                ? 'border-rose-400/50 bg-rose-500/5'
                : 'border-slate-100 dark:border-white/5 hover:border-rose-400/30 hover:bg-slate-50 dark:hover:bg-white/3'
            )}
          >
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', action === 'delete' ? 'bg-rose-500/15' : 'bg-slate-100 dark:bg-white/5')}>
              <Trash2 className={cn('w-4.5 h-4.5', action === 'delete' ? 'text-rose-500' : 'text-slate-400')} />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800 dark:text-white">Supprimer la mission</div>
              <div className="text-[10px] text-slate-400">Annuler définitivement cette planification</div>
            </div>
          </button>

          {action === 'delete' && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="overflow-hidden">
              <div className="pt-2 pl-12">
                <label className="flex items-center gap-2 cursor-pointer p-3 bg-rose-500/8 border border-rose-500/20 rounded-xl">
                  <input
                    type="checkbox"
                    checked={confirmDelete}
                    onChange={e => setConfirmDelete(e.target.checked)}
                    className="w-4 h-4 accent-rose-500"
                  />
                  <span className="text-xs font-bold text-rose-500">Je confirme la suppression de cette mission</span>
                </label>
              </div>
            </motion.div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />{error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between bg-slate-50/50 dark:bg-white/2">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 transition-all">Annuler</button>
          <button
            onClick={handleSubmit}
            disabled={
              loading || !action ||
              (action === 'delete' && !confirmDelete) ||
              (action === 'reassign' && !newAuditeurId) ||
              (action === 'reschedule' && !newDate)
            }
            className={cn(
              'flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-40',
              action === 'delete'
                ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20 hover:bg-rose-600'
                : 'bg-primary text-white shadow-lg shadow-primary/20 hover:bg-primary/90'
            )}
          >
            {loading
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : action === 'delete' ? <Trash2 className="w-4 h-4" />
              : action === 'reassign' ? <UserCheck className="w-4 h-4" />
              : <CalendarClock className="w-4 h-4" />
            }
            {action === 'delete' ? 'Supprimer' : action === 'reassign' ? 'Réaffecter' : action === 'reschedule' ? 'Reporter' : 'Valider'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// Section : Audits en retard
// ══════════════════════════════════════════════════════════════════════════════
const SectionOverdue: React.FC<{
  onRefreshCal: () => void;
}> = ({ onRefreshCal }) => {
  const [overdueList, setOverdueList]   = useState<OverdueAudit[]>([]);
  const [auditeurs, setAuditeurs]       = useState<Auditeur[]>([]);
  const [loading, setLoading]           = useState(true);
  const [selected, setSelected]         = useState<OverdueAudit | null>(null);
  const [collapsed, setCollapsed]       = useState(false);

  const fetchOverdue = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch audits en retard + liste complète des auditeurs en parallèle
      const [overdueRes, usersRes] = await Promise.all([
        api.get('/planification/overdue'),
        api.get('/planification', { params: { year: new Date().getFullYear(), month: new Date().getMonth() + 1 } }),
      ]);
      setOverdueList(overdueRes.data.overdueAudits || []);
      // On récupère les assignables depuis la réponse calendrier (contient tous les auditeurs actifs)
      const allAuditeurs: Auditeur[] = usersRes.data?.assignables || usersRes.data?.auditeurs || [];
      setAuditeurs(allAuditeurs);
    } catch (e) { console.error('[overdue]', e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchOverdue(); }, [fetchOverdue]);

  if (!loading && overdueList.length === 0) return null;

  return (
    <>
      <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-rose-200 dark:border-rose-500/20 shadow-sm overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center justify-between px-8 py-5 bg-rose-500/5 cursor-pointer select-none"
          onClick={() => setCollapsed(c => !c)}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-rose-500/15 rounded-xl flex items-center justify-center">
              <TriangleAlert className="w-4 h-4 text-rose-500" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                Audits en retard
                {!loading && (
                  <span className="px-2 py-0.5 bg-rose-500 text-white text-[10px] font-black rounded-full animate-pulse">
                    {overdueList.length}
                  </span>
                )}
              </h2>
              <p className="text-[10px] text-slate-400 font-medium">Missions dont la date est dépassée et non accomplies</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {loading && <Loader2 className="w-4 h-4 animate-spin text-rose-400" />}
            <button
              onClick={e => { e.stopPropagation(); fetchOverdue(); }}
              className="p-1.5 text-slate-400 hover:text-primary hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg transition-all"
              title="Actualiser"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <div className="p-1.5 text-slate-400">
              {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {/* Table */}
        <AnimatePresence>
          {!collapsed && (
            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-rose-400" />
                </div>
              ) : overdueList.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-sm">Aucun audit en retard.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-white/5">
                        <th className="px-6 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Date planifiée</th>
                        <th className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Retard</th>
                        <th className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Checklist</th>
                        <th className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                        <th className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Auditeur</th>
                        <th className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Zone</th>
                        <th className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Statut</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                      {overdueList.map(audit => (
                        <tr key={audit.id} className="hover:bg-rose-500/3 dark:hover:bg-rose-500/5 transition-all group">
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{formatDate(audit.dateStr)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={cn(
                              'px-2 py-1 rounded-lg text-[10px] font-black',
                              audit.joursRetard >= 14 ? 'bg-rose-500/20 text-rose-500'
                                : audit.joursRetard >= 7 ? 'bg-orange-500/15 text-orange-500'
                                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            )}>
                              {audit.joursRetard === 1 ? '1 jour' : `${audit.joursRetard} jours`}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 max-w-[180px] truncate block" title={audit.checklistName}>
                              {audit.checklistName}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={cn('px-2 py-0.5 rounded text-[8px] font-black border', TYPE_COLORS[audit.typeAudit] || '')}>
                              {audit.typeAudit}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-white/10 flex items-center justify-center">
                                <User className="w-2.5 h-2.5 text-slate-500" />
                              </div>
                              <span className="text-xs text-slate-600 dark:text-slate-300">{audit.auditeur}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="text-xs text-slate-500">{audit.zone !== 'N/A' ? audit.zone : '—'}</span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={cn(
                              'px-2 py-0.5 rounded text-[9px] font-bold',
                              audit.auditStatut === 'EN_COURS' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-100 dark:bg-white/5 text-slate-500'
                            )}>
                              {audit.auditStatut === 'EN_COURS' ? 'En cours' : 'Non démarré'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              onClick={() => setSelected(audit)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-white/5 hover:bg-primary hover:text-white text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition-all group-hover:bg-primary group-hover:text-white"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Gérer
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selected && (
          <ModalGererOverdue
            audit={selected}
            auditeurs={auditeurs}
            onClose={() => setSelected(null)}
            onDone={() => { fetchOverdue(); onRefreshCal(); }}
          />
        )}
      </AnimatePresence>
    </>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// SSH Config Step
// ══════════════════════════════════════════════════════════════════════════════
const SSHConfigStep: React.FC<{
  criteres: CritereImport[];
  onChange: (u: CritereImport[]) => void;
  onBack: () => void;
  onConfirm: () => void;
  saving: boolean;
}> = ({ criteres, onChange, onBack, onConfirm, saving }) => {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'ssh' | 'manuel'>('all');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDone, setAiDone] = useState(false);
  const [aiError, setAiError] = useState('');

  const sshCount    = criteres.filter(c => c.modeVerification === 'SSH').length;
  const manuelCount = criteres.filter(c => c.modeVerification === 'MANUEL').length;

  const toggle   = (idx: number, val: 'SSH' | 'MANUEL') => onChange(criteres.map((c, i) => i === idx ? { ...c, modeVerification: val } : c));
  const setField = (idx: number, field: 'sshCommand' | 'sshExpected', val: string) => onChange(criteres.map((c, i) => i === idx ? { ...c, [field]: val } : c));

  const handleAISuggest = async () => {
    setAiLoading(true); setAiError(''); setAiDone(false);
    try {
      const { data } = await api.post('/ai/ssh-suggest', { criteres });
      const suggestions = data.suggestions || [];
      onChange(criteres.map((c, i) => {
        const sug = suggestions.find((s: any) => s.index === i);
        if (!sug) return c;
        return { ...c, modeVerification: sug.mode as 'SSH' | 'MANUEL', sshCommand: sug.sshCommand || '', sshExpected: sug.sshExpected || '' };
      }));
      setAiDone(true);
    } catch (e: any) {
      setAiError('Erreur IA. Vérifiez votre connexion.');
    } finally { setAiLoading(false); }
  };

  const categories: Record<string, { critere: CritereImport; idx: number }[]> = {};
  criteres.forEach((c, idx) => { if (!categories[c.categorie]) categories[c.categorie] = []; categories[c.categorie].push({ critere: c, idx }); });

  const filtered = Object.entries(categories).reduce((acc, [cat, items]) => {
    const f = items.filter(({ critere }) => {
      const ms = !search || critere.libelle.toLowerCase().includes(search.toLowerCase());
      const mm = filterMode === 'all' || (filterMode === 'ssh' && critere.modeVerification === 'SSH') || (filterMode === 'manuel' && critere.modeVerification === 'MANUEL');
      return ms && mm;
    });
    if (f.length > 0) acc[cat] = f;
    return acc;
  }, {} as typeof categories);

  return (
    <div className="flex flex-col h-full">
      <div className="px-8 py-5 border-b border-slate-100 dark:border-white/5 bg-violet-500/5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="w-6 h-6 bg-violet-500 text-white rounded-full flex items-center justify-center text-[10px] font-black">2</span>
              <h4 className="text-sm font-black text-slate-800 dark:text-white">Configuration SSH / Manuel</h4>
            </div>
            <p className="text-[10px] text-slate-400 ml-9">Sélectionnez les critères vérifiés automatiquement par SSH.</p>
          </div>
          <button onClick={handleAISuggest} disabled={aiLoading || saving}
            className={cn('flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border',
              aiDone ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-violet-500/10 text-violet-500 border-violet-500/20 hover:bg-violet-500/20')}>
            {aiLoading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Analyse IA...</> : aiDone ? <><CheckCircle2 className="w-3.5 h-3.5" />IA appliquée ✓</> : <><Zap className="w-3.5 h-3.5" />Suggérer via IA</>}
          </button>
        </div>
        {aiError && <div className="mt-2 flex items-center gap-2 p-2 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-[10px]"><AlertCircle className="w-3.5 h-3.5 shrink-0" />{aiError}</div>}
        {aiDone && !aiError && <div className="mt-2 flex items-center gap-2 p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-[10px]"><CheckCircle2 className="w-3.5 h-3.5 shrink-0" />L'IA a analysé {criteres.length} critères — {sshCount} SSH avec commandes générées.</div>}
      </div>
      <div className="px-8 py-3 border-b border-slate-100 dark:border-white/5 flex items-center gap-6">
        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-violet-500" /><span className="text-[10px] font-bold text-slate-500">{sshCount} SSH</span></div>
        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-slate-400" /><span className="text-[10px] font-bold text-slate-500">{manuelCount} Manuel</span></div>
        <span className="text-[10px] font-bold text-slate-400">{criteres.length} critères</span>
        {sshCount > 0 && <span className="ml-auto text-[10px] font-bold text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-full">{Math.round((sshCount / criteres.length) * 100)}% automatisés</span>}
      </div>
      <div className="px-8 py-3 border-b border-slate-100 dark:border-white/5 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filtrer..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 rounded-lg text-xs outline-none focus:border-primary dark:text-slate-200" />
        </div>
        <div className="flex bg-slate-50 dark:bg-white/5 p-0.5 rounded-lg border border-slate-100 dark:border-white/5">
          {(['all', 'manuel', 'ssh'] as const).map(m => (
            <button key={m} onClick={() => setFilterMode(m)}
              className={cn('px-3 py-1 rounded-md text-[10px] font-bold transition-all', filterMode === m ? 'bg-white dark:bg-slate-800 text-primary shadow-sm' : 'text-slate-400')}>
              {m === 'all' ? 'Tous' : m === 'ssh' ? '⚡ SSH' : '🙋 Manuel'}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 max-h-[40vh]">
        {Object.entries(filtered).map(([cat, items]) => (
          <div key={cat} className="rounded-2xl border border-slate-100 dark:border-white/5 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-white/3 flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest">{cat}</span>
              <div className="flex items-center gap-2">
                {items.filter(i => i.critere.modeVerification === 'SSH').length > 0 && (
                  <span className="px-1.5 py-0.5 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded text-[8px] font-black">{items.filter(i => i.critere.modeVerification === 'SSH').length} SSH</span>
                )}
                <button onClick={() => { const allSSH = items.every(i => i.critere.modeVerification === 'SSH'); onChange(criteres.map((c, idx) => items.find(i => i.idx === idx) ? { ...c, modeVerification: allSSH ? 'MANUEL' : 'SSH' } as CritereImport : c)); }}
                  className="text-[9px] font-bold text-slate-400 hover:text-primary transition-all px-2 py-0.5 rounded hover:bg-primary/10">Tout basculer</button>
              </div>
            </div>
            <div className="divide-y divide-slate-50 dark:divide-white/5">
              {items.map(({ critere, idx }) => (
                <div key={idx} className={cn('transition-all', critere.modeVerification === 'SSH' && 'bg-violet-500/3')}>
                  <div className="px-4 py-3 flex items-center gap-3">
                    <button onClick={() => { toggle(idx, critere.modeVerification === 'SSH' ? 'MANUEL' : 'SSH'); if (critere.modeVerification === 'MANUEL') setExpandedIdx(idx); else setExpandedIdx(null); }}
                      className={cn('relative w-10 h-5 rounded-full transition-all shrink-0', critere.modeVerification === 'SSH' ? 'bg-violet-500' : 'bg-slate-200 dark:bg-white/10')}>
                      <span className={cn('absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all', critere.modeVerification === 'SSH' ? 'left-5' : 'left-0.5')} />
                    </button>
                    <span className={cn('px-1.5 py-0.5 rounded text-[8px] font-black shrink-0', critere.modeVerification === 'SSH' ? 'bg-violet-500/10 text-violet-400' : 'bg-slate-100 dark:bg-white/5 text-slate-400')}>
                      {critere.modeVerification === 'SSH' ? '⚡ SSH' : '🙋 Manuel'}
                    </span>
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex-1 line-clamp-1">{critere.libelle}</span>
                    {critere.modeVerification === 'SSH' && (
                      <button onClick={() => setExpandedIdx(expandedIdx === idx ? null : idx)} className="p-1 text-violet-400 hover:bg-violet-500/10 rounded-lg transition-all shrink-0">
                        {expandedIdx === idx ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {critere.modeVerification === 'SSH' && critere.sshCommand && <Terminal className="w-3 h-3 text-violet-400 shrink-0" />}
                  </div>
                  <AnimatePresence>
                    {expandedIdx === idx && critere.modeVerification === 'SSH' && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="px-4 pb-3 space-y-2 bg-violet-500/5 border-t border-violet-500/10">
                          <div className="pt-3">
                            <label className="text-[9px] font-bold text-violet-400 uppercase tracking-widest flex items-center gap-1.5 mb-1"><Terminal className="w-3 h-3" />Commande SSH</label>
                            <input value={critere.sshCommand} onChange={e => setField(idx, 'sshCommand', e.target.value)} placeholder="Ex: systemctl status nginx | grep Active"
                              className="w-full px-3 py-2 bg-slate-900 text-emerald-400 font-mono border border-violet-500/20 rounded-lg text-[11px] outline-none focus:border-violet-400 placeholder:text-slate-600" />
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-violet-400 uppercase tracking-widest flex items-center gap-1.5 mb-1"><CheckCircle2 className="w-3 h-3" />Résultat attendu</label>
                            <input value={critere.sshExpected} onChange={e => setField(idx, 'sshExpected', e.target.value)} placeholder="Ex: active (running)"
                              className="w-full px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg text-xs outline-none focus:border-violet-400 dark:text-slate-200" />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        ))}
        {Object.keys(filtered).length === 0 && <div className="text-center py-8 text-slate-400 text-sm">Aucun critère.</div>}
      </div>
      <div className="px-8 py-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between bg-slate-50/50 dark:bg-white/2">
        <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 transition-all"><ChevronLeft className="w-4 h-4" />Retour</button>
        <div className="flex items-center gap-3">
          <button onClick={() => onChange(criteres.map(c => ({ ...c, modeVerification: 'MANUEL' as const })))} className="text-[10px] font-bold text-slate-400 hover:text-slate-600 transition-all">Tout Manuel</button>
          <span className="text-[10px] text-slate-400">{sshCount > 0 ? `${sshCount} SSH` : 'Tout Manuel'}</span>
          <button onClick={onConfirm} disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}Planifier la mission
          </button>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// Modal Mission
// ══════════════════════════════════════════════════════════════════════════════
const ModalMission: React.FC<{
  auditeurs: Auditeur[]; zones: Zone[]; checklists: Checklist[];
  defaultDate?: string; onClose: () => void; onCreated: () => void;
}> = ({ auditeurs, zones, checklists, defaultDate, onClose, onCreated }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ auditeur_id: '', type_audit: 'TECHNIQUE', date_planifiee: defaultDate || '', equipement_id: '', checklist_id: '', checklist_name: '', passing_threshold: '70', notes: '' });
  const [selectedZone, setSelectedZone] = useState('');
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelPreview, setExcelPreview] = useState<string[]>([]);
  const [checklistMode, setChecklistMode] = useState<'existante' | 'excel' | 'manuelle'>('existante');
  const [saving, setSaving] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState('');
  const [criteres, setCriteres] = useState<CritereImport[]>([]);
  const [lignesManuelle, setLignesManuelle] = useState<LigneManuelle[]>([{ id: Date.now(), ordre: 1, testeur: '', action: '', criticite: 'FAIBLE', commentaire: '' }]);
  const [nomChecklistManuelle, setNomChecklistManuelle] = useState('');

  const todayStr   = getTodayStr();
  const zoneEquips = zones.find(z => z.id === parseInt(selectedZone))?.equipements || [];

  const addLigne    = () => setLignesManuelle(p => [...p, { id: Date.now(), ordre: p.length + 1, testeur: p[p.length - 1]?.testeur || '', action: '', criticite: 'FAIBLE', commentaire: '' }]);
  const removeLigne = (idx: number) => setLignesManuelle(p => p.filter((_, i) => i !== idx));
  const updateLigne = (idx: number, field: keyof LigneManuelle, value: string | number) => setLignesManuelle(p => p.map((l, i) => i === idx ? { ...l, [field]: value } : l));

  const handleExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setExcelFile(file); setExcelPreview([`📄 ${file.name}`, `${(file.size / 1024).toFixed(1)} Ko`]); setLoadingPreview(true);
    try {
      const fd = new FormData(); fd.append('checklist_file', file);
      const { data } = await api.post('/planification/preview', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const sheet = data.sheets?.[0];
      if (sheet?.criteres) setCriteres(sheet.criteres.map((c: any) => ({ ...c, modeVerification: 'MANUEL' as const, sshCommand: '', sshExpected: '' })));
    } catch (err) { setError('Erreur lors de la lecture du fichier Excel'); }
    finally { setLoadingPreview(false); }
  };

  const handleNext = () => {
    if (!form.auditeur_id) { setError('Veuillez sélectionner un auditeur.'); return; }
    if (!form.date_planifiee) { setError('Veuillez sélectionner une date.'); return; }
    if (isPastDate(form.date_planifiee)) { setError('Impossible de planifier une mission à une date passée.'); return; }
    if (checklistMode === 'existante' && !form.checklist_id) { setError('Veuillez sélectionner une checklist existante.'); return; }
    if (checklistMode === 'excel' && !excelFile) { setError('Veuillez importer un fichier Excel.'); return; }
    if (checklistMode === 'manuelle') {
      if (!nomChecklistManuelle.trim()) { setError('Donnez un nom à votre checklist.'); return; }
      if (!lignesManuelle.filter(l => l.action?.trim()).length) { setError('Ajoutez au moins une action à la checklist.'); return; }
    }
    setError('');
    if (checklistMode === 'excel' && criteres.length > 0) setStep(2);
    else handleSubmit();
  };

  const handleSubmit = async (critesList?: CritereImport[]) => {
    setSaving(true); setError('');
    try {
      const fd = new FormData();
      fd.append('auditeur_id', form.auditeur_id);
      fd.append('type_audit', form.type_audit);
      fd.append('date_planifiee', form.date_planifiee);
      fd.append('passing_threshold', form.passing_threshold);
      if (form.equipement_id) fd.append('equipement_id', form.equipement_id);
      if (form.notes) fd.append('notes', form.notes);

      if (checklistMode === 'existante') {
        if (!form.checklist_id) throw new Error('Veuillez sélectionner une checklist existante.');
        fd.append('checklist_id', form.checklist_id);
      } else if (checklistMode === 'excel') {
        if (!excelFile) throw new Error('Veuillez uploader un fichier Excel.');
        fd.append('checklist_file', excelFile);
        if (form.checklist_name) fd.append('checklist_name', form.checklist_name);
        const finalCriteres = critesList || criteres;
        fd.append('ssh_config', JSON.stringify(finalCriteres.map(c => ({ ordre: c.ordre, modeVerification: c.modeVerification, sshCommand: c.sshCommand || null, sshExpected: c.sshExpected || null }))));
      } else if (checklistMode === 'manuelle') {
        const lignesValides = lignesManuelle.filter(l => l.action?.trim());
        if (!lignesValides.length) throw new Error('Ajoutez au moins une action à la checklist.');
        if (!nomChecklistManuelle.trim()) throw new Error('Donnez un nom à votre checklist.');
        fd.append('checklist_name', nomChecklistManuelle.trim());
        fd.append('criteres_manuels', JSON.stringify(lignesValides.map((l, i) => ({ ordre: i + 1, libelle: l.action.trim(), categorie: l.testeur?.trim() || 'Général', coefficient: 1, criticite: l.criticite || 'FAIBLE' }))));
      }

      await api.post('/planification', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onCreated(); onClose();
    } catch (e: any) {
      setError(e.response?.data?.message || e.message || 'Erreur lors de la création de la mission');
      if (step === 2) setStep(1);
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-8 py-6 border-b border-slate-100 dark:border-white/5 flex items-center justify-between bg-gradient-to-r from-primary/5 to-accent/5 shrink-0">
          <div>
            <h3 className="text-lg font-display font-black text-slate-900 dark:text-white">Nouvelle Mission</h3>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex items-center gap-1.5">
                <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black', step >= 1 ? 'bg-primary text-white' : 'bg-slate-200 text-slate-400')}>1</span>
                <div className={cn('h-0.5 w-8 rounded-full transition-all', step >= 2 ? 'bg-primary' : 'bg-slate-200 dark:bg-white/10')} />
                <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black', step >= 2 ? 'bg-violet-500 text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-400')}>2</span>
              </div>
              <span className="text-[10px] text-slate-400">{step === 1 ? 'Informations' : 'Config SSH'}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all"><X className="w-5 h-5" /></button>
        </div>

        {step === 1 && (
          <>
            <div className="p-8 space-y-5 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Auditeur / Manager *</label>
                  <select value={form.auditeur_id} onChange={e => setForm(p => ({ ...p, auditeur_id: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Sélectionner...</option>
                    {auditeurs.map(a => <option key={a.id} value={a.id}>{a.name} {a.role === 'MANAGER' ? '👔' : '🔍'}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date planifiée *</label>
                  <input type="date" value={form.date_planifiee} min={todayStr}
                    onChange={e => setForm(p => ({ ...p, date_planifiee: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                  {form.date_planifiee && isPastDate(form.date_planifiee) && (
                    <div className="flex items-center gap-1.5 text-[10px] text-rose-400 font-bold mt-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />Cette date est déjà passée.
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type d'audit</label>
                  <select value={form.type_audit} onChange={e => setForm(p => ({ ...p, type_audit: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    {['TECHNIQUE', 'SECURITE', 'INTERNE', 'EXTERNE', 'CERTIFICAT', 'SOCIAL'].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Zone</label>
                  <select value={selectedZone} onChange={e => { setSelectedZone(e.target.value); setForm(p => ({ ...p, equipement_id: '' })); }}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Toutes les zones</option>
                    {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                  </select>
                </div>
              </div>
              {selectedZone && zoneEquips.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Équipement / Ligne</label>
                  <select value={form.equipement_id} onChange={e => setForm(p => ({ ...p, equipement_id: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Sélectionner...</option>
                    {zoneEquips.map(e => <option key={e.id} value={e.id}>{e.name} — {e.identifier}</option>)}
                  </select>
                </div>
              )}

              {/* Checklist */}
              <div className="border-t border-slate-100 dark:border-white/5 pt-5">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Checklist d'audit</div>
                <div className="flex bg-slate-50 dark:bg-white/5 p-1 rounded-2xl border border-slate-100 dark:border-white/5 mb-4">
                  {(['existante', 'manuelle', 'excel'] as const).map(mode => (
                    <button key={mode} onClick={() => setChecklistMode(mode)}
                      className={cn('flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-1',
                        checklistMode === mode ? 'bg-white dark:bg-slate-800 text-primary shadow-sm' : 'text-slate-400')}>
                      {mode === 'excel' && <FileSpreadsheet className="w-3 h-3" />}
                      {mode === 'manuelle' && <Plus className="w-3 h-3" />}
                      {mode === 'existante' ? 'Checklist existante' : mode === 'manuelle' ? 'Saisie manuelle' : 'Importer Excel'}
                    </button>
                  ))}
                </div>

                {checklistMode === 'existante' && (
                  <select value={form.checklist_id} onChange={e => setForm(p => ({ ...p, checklist_id: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Sélectionner...</option>
                    {checklists.map(c => <option key={c.id} value={c.id}>{c.name} (v{c.version}) — {c.type_audit}</option>)}
                  </select>
                )}

                {checklistMode === 'manuelle' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 col-span-2 sm:col-span-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nom de la checklist *</label>
                        <input type="text" value={nomChecklistManuelle} onChange={e => setNomChecklistManuelle(e.target.value)} placeholder="Ex: Checklist Technique L01"
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                      </div>
                      <div className="space-y-1.5 col-span-2 sm:col-span-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Seuil de réussite (%)</label>
                        <input type="number" min="0" max="100" value={form.passing_threshold} onChange={e => setForm(p => ({ ...p, passing_threshold: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
                      <div className="grid bg-slate-100 dark:bg-white/5 border-b border-slate-200 dark:border-white/10" style={{ gridTemplateColumns: '36px 100px 1fr 90px 140px 28px' }}>
                        {['N°', 'Testeur', 'Action *', 'Criticité', 'Commentaires', ''].map((h, i) => (
                          <div key={i} className="px-2 py-2 text-[9px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 dark:border-white/10 last:border-0">{h}</div>
                        ))}
                      </div>
                      <div className="max-h-56 overflow-y-auto">
                        {lignesManuelle.map((ligne, idx) => (
                          <div key={ligne.id} className={`grid border-b border-slate-100 dark:border-white/5 last:border-0 ${ligne.action.trim() ? 'bg-white dark:bg-transparent' : 'bg-slate-50/50 dark:bg-white/2'}`} style={{ gridTemplateColumns: '36px 100px 1fr 90px 140px 28px' }}>
                            <div className="flex items-center justify-center border-r border-slate-100 dark:border-white/5"><span className="text-[10px] font-bold text-slate-400">{idx + 1}</span></div>
                            <div className="border-r border-slate-100 dark:border-white/5"><input value={ligne.testeur} onChange={e => updateLigne(idx, 'testeur', e.target.value)} placeholder="ICT..." className="w-full h-full px-2 py-2 bg-transparent text-xs outline-none focus:bg-primary/5 dark:text-slate-200 placeholder:text-slate-300" /></div>
                            <div className="border-r border-slate-100 dark:border-white/5"><input value={ligne.action} onChange={e => updateLigne(idx, 'action', e.target.value)} placeholder="Vérifier..." className="w-full h-full px-2 py-2 bg-transparent text-xs outline-none focus:bg-primary/5 dark:text-slate-200 placeholder:text-slate-300" /></div>
                            <div className="border-r border-slate-100 dark:border-white/5 flex items-center px-1">
                              <select value={ligne.criticite} onChange={e => updateLigne(idx, 'criticite', e.target.value)} className="w-full bg-transparent text-[10px] outline-none dark:text-slate-200 py-1 cursor-pointer">
                                <option value="FAIBLE">🟢 Faible</option><option value="MOYENNE">🟡 Moyenne</option><option value="HAUTE">🔴 Haute</option>
                              </select>
                            </div>
                            <div className="border-r border-slate-100 dark:border-white/5"><input value={ligne.commentaire} onChange={e => updateLigne(idx, 'commentaire', e.target.value)} placeholder="Commentaire..." className="w-full h-full px-2 py-2 bg-transparent text-xs outline-none focus:bg-primary/5 dark:text-slate-200 placeholder:text-slate-300" /></div>
                            <div className="flex items-center justify-center">
                              <button onClick={() => removeLigne(idx)} disabled={lignesManuelle.length === 1} className="w-5 h-5 flex items-center justify-center rounded text-slate-300 hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-all disabled:opacity-20">
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <button onClick={addLigne} className="w-full py-2.5 rounded-xl border-2 border-dashed border-slate-200 dark:border-white/10 text-xs font-bold text-slate-400 hover:border-primary/50 hover:text-primary hover:bg-primary/5 transition-all flex items-center justify-center gap-2">
                      <Plus className="w-3.5 h-3.5" />Ajouter une ligne
                    </button>
                    <div className="flex items-center justify-between text-[9px] text-slate-400 px-1">
                      <span className="font-bold text-primary">{lignesManuelle.filter(l => l.action.trim()).length} critère(s) valide(s)</span>
                      <button onClick={() => setLignesManuelle([{ id: Date.now(), ordre: 1, testeur: '', action: '', criticite: 'FAIBLE', commentaire: '' }])} className="text-rose-400 hover:text-rose-500 font-bold">Tout effacer</button>
                    </div>
                  </div>
                )}

                {checklistMode === 'excel' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nom checklist</label>
                        <input type="text" value={form.checklist_name} onChange={e => setForm(p => ({ ...p, checklist_name: e.target.value }))} placeholder="Ex: Checklist L01"
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Seuil (%)</label>
                        <input type="number" min="0" max="100" value={form.passing_threshold} onChange={e => setForm(p => ({ ...p, passing_threshold: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                      </div>
                    </div>
                    <label className={cn('flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed cursor-pointer transition-all', excelFile ? 'border-emerald-400/50 bg-emerald-500/5' : 'border-slate-200 dark:border-white/10 hover:border-primary/50 hover:bg-primary/5')}>
                      {loadingPreview ? (
                        <div className="flex items-center gap-2 text-primary"><Loader2 className="w-5 h-5 animate-spin" /><span className="text-sm font-bold">Lecture...</span></div>
                      ) : excelFile ? (
                        <><CheckCircle2 className="w-8 h-8 text-emerald-400" />
                          <div className="text-center">
                            <div className="text-sm font-bold text-emerald-400">{excelPreview[0]}</div>
                            <div className="text-[10px] text-slate-400">{excelPreview[1]}</div>
                            {criteres.length > 0 && <div className="mt-1"><span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-full">{criteres.length} critères</span></div>}
                          </div>
                          <span className="text-[10px] text-slate-400">Cliquer pour changer</span></>
                      ) : (
                        <><div className="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center"><Upload className="w-5 h-5 text-slate-400" /></div>
                          <div className="text-center"><div className="text-sm font-bold text-slate-600 dark:text-slate-300">Glisser ou cliquer</div><div className="text-[10px] text-slate-400 mt-1">.xlsx, .xls — Max 10 Mo</div></div></>
                      )}
                      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcel} />
                    </label>
                  </div>
                )}
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />{error}
                </div>
              )}
            </div>
            <div className="px-8 py-5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between shrink-0">
              <button onClick={onClose} className="px-5 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">Annuler</button>
              <button onClick={handleNext} disabled={saving || loadingPreview}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 disabled:opacity-60">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (checklistMode === 'excel' && criteres.length > 0) ? <><span>Suivant</span><ChevronRight className="w-4 h-4" /></> : <><Plus className="w-4 h-4" /><span>Planifier</span></>}
              </button>
            </div>
          </>
        )}
        {step === 2 && <SSHConfigStep criteres={criteres} onChange={setCriteres} onBack={() => setStep(1)} onConfirm={() => handleSubmit(criteres)} saving={saving} />}
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// Page principale Planification
// ══════════════════════════════════════════════════════════════════════════════
export const Planification: React.FC = () => {
  const now = new Date();
  const [year, setYear]         = useState(now.getFullYear());
  const [month, setMonth]       = useState(now.getMonth() + 1);
  const [calData, setCalData]   = useState<CalData | null>(null);
  const [actions, setActions]   = useState<ActionPlanif[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate());
  const [showModal, setShowModal]     = useState(false);
  const [modalDate, setModalDate]     = useState('');

  const fetchCal = useCallback(async () => {
    setLoading(true);
    try {
      const monthStr = `${year}-${String(month).padStart(2, '0')}`;
      const [calRes, actRes] = await Promise.all([
        api.get<CalData>('/planification', { params: { year, month } }),
        api.get('/actions').catch(() => ({ data: [] })),
      ]);
      setCalData(calRes.data);
      const actList: any[] = actRes.data?.actions ?? actRes.data ?? [];
      setActions(actList.filter((a: any) => {
        const dl = a.dateLimite ?? a.date_limite;
        return dl && dl.startsWith(monthStr) && !a.isIgnored && !a.is_ignored && (a.statut === 'OUVERTE' || a.statut === 'EN_COURS');
      }).map((a: any) => ({
        id: a.id, description: a.description, type: a.type, statut: a.statut,
        responsable: a.responsable || '—', zone: a.zone || a.zone_label || '',
        dateLimite: a.dateLimite ?? a.date_limite, overdue: a.overdue || false,
      })));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [year, month]);

  useEffect(() => { fetchCal(); }, [fetchCal]);

  const prevMonth = () => { if (month === 1) { setYear(y => y - 1); setMonth(12); } else setMonth(m => m - 1); setSelectedDay(null); };
  const nextMonth = () => { if (month === 12) { setYear(y => y + 1); setMonth(1); } else setMonth(m => m + 1); setSelectedDay(null); };

  const planifs     = calData?.planifications || [];
  const assignables = calData?.assignables || calData?.auditeurs || [];
  const zones       = calData?.zones || [];
  const checklists  = calData?.checklists || [];
  const daysInMonth = getDaysInMonth(year, month);
  const startDay    = getStartDay(year, month);

  const getActionDay      = (day: number) => actions.filter(a => new Date(a.dateLimite + 'T00:00:00').getDate() === day);
  const selectedPlanifs   = planifs.filter(p => p.date === selectedDay);
  const selectedActions   = selectedDay ? getActionDay(selectedDay) : [];

  const openModal = (date?: number) => {
    if (date) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
      if (isPastDate(dateStr)) return;
      setModalDate(dateStr);
    } else {
      setModalDate('');
    }
    setShowModal(true);
  };

  return (
    <div className="space-y-8">
      {/* En-tête */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">Planification <span className="text-primary">Missions</span></h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Gérez l'agenda de vos auditeurs et évitez les conflits.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-4 px-4 py-2 bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/5 rounded-2xl text-[9px] font-bold text-slate-500">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-primary/60 inline-block" />Audit</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-500/70 inline-block" />Action corrective</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-violet-500/70 inline-block" />Action préventive</span>
          </div>
          <button onClick={() => openModal()} className="px-6 py-3 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" />Nouvelle Mission
          </button>
        </div>
      </div>

      {/* Calendrier + Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <h2 className="text-2xl font-display font-black text-slate-900 dark:text-white">{MONTHS_FR[month - 1]} {year}</h2>
              <div className="flex gap-1">
                <button onClick={prevMonth} className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all"><ChevronLeft className="w-5 h-5 text-slate-400" /></button>
                <button onClick={nextMonth} className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all"><ChevronRight className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            {loading && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
          </div>
          <div className="grid grid-cols-7 gap-px bg-slate-100 dark:bg-white/5 rounded-3xl overflow-hidden border border-slate-100 dark:border-white/5">
            {DAYS_FR.map(d => <div key={d} className="bg-slate-50 dark:bg-white/2 py-4 text-center"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{d}</span></div>)}
            {Array.from({ length: startDay }).map((_, i) => <div key={`e-${i}`} className="bg-white dark:bg-dark-surface h-28 p-3 opacity-30" />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayPlanifs  = planifs.filter(p => p.date === day);
              const dayActions  = getActionDay(day);
              const isSel       = selectedDay === day;
              const isToday     = day === now.getDate() && month === now.getMonth() + 1 && year === now.getFullYear();
              const hasConflict = dayPlanifs.some(p => p.hasConflict);
              const hasOverdue  = dayActions.some(a => a.overdue);
              const dayStr      = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isPast      = isPastDate(dayStr);

              return (
                <div key={day}
                  onClick={() => setSelectedDay(day)}
                  onDoubleClick={() => openModal(day)}
                  className={cn(
                    'bg-white dark:bg-dark-surface h-28 p-2 border-t border-l border-slate-50 dark:border-white/5 transition-all relative overflow-hidden',
                    isPast ? 'cursor-default opacity-60' : 'cursor-pointer group',
                    isSel && 'ring-2 ring-inset ring-primary z-10',
                    hasConflict && 'bg-rose-50/30 dark:bg-rose-500/5',
                    hasOverdue && !hasConflict && 'bg-amber-50/20 dark:bg-amber-500/3',
                  )}>
                  <span className={cn('text-xs font-bold flex items-center justify-center w-6 h-6 rounded-full transition-all',
                    isToday && 'bg-primary text-white',
                    isSel && !isToday && 'text-primary',
                    !isSel && !isToday && !isPast && 'text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white',
                    !isSel && !isToday && isPast && 'text-slate-300 dark:text-slate-600',
                  )}>{day}</span>
                  <div className="mt-1 space-y-0.5">
                    {dayPlanifs.slice(0, 1).map(p => (
                      <div key={p.id} className={cn('px-1.5 py-0.5 rounded text-[7px] font-bold truncate border',
                        p.hasConflict ? 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20'
                          : p.auditStatut === 'CLOTURE' ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20'
                            : 'bg-primary/10 text-primary border-primary/20')}>
                        {p.checklistName}
                      </div>
                    ))}
                    {dayActions.slice(0, dayPlanifs.length > 0 ? 1 : 2).map(a => (
                      <div key={`a-${a.id}`} className={cn('px-1.5 py-0.5 rounded text-[7px] font-bold truncate border flex items-center gap-0.5',
                        a.overdue ? 'bg-rose-500/15 text-rose-400 border-rose-500/25'
                          : a.type === 'CORRECTIVE' ? 'bg-amber-500/15 text-amber-600 border-amber-500/25 dark:text-amber-400'
                            : 'bg-violet-500/15 text-violet-500 border-violet-500/25 dark:text-violet-400')}>
                        <Zap className="w-2 h-2 shrink-0 fill-current" />
                        <span className="truncate">{a.description.slice(0, 16)}{a.description.length > 16 ? '…' : ''}</span>
                      </div>
                    ))}
                    {(dayPlanifs.length + dayActions.length) > 2 && <div className="text-[7px] text-slate-400 font-bold pl-1">+{dayPlanifs.length + dayActions.length - 2}</div>}
                  </div>
                  {hasConflict && <div className="absolute top-1.5 right-1.5"><AlertCircle className="w-3 h-3 text-rose-500 animate-bounce" /></div>}
                  {!hasConflict && dayActions.length > 0 && <div className="absolute top-1.5 right-1.5"><Zap className="w-3 h-3 text-amber-400 fill-amber-400/30" /></div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">Détails du jour</h3>
              <div className="text-xs font-bold text-primary">{selectedDay && `${selectedDay} ${MONTHS_FR[month - 1].slice(0, 3)} ${year}`}</div>
            </div>
            {selectedPlanifs.length === 0 && selectedActions.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <div className="w-14 h-14 bg-slate-50 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto"><Calendar className="w-7 h-7 text-slate-300 dark:text-slate-600" /></div>
                <p className="text-xs text-slate-400 font-medium">Aucune mission ce jour.</p>
                {selectedDay && !isPastDate(`${year}-${String(month).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`) && (
                  <button onClick={() => openModal(selectedDay ?? undefined)} className="text-xs font-bold text-primary hover:underline">Planifier maintenant →</button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {selectedPlanifs.map(p => (
                  <div key={p.id} className="p-4 bg-slate-50 dark:bg-white/3 rounded-2xl border border-slate-100 dark:border-white/5">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={cn('w-2 h-2 rounded-full shrink-0', p.hasConflict ? 'bg-rose-500' : 'bg-primary')} />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate flex-1">{p.checklistName}</span>
                      <span className={cn('px-2 py-0.5 rounded text-[8px] font-black uppercase border shrink-0', TYPE_COLORS[p.typeAudit] || '')}>{p.typeAudit}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="flex items-center gap-1 text-[10px] text-slate-500"><MapPin className="w-3 h-3 shrink-0" />{p.zone || '—'}</div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500"><User className="w-3 h-3 shrink-0" />{p.auditeur}</div>
                      {p.score !== null && <div className="col-span-2 text-[10px]"><span className={cn('font-black', p.score >= 70 ? 'text-emerald-400' : 'text-rose-400')}>Score : {p.score}%</span></div>}
                    </div>
                    {p.hasConflict && (
                      <div className="mt-2 p-2 bg-rose-50 dark:bg-rose-500/10 rounded-xl border border-rose-100 dark:border-rose-500/20 flex items-start gap-2">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        <p className="text-[9px] font-bold text-rose-500">Conflit : Auditeur déjà assigné ce jour.</p>
                      </div>
                    )}
                  </div>
                ))}
                {selectedActions.map(a => (
                  <div key={`a-${a.id}`} className={cn('p-4 rounded-2xl border',
                    a.overdue ? 'bg-rose-500/5 border-rose-500/20' : a.type === 'CORRECTIVE' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-violet-500/5 border-violet-500/20')}>
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className={cn('w-3.5 h-3.5 shrink-0', a.overdue ? 'text-rose-400' : a.type === 'CORRECTIVE' ? 'text-amber-500' : 'text-violet-400')} />
                      <span className={cn('text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md', a.type === 'CORRECTIVE' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' : 'bg-violet-500/15 text-violet-500 dark:text-violet-400')}>{a.type === 'CORRECTIVE' ? 'Corrective' : 'Préventive'}</span>
                      {a.overdue && <span className="text-[9px] font-black text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded-md">⚠ En retard</span>}
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-snug mb-2">{a.description}</p>
                    <div className="flex items-center gap-3 flex-wrap">
                      {a.responsable && a.responsable !== '—' && <span className="flex items-center gap-1 text-[9px] text-slate-500"><User className="w-2.5 h-2.5" />{a.responsable}</span>}
                      {a.zone && <span className="flex items-center gap-1 text-[9px] text-slate-500"><MapPin className="w-2.5 h-2.5" />{a.zone}</span>}
                      <span className={cn('ml-auto text-[9px] font-bold flex items-center gap-1', a.statut === 'EN_COURS' ? 'text-amber-400' : 'text-sky-400')}><Clock className="w-2.5 h-2.5" />{a.statut === 'EN_COURS' ? 'En cours' : 'Ouverte'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Charge de travail */}
          <div className="bg-slate-900 dark:bg-white/5 rounded-[32px] p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full -mr-24 -mt-24 blur-3xl" />
            <div className="relative space-y-4">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-white/50">Charge de travail</h4>
              {assignables.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[9px] font-bold uppercase text-white/30 tracking-widest">📋 Audits planifiés</p>
                  {assignables.map(a => {
                    const nb = planifs.filter(p => p.auditeurId === a.id).length;
                    return (
                      <div key={a.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={cn('w-1.5 h-1.5 rounded-full', nb > 0 ? 'bg-primary' : 'bg-white/20')} />
                          <span className="text-xs font-semibold">{a.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {nb > 0 && <span className="text-[9px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-mono">{nb}</span>}
                          <span className="text-[9px] text-white/25">{a.role === 'MANAGER' ? '👔' : '🔍'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {actions.length > 0 && (() => {
                const byResp: { [k: string]: { name: string; count: number; overdue: number } } = {};
                actions.forEach(a => {
                  if (a.responsable && a.responsable !== '—') {
                    if (!byResp[a.responsable]) byResp[a.responsable] = { name: a.responsable, count: 0, overdue: 0 };
                    byResp[a.responsable].count++;
                    if (a.overdue) byResp[a.responsable].overdue++;
                  }
                });
                const entries = Object.values(byResp);
                if (entries.length === 0) return null;
                return (
                  <div className="space-y-2 pt-2 border-t border-white/8">
                    <p className="text-[9px] font-bold uppercase text-white/30 tracking-widest">⚡ Actions ce mois</p>
                    {entries.map((e, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={cn('w-1.5 h-1.5 rounded-full', e.overdue > 0 ? 'bg-rose-400' : 'bg-amber-400')} />
                          <span className="text-xs font-semibold">{e.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full font-mono">{e.count}</span>
                          {e.overdue > 0 && <span className="text-[9px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded-full font-mono">⚠️{e.overdue}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* ✅ Section audits en retard — sous le calendrier */}
      <SectionOverdue onRefreshCal={fetchCal} />

      <AnimatePresence>
        {showModal && (
          <ModalMission
            auditeurs={assignables} zones={zones} checklists={checklists}
            defaultDate={modalDate}
            onClose={() => setShowModal(false)}
            onCreated={() => { fetchCal(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};