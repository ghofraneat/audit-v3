import React, { useState, useEffect, useCallback } from 'react';
import {
  Zap, Target, Trophy, Flame, TrendingUp, TrendingDown,
  CheckCircle2, XCircle, Clock, AlertTriangle, User, Users,
  BarChart2, Calendar, Flag, Terminal, Activity, ChevronRight,
  ChevronDown, ChevronUp, Filter, RefreshCw, Star, Award,
  Loader2, Circle, ArrowUpRight, ArrowDownRight, Minus,
  Shield, Lock, Play, Send, Check, X, Bell, RotateCcw, Edit2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────────────────
interface AuditeurStats {
  id: number; name: string; role: string; avatar: string;
  totalMissions: number; enCours: number; terminees: number; enRetard: number;
  scoreMoyen: number; tauxConformite: number;
  actionsOuvertes: number; actionsCloturees: number; actionsEnRetard: number;
  criteresSsh: number; sshExecutes: number;
  streak: number; level: number; xp: number; badges: string[];
  tendanceScore: 'up' | 'down' | 'stable'; deltaScore: number;
}

interface TrackerGlobal {
  totalMissions: number; enCours: number; termineesMonth: number;
  tauxConformiteMoyen: number; actionsOuvertes: number; actionsEnRetard: number;
  criteresSshTotal: number; sshExecutesTotal: number;
  auditeurs: AuditeurStats[]; actionsRecentes: ActionRecente[];
  alertesActives: number;
}

interface ActionRecente {
  id: number; description: string; type: string; statut: string;
  responsable: string; responsableId: number | null;
  dateLimite: string | null; createdAt: string | null;
  overdue: boolean; auditType: string; zone: string; equipement: string;
}

interface UserDropdown { id: number; name: string; role: string; }
interface DayActivity { day: number; active: boolean; score: number; }

// ── Helpers ────────────────────────────────────────────────────────────────
const BADGE_META: Record<string, { icon: string; color: string; label: string }> = {
  'EARLY_BIRD':  { icon: '⚡', color: 'bg-amber-400',   label: 'Early Bird' },
  'PRECISION':   { icon: '🎯', color: 'bg-emerald-400', label: 'Précision' },
  'TEAM_LEAD':   { icon: '⭐', color: 'bg-sky-400',     label: 'Team Lead' },
  'CLOSER':      { icon: '✅', color: 'bg-teal-400',    label: 'Closer' },
  'RISK_MASTER': { icon: '🛡', color: 'bg-rose-400',    label: 'Risk Master' },
  'EXPERT_ISO':  { icon: '🏆', color: 'bg-violet-400',  label: 'Expert ISO' },
  'SSH_NINJA':   { icon: '💻', color: 'bg-indigo-400',  label: 'SSH Ninja' },
  'STREAK_7':    { icon: '🔥', color: 'bg-orange-400',  label: '7 jours' },
};

function levelColor(l: number) {
  if (l >= 10) return 'text-amber-400';
  if (l >= 7)  return 'text-violet-400';
  if (l >= 4)  return 'text-sky-400';
  return 'text-emerald-400';
}
function scoreColor(s: number) {
  if (s >= 85) return 'text-emerald-400';
  if (s >= 70) return 'text-amber-400';
  return 'text-rose-400';
}
function statutStyle(s: string) {
  if (s === 'OUVERTE')  return 'bg-sky-500/15 text-sky-400 border-sky-500/20';
  if (s === 'EN_COURS') return 'bg-amber-500/15 text-amber-400 border-amber-500/20';
  if (s === 'CLOTUREE') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20';
  return 'bg-slate-500/15 text-slate-400';
}

// ── CircleGauge ─────────────────────────────────────────────────────────
const CircleGauge: React.FC<{ value: number; size?: number; stroke?: number; color?: string; label?: string }> =
  ({ value, size = 56, stroke = 5, color = '#10b981', label }) => {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const off = c - (value / 100) * c;
    return (
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-white/5" />
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
            strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1s ease' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs font-black" style={{ color }}>{value}%</span>
          {label && <span className="text-[7px] text-slate-500 font-bold uppercase">{label}</span>}
        </div>
      </div>
    );
  };

// ── ActivityGrid ────────────────────────────────────────────────────────
const ActivityGrid: React.FC<{ days: DayActivity[] }> = ({ days }) => (
  <div className="flex gap-0.5 flex-wrap">
    {days.map((d, i) => (
      <div key={i} title={`Jour ${d.day}: ${d.active ? d.score + '%' : 'inactif'}`}
        className={cn('w-3 h-3 rounded-sm transition-all',
          !d.active ? 'bg-white/5' : d.score >= 85 ? 'bg-emerald-400/80' : d.score >= 70 ? 'bg-amber-400/80' : 'bg-rose-400/80'
        )} />
    ))}
  </div>
);

// ══════════════════════════════════════════════════════════════════════════
// ── MODAL AFFECTATION — Vrai composant React (hooks valides) ──────────────
// ══════════════════════════════════════════════════════════════════════════
const AssignModal: React.FC<{
  action:   ActionRecente;
  users:    UserDropdown[];
  onClose:  () => void;
  onSaved:  (updated: Partial<ActionRecente>) => void;
}> = ({ action, users, onClose, onSaved }) => {
  const [form, setForm] = useState({
    description:    action.description,
    type:           action.type,
    responsable_id: action.responsableId ? String(action.responsableId) : '',
    date_limite:    action.dateLimite || '',
  });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  const selectedUser = users.find(u => String(u.id) === form.responsable_id);

  const save = async () => {
    if (!form.description.trim()) { setErr('Description requise.'); return; }
    setSaving(true); setErr('');
    try {
      await api.put(`/actions/${action.id}`, {
        description:    form.description,
        type:           form.type,
        responsable_id: form.responsable_id || null,
        date_limite:    form.date_limite    || null,
      });
      onSaved({
        description:   form.description,
        type:          form.type,
        responsable:   selectedUser?.name   ?? action.responsable,
        responsableId: selectedUser?.id     ?? action.responsableId,
        dateLimite:    form.date_limite     || action.dateLimite,
      });
      onClose();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Erreur lors de la mise à jour.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 10 }}
        animate={{ scale: 1,    opacity: 1, y: 0  }}
        exit={{    scale: 0.95, opacity: 0, y: 10 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* ── Header ── */}
        <div className="px-6 py-5 border-b border-white/5 flex items-start justify-between gap-4"
          style={{ background: 'linear-gradient(135deg,rgba(16,185,129,0.08),transparent)' }}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0">
              <Edit2 className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Affecter / Modifier</h3>
              <p className="text-[10px] text-slate-500 mt-0.5">Action #{action.id} · {action.zone !== 'N/A' ? action.zone : 'Sans zone'}</p>
            </div>
          </div>
          <button onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/5 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">

          {/* Description */}
          <div>
            <label className="text-[9px] text-slate-400 font-black uppercase tracking-widest block mb-1.5">
              Description *
            </label>
            <textarea
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              rows={3}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary/50 resize-none placeholder:text-slate-600 transition-colors"
              placeholder="Description de l'action..."
            />
          </div>

          {/* Type + Responsable */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[9px] text-slate-400 font-black uppercase tracking-widest block mb-1.5">Type</label>
              <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}
                className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50 transition-colors">
                <option value="CORRECTIVE">Corrective</option>
                <option value="PREVENTIVE">Préventive</option>
              </select>
            </div>
            <div>
              <label className="text-[9px] text-slate-400 font-black uppercase tracking-widest block mb-1.5">
                Pilote / Responsable
              </label>
              <select value={form.responsable_id} onChange={e => setForm(p => ({ ...p, responsable_id: e.target.value }))}
                className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50 transition-colors">
                <option value="">— Non assigné —</option>
                {users.map(u => (
                  <option key={u.id} value={String(u.id)}>
                    {u.name} {u.role === 'MANAGER' ? '(Mgr)' : '(Aud)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Délai */}
          <div>
            <label className="text-[9px] text-slate-400 font-black uppercase tracking-widest block mb-1.5">
              Délai / Date limite
            </label>
            <input type="date" value={form.date_limite}
              onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50 transition-colors" />
            {!form.date_limite && (
              <p className="text-[9px] text-amber-400 mt-1 flex items-center gap-1">
                <AlertTriangle className="w-2.5 h-2.5" /> À déterminer
              </p>
            )}
          </div>

          {/* Aperçu assignation */}
          <AnimatePresence>
            {selectedUser && (
              <motion.div
                initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                className="flex items-center gap-3 p-3.5 bg-primary/5 border border-primary/20 rounded-2xl">
                <div className="w-9 h-9 rounded-xl bg-primary/20 text-primary text-sm font-black flex items-center justify-center shrink-0">
                  {selectedUser.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white">{selectedUser.name}</div>
                  <div className="text-[9px] text-slate-500">
                    {selectedUser.role === 'MANAGER' ? 'Manager' : 'Auditeur'} · Pilote de l'action
                  </div>
                </div>
                <Check className="w-4 h-4 text-primary shrink-0" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Erreur */}
          {err && (
            <p className="text-xs text-rose-400 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />{err}
            </p>
          )}

          {/* Boutons */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose}
              className="flex-1 py-3 border border-white/10 text-slate-400 rounded-2xl text-sm font-bold hover:bg-white/5 transition-all">
              Annuler
            </button>
            <button onClick={save} disabled={saving}
              className="flex-1 py-3 bg-primary text-slate-950 rounded-2xl text-sm font-black hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {saving ? 'Enregistrement...' : 'Confirmer'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// ── AuditeurCard ─────────────────────────────────────────────────────────
const AuditeurCard: React.FC<{
  auditeur: AuditeurStats;
  onAction: (id: number) => void;
  onMessage: (id: number) => void;
}> = ({ auditeur: a, onAction, onMessage }) => {
  const [expanded, setExpanded] = useState(false);
  const progressXP = (a.xp % 1000) / 10;
  const sshPct = a.criteresSsh > 0 ? Math.round((a.sshExecutes / a.criteresSsh) * 100) : 0;

  return (
    <motion.div layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      className={cn('rounded-2xl border overflow-hidden transition-all',
        a.actionsEnRetard > 0 ? 'border-rose-500/30 bg-rose-500/5' : 'border-white/8 bg-white/3 hover:bg-white/5')}>
      <div className="p-4 flex items-center gap-3">
        <div className="relative shrink-0">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-black bg-gradient-to-br from-primary/30 to-primary/10 text-primary border border-primary/20">
            {a.name.slice(0, 2).toUpperCase()}
          </div>
          <div className={cn('absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black border border-slate-900 bg-slate-800', levelColor(a.level))}>
            {a.level}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-white truncate">{a.name}</span>
            {a.streak >= 3 && <span className="flex items-center gap-0.5 text-[9px] font-black text-orange-400"><Flame className="w-2.5 h-2.5" />{a.streak}j</span>}
            {a.tendanceScore === 'up'   && <ArrowUpRight   className="w-3 h-3 text-emerald-400 shrink-0" />}
            {a.tendanceScore === 'down' && <ArrowDownRight className="w-3 h-3 text-rose-400 shrink-0" />}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[9px] text-slate-500 uppercase font-bold">{a.role}</span>
            <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden max-w-[60px]">
              <div className="h-full bg-primary/60 rounded-full" style={{ width: `${progressXP}%` }} />
            </div>
            <span className="text-[8px] text-slate-600 font-mono">{a.xp % 1000}/1000 XP</span>
          </div>
        </div>
        <CircleGauge value={a.scoreMoyen} size={48} stroke={4}
          color={a.scoreMoyen >= 85 ? '#10b981' : a.scoreMoyen >= 70 ? '#f59e0b' : '#ef4444'} />
        <button onClick={() => setExpanded(v => !v)}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-all">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      <div className="px-4 pb-3 grid grid-cols-4 gap-2 border-t border-white/5 pt-3">
        {[
          { label: 'Missions', value: a.totalMissions, color: 'text-slate-300' },
          { label: 'En cours', value: a.enCours,       color: 'text-sky-400' },
          { label: 'Actions',  value: a.actionsOuvertes, color: a.actionsEnRetard > 0 ? 'text-rose-400' : 'text-amber-400' },
          { label: 'SSH',      value: `${a.sshExecutes}/${a.criteresSsh}`, color: 'text-violet-400' },
        ].map((s, i) => (
          <div key={i} className="text-center">
            <div className={cn('text-base font-black font-mono', s.color)}>{s.value}</div>
            <div className="text-[8px] text-slate-600 uppercase font-bold">{s.label}</div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="px-4 pb-4 pt-2 space-y-3 border-t border-white/5">
              {a.badges.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {a.badges.map(b => {
                    const meta = BADGE_META[b] || { icon: '🏅', color: 'bg-slate-500', label: b };
                    return <span key={b} className={cn('flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-black text-slate-900', meta.color)}>{meta.icon} {meta.label}</span>;
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-white/3 rounded-xl">
                  <div className="text-[9px] text-slate-500 uppercase font-bold mb-2">Conformité</div>
                  <div className="flex items-end gap-1">
                    <span className={cn('text-xl font-black', scoreColor(a.tauxConformite))}>{a.tauxConformite}%</span>
                    <span className="text-[9px] text-slate-500 mb-0.5">taux</span>
                  </div>
                  {a.deltaScore !== 0 && (
                    <div className={cn('text-[9px] font-bold flex items-center gap-0.5', a.tendanceScore === 'up' ? 'text-emerald-400' : 'text-rose-400')}>
                      {a.tendanceScore === 'up' ? '↑' : '↓'} {Math.abs(a.deltaScore)}pts vs mois préc.
                    </div>
                  )}
                </div>
                <div className="p-2.5 bg-white/3 rounded-xl">
                  <div className="text-[9px] text-slate-500 uppercase font-bold mb-2">Actions</div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9px]"><span className="text-slate-400">Ouvertes</span><span className="text-sky-400 font-bold">{a.actionsOuvertes}</span></div>
                    <div className="flex justify-between text-[9px]"><span className="text-slate-400">Clôturées</span><span className="text-emerald-400 font-bold">{a.actionsCloturees}</span></div>
                    {a.actionsEnRetard > 0 && <div className="flex justify-between text-[9px]"><span className="text-rose-400">⚠ En retard</span><span className="text-rose-400 font-bold">{a.actionsEnRetard}</span></div>}
                  </div>
                </div>
              </div>
              {a.criteresSsh > 0 && (
                <div className="p-2.5 bg-violet-500/5 border border-violet-500/15 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[9px] text-violet-400 font-bold flex items-center gap-1 uppercase"><Terminal className="w-2.5 h-2.5" />SSH exécutés</span>
                    <span className="text-[9px] text-violet-400 font-black">{sshPct}%</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${sshPct}%` }} />
                  </div>
                  <div className="flex justify-between mt-1 text-[8px] text-slate-600">
                    <span>{a.sshExecutes} exécutés</span><span>{a.criteresSsh} total</span>
                  </div>
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button onClick={() => onAction(a.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-[10px] font-bold hover:bg-amber-500/20 transition-all">
                  <Flag className="w-3 h-3" />Créer action
                </button>
                <button onClick={() => onMessage(a.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary/10 border border-primary/20 text-primary rounded-xl text-[10px] font-bold hover:bg-primary/20 transition-all">
                  <Send className="w-3 h-3" />Message
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ── ModalAction (créer nouvelle action) ──────────────────────────────────
const ModalAction: React.FC<{
  auditeurs: AuditeurStats[];
  defaultAuditeurId?: number;
  onClose: () => void;
  onCreated: () => void;
}> = ({ auditeurs, defaultAuditeurId, onClose, onCreated }) => {
  const [form, setForm] = useState({
    description: '', type: 'CORRECTIVE',
    responsable_id: defaultAuditeurId?.toString() || '', date_limite: '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async () => {
    if (!form.description.trim()) { setErr('Description requise.'); return; }
    setSaving(true);
    try {
      await api.post('/actions', { ...form, audit_id: null });
      onCreated(); onClose();
    } catch (e: any) {
      setErr(e.response?.data?.message || 'Erreur.');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-400" />Nouvelle action
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3">
          <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            rows={3} placeholder="Description de l'action..."
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50 resize-none placeholder:text-slate-600" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}
              className="px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50">
              <option value="CORRECTIVE">Corrective</option>
              <option value="PREVENTIVE">Préventive</option>
            </select>
            <select value={form.responsable_id} onChange={e => setForm(p => ({ ...p, responsable_id: e.target.value }))}
              className="px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50">
              <option value="">Responsable...</option>
              {auditeurs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <input type="date" value={form.date_limite} onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))}
            className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/50" />
          {err && <p className="text-xs text-rose-400">{err}</p>}
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 border border-white/10 text-slate-400 rounded-xl text-sm font-bold hover:bg-white/5 transition-all">Annuler</button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-amber-500 text-white rounded-xl text-sm font-bold hover:bg-amber-600 transition-all disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}Créer
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════
export const MonTracker: React.FC = () => {
  const [data,          setData]          = useState<TrackerGlobal | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [sortBy,        setSortBy]        = useState<'score'|'missions'|'actions'|'retard'>('score');
  const [filterRetard,  setFilterRetard]  = useState(false);
  const [modalAction,   setModalAction]   = useState<number | null>(null);
  const [activeSection, setActiveSection] = useState<'equipe'|'actions'|'ssh'>('equipe');
  const [refreshing,    setRefreshing]    = useState(false);
  const [actionFilter,  setActionFilter]  = useState<'ALL'|'OUVERTE'|'EN_COURS'|'CLOTUREE'>('ALL');
  const [typeFilter,    setTypeFilter]    = useState<'ALL'|'CORRECTIVE'|'PREVENTIVE'>('ALL');
  const [updatingId,    setUpdatingId]    = useState<number|null>(null);
  const [users,         setUsers]         = useState<UserDropdown[]>([]);
  // ← Vrai état pour le modal affectation
  const [assignTarget,  setAssignTarget]  = useState<ActionRecente|null>(null);

  // ── Mock data ────────────────────────────────────────────────────────
  const loadMockData = useCallback(() => {
    setData({
      totalMissions: 31, enCours: 8, termineesMonth: 12,
      tauxConformiteMoyen: 77, actionsOuvertes: 20, actionsEnRetard: 6,
      criteresSshTotal: 60, sshExecutesTotal: 43, alertesActives: 3,
      auditeurs: [
        { id:2, name:'Boussaffa Isra',   role:'MANAGER', avatar:'BI', totalMissions:12, enCours:3, terminees:8, enRetard:1, scoreMoyen:82, tauxConformite:78, actionsOuvertes:6, actionsCloturees:14, actionsEnRetard:1, criteresSsh:24, sshExecutes:18, streak:12, level:8, xp:3420, badges:['EARLY_BIRD','PRECISION','TEAM_LEAD','CLOSER','RISK_MASTER','EXPERT_ISO'], tendanceScore:'up',   deltaScore:4 },
        { id:3, name:'Mansouri Yassine', role:'AUDITEUR',avatar:'MY', totalMissions:8,  enCours:2, terminees:5, enRetard:1, scoreMoyen:74, tauxConformite:71, actionsOuvertes:4, actionsCloturees:9,  actionsEnRetard:2, criteresSsh:16, sshExecutes:10, streak:5,  level:6, xp:2150, badges:['EARLY_BIRD','PRECISION','SSH_NINJA'],          tendanceScore:'down', deltaScore:3 },
        { id:4, name:'Trabelsi Sami',    role:'AUDITEUR',avatar:'TS', totalMissions:6,  enCours:1, terminees:5, enRetard:0, scoreMoyen:91, tauxConformite:89, actionsOuvertes:2, actionsCloturees:11, actionsEnRetard:0, criteresSsh:12, sshExecutes:12, streak:21, level:9, xp:4100, badges:['PRECISION','CLOSER','RISK_MASTER','SSH_NINJA','STREAK_7'], tendanceScore:'up', deltaScore:6 },
        { id:5, name:'Rezig Amira',      role:'AUDITEUR',avatar:'RA', totalMissions:5,  enCours:2, terminees:3, enRetard:2, scoreMoyen:63, tauxConformite:61, actionsOuvertes:8, actionsCloturees:5,  actionsEnRetard:3, criteresSsh:8,  sshExecutes:3,  streak:2,  level:4, xp:980,  badges:['EARLY_BIRD'],                                    tendanceScore:'down', deltaScore:8 },
      ],
      actionsRecentes: [
        { id:1, description:'Révision procédure maintenance préventive N°12',   type:'PREVENTIVE', statut:'EN_COURS', responsable:'Mansouri Yassine', responsableId:3, dateLimite:'2026-03-10', createdAt:'2026-02-15', overdue:false, auditType:'TECHNIQUE', zone:'Zone A', equipement:'' },
        { id:2, description:'Remplacement capteur température ligne 4',          type:'CORRECTIVE', statut:'OUVERTE',  responsable:'Trabelsi Sami',    responsableId:4, dateLimite:'2026-03-05', createdAt:'2026-02-20', overdue:true,  auditType:'SECURITE',  zone:'Zone B', equipement:'' },
        { id:3, description:'Formation sécurité incendie équipe nuit',           type:'PREVENTIVE', statut:'OUVERTE',  responsable:'Rezig Amira',      responsableId:5, dateLimite:'2026-03-15', createdAt:'2026-02-25', overdue:false, auditType:'HSE',       zone:'Zone C', equipement:'' },
        { id:4, description:'Mise à jour documentation ISO 9001',                type:'CORRECTIVE', statut:'CLOTUREE', responsable:'Boussaffa Isra',   responsableId:2, dateLimite:'2026-02-28', createdAt:'2026-02-01', overdue:false, auditType:'QUALITE',   zone:'Zone A', equipement:'' },
        { id:5, description:'Vérification serrures et accès locaux techniques',  type:'CORRECTIVE', statut:'OUVERTE',  responsable:'Mansouri Yassine', responsableId:3, dateLimite:'2026-03-01', createdAt:'2026-02-10', overdue:true,  auditType:'SECURITE',  zone:'Zone D', equipement:'' },
      ],
    });
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get('/tracker');
      setData(res);
    } catch {
      loadMockData();
    } finally {
      setLoading(false);
    }
  }, [loadMockData]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get('/users/dropdown?role=AUDITEUR,MANAGER')
      .then(r => setUsers(r.data?.users ?? []))
      .catch(() => {});
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setTimeout(() => setRefreshing(false), 600);
  };

  // ── Changer statut action ────────────────────────────────────────────
  const changeStatut = async (id: number, statut: string) => {
    setUpdatingId(id);
    try {
      await api.patch(`/actions/${id}/statut`, { statut });
      setData(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          actionsRecentes: prev.actionsRecentes.map(a =>
            a.id === id ? { ...a, statut, overdue: statut !== 'CLOTUREE' && a.overdue } : a
          ),
        };
      });
    } catch { alert('Erreur mise à jour statut.'); }
    finally { setUpdatingId(null); }
  };

  // ── Sauvegarder affectation ──────────────────────────────────────────
  const handleAssignSaved = (id: number, updated: Partial<ActionRecente>) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        actionsRecentes: prev.actionsRecentes.map(a =>
          a.id === id ? { ...a, ...updated } : a
        ),
      };
    });
  };

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <div className="text-center space-y-3">
        <Activity className="w-8 h-8 text-primary animate-pulse mx-auto" />
        <p className="text-sm text-slate-500">Chargement du tracker...</p>
      </div>
    </div>
  );
  if (!data) return null;

  const sortedAuditeurs = [...data.auditeurs].sort((a, b) => {
    if (sortBy === 'score')    return b.scoreMoyen - a.scoreMoyen;
    if (sortBy === 'missions') return b.totalMissions - a.totalMissions;
    if (sortBy === 'actions')  return b.actionsOuvertes - a.actionsOuvertes;
    if (sortBy === 'retard')   return b.actionsEnRetard - a.actionsEnRetard;
    return 0;
  }).filter(a => !filterRetard || a.actionsEnRetard > 0);

  const sshPctGlobal = data.criteresSshTotal > 0
    ? Math.round((data.sshExecutesTotal / data.criteresSshTotal) * 100) : 0;

  const activityDays: DayActivity[] = Array.from({ length: 30 }, (_, i) => ({
    day: i + 1, active: Math.random() > 0.3, score: Math.floor(60 + Math.random() * 40),
  }));

  const filtered = data.actionsRecentes.filter(a => {
    if (actionFilter !== 'ALL' && a.statut !== actionFilter) return false;
    if (typeFilter   !== 'ALL' && a.type   !== typeFilter)   return false;
    return true;
  });

  const nbOuvertes  = data.actionsRecentes.filter(a => a.statut === 'OUVERTE').length;
  const nbEnCours   = data.actionsRecentes.filter(a => a.statut === 'EN_COURS').length;
  const nbCloturees = data.actionsRecentes.filter(a => a.statut === 'CLOTUREE').length;
  const nbRetard    = data.actionsRecentes.filter(a => a.overdue).length;

  return (
    <div className="space-y-6 pb-8">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black text-white leading-none">
            Mon <span className="text-primary">Tracker</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">Supervision des auditeurs, actions et SSH</p>
        </div>
        <div className="flex items-center gap-2">
          {data.alertesActives > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs font-bold text-rose-400">
              <Bell className="w-3.5 h-3.5 animate-bounce" />{data.alertesActives} alerte(s)
            </div>
          )}
          <button onClick={handleRefresh}
            className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-all">
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
          </button>
          <button onClick={() => setModalAction(-1)}
            className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 text-white rounded-xl text-sm font-bold hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/20">
            <Flag className="w-4 h-4" />Nouvelle action
          </button>
        </div>
      </div>

      {/* ── KPIs globaux ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label:'Missions actives',  value:data.enCours,                  sub:`${data.termineesMonth} terminées ce mois`,    icon:<Target className="w-5 h-5"/>,       color:'text-primary',    accent:'border-primary/20 bg-primary/5' },
          { label:'Conformité moy.',   value:`${data.tauxConformiteMoyen}%`, sub:data.tauxConformiteMoyen>=75?'✓ Objectif atteint':'⚠ Sous objectif', icon:<Shield className="w-5 h-5"/>, color:data.tauxConformiteMoyen>=75?'text-emerald-400':'text-amber-400', accent:data.tauxConformiteMoyen>=75?'border-emerald-500/20 bg-emerald-500/5':'border-amber-500/20 bg-amber-500/5' },
          { label:'Actions en retard', value:data.actionsEnRetard,           sub:`${data.actionsOuvertes} ouvertes au total`,   icon:<AlertTriangle className="w-5 h-5"/>, color:data.actionsEnRetard>0?'text-rose-400':'text-emerald-400', accent:data.actionsEnRetard>0?'border-rose-500/20 bg-rose-500/5':'border-emerald-500/20 bg-emerald-500/5' },
          { label:'SSH complétés',     value:`${sshPctGlobal}%`,             sub:`${data.sshExecutesTotal}/${data.criteresSshTotal} critères`, icon:<Terminal className="w-5 h-5"/>, color:'text-violet-400', accent:'border-violet-500/20 bg-violet-500/5' },
        ].map((k, i) => (
          <div key={i} className={cn('rounded-2xl border p-4 flex items-start gap-3', k.accent)}>
            <div className={cn('p-2 rounded-xl bg-white/5', k.color)}>{k.icon}</div>
            <div>
              <div className={cn('text-2xl font-black font-display', k.color)}>{k.value}</div>
              <div className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{k.label}</div>
              <div className="text-[9px] text-slate-600 mt-0.5">{k.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Activité mensuelle ── */}
      <div className="bg-white/3 border border-white/8 rounded-2xl p-5 flex items-start gap-6">
        <div className="flex-1">
          <div className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-3">
            Activité équipe — {new Date().toLocaleString('fr-FR', { month: 'long', year: 'numeric' })}
          </div>
          <ActivityGrid days={activityDays} />
          <div className="flex gap-4 mt-3 text-[8px] text-slate-600 font-bold uppercase">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-400/80 inline-block"/>≥85%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-amber-400/80 inline-block"/>70-85%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-rose-400/80 inline-block"/>&lt;70%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-white/5 inline-block"/>Inactif</span>
          </div>
        </div>
        <div className="shrink-0 text-center">
          <CircleGauge value={data.tauxConformiteMoyen} size={80} stroke={7}
            color={data.tauxConformiteMoyen >= 75 ? '#10b981' : '#f59e0b'} label="conf." />
          <div className="text-[9px] text-slate-500 mt-2">Score global</div>
        </div>
      </div>

      {/* ── Navigation ── */}
      <div className="flex bg-white/3 p-1 rounded-2xl border border-white/8 w-fit gap-1">
        {[
          { id:'equipe',  icon:<Users className="w-3.5 h-3.5"/>,    label:'Équipe',  count:data.auditeurs.length },
          { id:'actions', icon:<Flag className="w-3.5 h-3.5"/>,     label:'Actions', count:data.actionsOuvertes },
          { id:'ssh',     icon:<Terminal className="w-3.5 h-3.5"/>, label:'SSH Log', count:data.sshExecutesTotal },
        ].map(s => (
          <button key={s.id} onClick={() => setActiveSection(s.id as any)}
            className={cn('flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              activeSection === s.id ? 'bg-primary text-white' : 'text-slate-400 hover:text-white')}>
            {s.icon}{s.label}
            <span className={cn('text-[8px] font-mono px-1.5 py-0.5 rounded-full',
              activeSection === s.id ? 'bg-white/20' : 'bg-white/5')}>{s.count}</span>
          </button>
        ))}
      </div>

      {/* ══ ÉQUIPE ══ */}
      {activeSection === 'equipe' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[9px] text-slate-500 uppercase font-bold">Trier par</span>
            {([{key:'score',label:'Score'},{key:'missions',label:'Missions'},{key:'actions',label:'Actions'},{key:'retard',label:'⚠ Retards'}] as const).map(s => (
              <button key={s.key} onClick={() => setSortBy(s.key)}
                className={cn('px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all border',
                  sortBy===s.key ? 'bg-primary text-white border-primary' : 'bg-white/3 border-white/10 text-slate-400 hover:border-primary/30 hover:text-white')}>
                {s.label}
              </button>
            ))}
            <button onClick={() => setFilterRetard(v => !v)}
              className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all border',
                filterRetard ? 'bg-rose-500/20 border-rose-500/30 text-rose-400' : 'bg-white/3 border-white/10 text-slate-400 hover:border-rose-500/30')}>
              <AlertTriangle className="w-3 h-3"/>En retard seulement
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {sortedAuditeurs.slice(0,3).map((a,i) => (
              <div key={a.id} className={cn('relative rounded-2xl border p-4 text-center overflow-hidden',
                i===0?'border-amber-500/30 bg-amber-500/5':i===1?'border-slate-400/20 bg-white/3':'border-amber-700/20 bg-amber-700/5')}>
                <div className="absolute top-2 right-2 text-base font-black opacity-40">{i===0?'🥇':i===1?'🥈':'🥉'}</div>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black mx-auto mb-2 bg-gradient-to-br from-primary/30 to-primary/10 text-primary border border-primary/20">
                  {a.name.slice(0,2).toUpperCase()}
                </div>
                <div className="text-xs font-bold text-white truncate">{a.name.split(' ')[0]}</div>
                <div className={cn('text-xl font-black font-display mt-1', scoreColor(a.scoreMoyen))}>{a.scoreMoyen}%</div>
                <div className="text-[8px] text-slate-500 font-bold">Score moy.</div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {sortedAuditeurs.map(a => (
              <AuditeurCard key={a.id} auditeur={a}
                onAction={id => setModalAction(id)}
                onMessage={id => {}}
              />
            ))}
          </div>
        </div>
      )}

      {/* ══ ACTIONS ══ */}
      {activeSection === 'actions' && (
        <div className="space-y-4">

          {/* KPIs cliquables */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label:'Ouvertes',  value:nbOuvertes,  color:'text-sky-400',     bg:'bg-sky-500/10 border-sky-500/20',     filter:'OUVERTE'  as const },
              { label:'En cours',  value:nbEnCours,   color:'text-amber-400',   bg:'bg-amber-500/10 border-amber-500/20', filter:'EN_COURS' as const },
              { label:'Clôturées', value:nbCloturees, color:'text-emerald-400', bg:'bg-emerald-500/10 border-emerald-500/20', filter:'CLOTUREE' as const },
              { label:'En retard', value:nbRetard,    color:'text-rose-400',    bg:'bg-rose-500/10 border-rose-500/20',   filter:'ALL'      as const },
            ].map((k,i) => (
              <button key={i}
                onClick={() => setActionFilter(actionFilter===k.filter && k.filter!=='ALL' ? 'ALL' : k.filter)}
                className={cn('rounded-2xl border p-4 text-center transition-all hover:scale-[1.02]',
                  actionFilter===k.filter && k.filter!=='ALL' ? k.bg : 'bg-white/3 border-white/8')}>
                <div className={cn('text-2xl font-black', k.color)}>{k.value}</div>
                <div className="text-[9px] text-slate-500 font-bold uppercase mt-0.5">{k.label}</div>
              </button>
            ))}
          </div>

          {/* Filtres */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              {(['ALL','OUVERTE','EN_COURS','CLOTUREE'] as const).map(s => (
                <button key={s} onClick={() => setActionFilter(s)}
                  className={cn('px-3 py-1.5 rounded-xl text-[10px] font-black uppercase border transition-all',
                    actionFilter===s ? 'bg-primary/20 border-primary/40 text-primary' : 'bg-white/3 border-white/8 text-slate-500 hover:text-white hover:border-white/20')}>
                  {s==='ALL'?'Tous':s==='OUVERTE'?'Ouvertes':s==='EN_COURS'?'En cours':'Clôturées'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {(['ALL','CORRECTIVE','PREVENTIVE'] as const).map(t => (
                <button key={t} onClick={() => setTypeFilter(t)}
                  className={cn('px-3 py-1.5 rounded-xl text-[10px] font-black uppercase border transition-all',
                    typeFilter===t
                      ? t==='CORRECTIVE' ? 'bg-rose-500/20 border-rose-500/30 text-rose-400'
                        : t==='PREVENTIVE' ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                        : 'bg-primary/20 border-primary/40 text-primary'
                      : 'bg-white/3 border-white/8 text-slate-500 hover:text-white hover:border-white/20')}>
                  {t==='ALL'?'Tous types':t==='CORRECTIVE'?'Correctives':'Préventives'}
                </button>
              ))}
              <span className="text-[9px] text-slate-500 ml-2">{filtered.length} action{filtered.length!==1?'s':''}</span>
            </div>
          </div>

          {/* Liste */}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-slate-600">
              <Flag className="w-8 h-8 mx-auto mb-3 opacity-30"/>
              <p className="text-sm font-bold uppercase tracking-widest">Aucune action trouvée</p>
            </div>
          )}

          <div className="space-y-2.5">
            {filtered.map(a => (
              <motion.div key={a.id} layout
                initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
                className={cn('rounded-2xl border transition-all',
                  a.statut==='CLOTUREE' ? 'border-emerald-500/15 bg-emerald-500/3 opacity-75'
                  : a.overdue           ? 'border-rose-500/25 bg-rose-500/5'
                                        : 'border-white/8 bg-white/3 hover:bg-white/5')}>
                <div className="p-4 flex items-start gap-3">

                  {/* Badge type */}
                  <span className={cn('px-2 py-0.5 rounded-full text-[8px] font-black uppercase border shrink-0 mt-0.5',
                    a.type==='CORRECTIVE' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20')}>
                    {a.type==='CORRECTIVE'?'CORR':'PRÉV'}
                  </span>

                  {/* Contenu */}
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-sm font-medium leading-snug',
                      a.statut==='CLOTUREE' ? 'text-slate-400 line-through' : 'text-white')}>
                      {a.description}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                      <span className="text-[9px] text-slate-500 flex items-center gap-1">
                        <User className="w-2.5 h-2.5"/>{a.responsable !== 'N/A' ? a.responsable : '—'}
                      </span>
                      {a.zone && a.zone !== 'N/A' && (
                        <span className="text-[9px] text-slate-500">{a.zone}{a.equipement?` · ${a.equipement}`:''}</span>
                      )}
                      {a.auditType && a.auditType !== 'N/A' && (
                        <span className="text-[9px] px-1.5 py-0.5 bg-white/5 rounded-full text-slate-500">{a.auditType}</span>
                      )}
                      {a.dateLimite && (
                        <span className={cn('text-[9px] flex items-center gap-1 font-bold',
                          a.overdue ? 'text-rose-400' : a.statut==='CLOTUREE' ? 'text-slate-600' : 'text-slate-400')}>
                          <Clock className="w-2.5 h-2.5"/>
                          {a.overdue && a.statut!=='CLOTUREE' ? '⚠ ' : ''}{a.dateLimite}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions droite */}
                  <div className="flex items-center gap-2 shrink-0">

                    {/* Badge statut */}
                    <span className={cn('px-2.5 py-1 rounded-xl text-[9px] font-black border', statutStyle(a.statut))}>
                      {a.statut==='OUVERTE'?'Ouverte':a.statut==='EN_COURS'?'En cours':'Clôturée'}
                    </span>

                    {/* ── BOUTON AFFECTER ── */}
                    <button
                      onClick={() => setAssignTarget(a)}
                      title="Affecter / Modifier"
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 border border-white/10 text-slate-300 hover:text-primary hover:border-primary/40 rounded-xl text-[9px] font-bold uppercase transition-all">
                      <User className="w-3 h-3"/>
                      {a.responsable && a.responsable !== 'N/A' ? a.responsable.split(' ')[0] : 'Affecter'}
                    </button>

                    {/* ── BOUTONS STATUT ── */}
                    {updatingId === a.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-primary"/>
                    ) : (
                      <div className="flex items-center gap-1">
                        {a.statut === 'OUVERTE' && (
                          <button onClick={() => changeStatut(a.id, 'EN_COURS')} title="Démarrer → En cours"
                            className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 hover:bg-amber-500/25 transition-all">
                            <Play className="w-3 h-3"/>
                          </button>
                        )}
                        {a.statut === 'EN_COURS' && (<>
                          <button onClick={() => changeStatut(a.id, 'OUVERTE')} title="Repasser Ouvert"
                            className="p-1.5 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 hover:bg-sky-500/25 transition-all">
                            <RotateCcw className="w-3 h-3"/>
                          </button>
                          <button onClick={() => changeStatut(a.id, 'CLOTUREE')} title="Clôturer ✓"
                            className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/25 transition-all">
                            <CheckCircle2 className="w-3 h-3"/>
                          </button>
                        </>)}
                        {a.statut === 'CLOTUREE' && (
                          <button onClick={() => changeStatut(a.id, 'OUVERTE')} title="Réouvrir"
                            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all">
                            <RotateCcw className="w-3 h-3"/>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ══ SSH ══ */}
      {activeSection === 'ssh' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label:'Critères SSH', value:data.criteresSshTotal, color:'text-violet-400' },
              { label:'Exécutés',     value:data.sshExecutesTotal, color:'text-emerald-400' },
              { label:'Couverture',   value:`${sshPctGlobal}%`,    color:sshPctGlobal>=80?'text-emerald-400':'text-amber-400' },
            ].map((k,i) => (
              <div key={i} className="bg-violet-500/5 border border-violet-500/15 rounded-2xl p-4 text-center">
                <div className={cn('text-2xl font-black', k.color)}>{k.value}</div>
                <div className="text-[9px] text-slate-500 font-bold uppercase">{k.label}</div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {data.auditeurs.filter(a => a.criteresSsh > 0).map(a => {
              const pct = Math.round((a.sshExecutes / a.criteresSsh) * 100);
              return (
                <div key={a.id} className="bg-white/3 border border-white/8 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-[9px] font-black flex items-center justify-center">{a.name.slice(0,2).toUpperCase()}</div>
                      <span className="text-sm font-bold text-white">{a.name}</span>
                    </div>
                    <span className={cn('text-xs font-black', pct>=80?'text-emerald-400':pct>=50?'text-amber-400':'text-rose-400')}>{pct}%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full transition-all', pct>=80?'bg-emerald-500':pct>=50?'bg-amber-500':'bg-rose-500')} style={{ width:`${pct}%` }}/>
                  </div>
                  <div className="flex justify-between mt-1.5 text-[8px] text-slate-600">
                    <span className="flex items-center gap-1 text-violet-400"><Terminal className="w-2.5 h-2.5"/>{a.sshExecutes} exécutés</span>
                    <span>{a.criteresSsh - a.sshExecutes} restants</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-600 text-center pt-2">Historique détaillé disponible dans chaque audit — section SSH Sessions</p>
        </div>
      )}

      {/* ── Modal nouvelle action ── */}
      {modalAction !== null && (
        <ModalAction
          auditeurs={data.auditeurs}
          defaultAuditeurId={modalAction > 0 ? modalAction : undefined}
          onClose={() => setModalAction(null)}
          onCreated={() => { handleRefresh(); }}
        />
      )}

      {/* ── Modal affectation — VRAI COMPOSANT React ── */}
      <AnimatePresence>
        {assignTarget && (
          <AssignModal
            key={assignTarget.id}
            action={assignTarget}
            users={users}
            onClose={() => setAssignTarget(null)}
            onSaved={(updated) => {
              handleAssignSaved(assignTarget.id, updated);
              setAssignTarget(null);
            }}
          />
        )}
      </AnimatePresence>

    </div>
  );
};

