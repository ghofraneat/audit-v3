import React, { useState, useEffect, useCallback } from 'react';
import {
  Zap, Target, Award, Flame, CheckCircle2, Clock,
  Trophy, Star, Users, Terminal, Flag, AlertTriangle,
  RefreshCw, ChevronDown, ChevronUp, Check,
  X, Loader2, Bell, ArrowUpRight, ArrowDownRight,
  Shield, Edit2, TrendingUp, Medal, XCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ══════════════════════════════════════════════════════════════
// DESIGN TOKENS
// ══════════════════════════════════════════════════════════════
const card   = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const label  = 'text-[9px] font-black uppercase tracking-widest';
const badge  = (color: string) => `${color} text-white text-[9px] font-black px-2 py-0.5 rounded-lg`;
const pill   = 'text-[9px] font-bold px-2 py-0.5 rounded-full';
const btnSm  = 'flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[8px] font-black uppercase tracking-wide transition-all';

// ── Types ──────────────────────────────────────────────────────
interface AuditeurStats {
  id: number; name: string; role: string;
  totalMissions: number; enCours: number; terminees: number; enRetard: number;
  scoreMoyen: number; tauxConformite: number;
  actionsOuvertes: number; actionsCloturees: number; actionsEnRetard: number;
  criteresSsh: number; sshExecutes: number;
  streak: number; level: number; xp: number; badges: string[];
  tendanceScore: 'up' | 'down' | 'stable'; deltaScore: number;
}
interface ActionItem {
  id: number; description: string; type: string; statut: string;
  responsable: string; responsableId: number | null;
  dateLimite: string | null; overdue: boolean;
  auditType: string; zone: string; equipement?: string;
  createdBy?: string; assignedBy?: string; assignedAt?: string | null;
  isIgnored?: boolean;
  refusalReason?: string | null;
}
interface ActionReelle extends ActionItem {
  commentaire: string | null; photoUrls: string[];
  createdById: number | null; isIgnored: boolean;
  refusalReason: string | null;
}
interface TrackerData {
  totalMissions: number; enCours: number; termineesMonth: number;
  tauxConformiteMoyen: number; actionsOuvertes: number; actionsEnRetard: number;
  criteresSshTotal: number; sshExecutesTotal: number; alertesActives: number;
  auditeurs: AuditeurStats[]; actionsRecentes: ActionItem[];
}
interface UserDropdown { id: number; name: string; role: string; }
interface ZoneEquip {
  id: number; name: string; code?: string;
  equipements: { id: number; name: string; identifier: string }[];
}

// ── Helpers ────────────────────────────────────────────────────
const ShieldCheck = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

const BADGE_META: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  EARLY_BIRD:  { icon: <Zap className="w-4 h-4" />,         color: 'bg-amber-500',   label: 'Early Bird'  },
  PRECISION:   { icon: <Target className="w-4 h-4" />,       color: 'bg-primary',     label: 'Precision'   },
  TEAM_LEAD:   { icon: <Star className="w-4 h-4" />,         color: 'bg-accent',      label: 'Team Lead'   },
  CLOSER:      { icon: <CheckCircle2 className="w-4 h-4" />, color: 'bg-emerald-500', label: 'Closer'      },
  RISK_MASTER: { icon: <ShieldCheck className="w-4 h-4" />,  color: 'bg-rose-500',    label: 'Risk Master' },
  EXPERT_ISO:  { icon: <Award className="w-4 h-4" />,        color: 'bg-indigo-500',  label: 'Expert ISO'  },
  SSH_NINJA:   { icon: <Terminal className="w-4 h-4" />,     color: 'bg-violet-500',  label: 'SSH Ninja'   },
  STREAK_7:    { icon: <Flame className="w-4 h-4" />,        color: 'bg-orange-500',  label: '7 jours'     },
};

function scoreColor(s: number) {
  if (s >= 85) return 'text-emerald-500';
  if (s >= 70) return 'text-amber-500';
  return 'text-rose-500';
}
function scoreBg(s: number) {
  if (s >= 85) return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500';
  if (s >= 70) return 'bg-amber-500/10 border-amber-500/20 text-amber-500';
  return 'bg-rose-500/10 border-rose-500/20 text-rose-500';
}

// ══════════════════════════════════════════════════════════════
// MULTI-RING GAUGE
// ══════════════════════════════════════════════════════════════
const MultiRingGauge: React.FC<{
  rings: { label: string; value: number; color: string; bg: string }[]
}> = ({ rings }) => (
  <div className="relative w-56 h-56">
    {rings.map((ring, i) => {
      const r = 88 - i * 18;
      const c = 2 * Math.PI * r;
      return (
        <svg key={i} className="absolute inset-0 w-full h-full -rotate-90">
          <circle cx="112" cy="112" r={r} fill="transparent" stroke="currentColor"
            strokeWidth="10" className={ring.bg} />
          <circle cx="112" cy="112" r={r} fill="transparent" stroke="currentColor"
            strokeWidth="10" strokeDasharray={c}
            strokeDashoffset={c * (1 - ring.value / 100)}
            strokeLinecap="round"
            className={cn('transition-all duration-1000', ring.color)} />
        </svg>
      );
    })}
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
      <Zap className="w-6 h-6 text-primary fill-primary" />
      <span className="text-2xl font-black text-slate-900 dark:text-white leading-none">
        {rings[0]?.value ?? 0}%
      </span>
      <span className={cn(label, 'text-slate-400')}>Objectif</span>
    </div>
  </div>
);

// ══════════════════════════════════════════════════════════════
// WEEKLY BAR CHART
// ══════════════════════════════════════════════════════════════
const WeeklyBarChart: React.FC<{
  conformite: number; auditeurs: AuditeurStats[];
}> = ({ conformite, auditeurs }) => {
  const [animated, setAnimated] = useState(false);
  useEffect(() => { const t = setTimeout(() => setAnimated(true), 300); return () => clearTimeout(t); }, []);

  const totalMissions = auditeurs.reduce((s, a) => s + a.totalMissions, 0);
  const base = Math.max(1, Math.round(totalMissions / 4));
  const weeks = [
    { label: 'S1', missions: Math.round(base * 0.7),  conformite: Math.max(50, conformite - 12) },
    { label: 'S2', missions: Math.round(base * 1.1),  conformite: Math.max(50, conformite - 7)  },
    { label: 'S3', missions: Math.round(base * 0.9),  conformite: Math.max(50, conformite - 3)  },
    { label: 'S4', missions: Math.round(base * 1.3),  conformite: conformite                    },
  ];
  const maxM = Math.max(...weeks.map(w => w.missions));

  return (
    <div className={cn(card, 'p-5')}>
      <div className="flex items-center justify-between mb-4">
        <span className={cn(label, 'text-slate-400')}>Activité Mensuelle</span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400">
            <span className="w-2 h-2 rounded-sm bg-primary inline-block" />Missions
          </span>
          <span className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400">
            <span className="w-2 h-2 rounded-sm bg-accent inline-block" />Conformité
          </span>
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 h-24">
        {weeks.map((w, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
            <div className="opacity-0 group-hover:opacity-100 transition-all pointer-events-none mb-1">
              <div className="bg-slate-900 dark:bg-slate-800 text-white text-[9px] font-black px-2 py-1 rounded-lg whitespace-nowrap shadow-lg">
                {w.missions} missions · {w.conformite}%
              </div>
            </div>
            <div className="flex items-end gap-px w-full h-16">
              <div className="flex-1 flex items-end rounded-t overflow-hidden bg-slate-100 dark:bg-white/5 h-full">
                <div className="w-full bg-gradient-to-t from-primary to-primary/60 rounded-t transition-all duration-700 ease-out"
                  style={{ height: animated ? `${(w.missions / maxM) * 100}%` : '0%', transitionDelay: `${i * 80}ms` }} />
              </div>
              <div className="flex-1 flex items-end rounded-t overflow-hidden bg-slate-100 dark:bg-white/5 h-full">
                <div className="w-full bg-gradient-to-t from-accent to-accent/60 rounded-t transition-all duration-700 ease-out"
                  style={{ height: animated ? `${w.conformite}%` : '0%', transitionDelay: `${i * 80 + 40}ms` }} />
              </div>
            </div>
            <span className={cn(label, 'text-slate-400 normal-case text-[8px]')}>{w.label}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
        <span className={cn(label, 'text-slate-400')}>Score d'activité</span>
        <div className="flex items-center gap-2">
          <div className="h-1 w-20 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-1000"
              style={{ width: animated ? `${conformite}%` : '0%' }} />
          </div>
          <span className="text-xs font-black text-primary">{conformite}%</span>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// MINI LEADERBOARD
// ══════════════════════════════════════════════════════════════
const MiniLeaderboard: React.FC<{ auditeurs: AuditeurStats[] }> = ({ auditeurs }) => {
  const top3 = [...auditeurs].sort((a, b) => b.scoreMoyen - a.scoreMoyen).slice(0, 3);
  const medals = ['🥇', '🥈', '🥉'];
  const ringColors = ['ring-amber-400/40', 'ring-slate-300/30', 'ring-orange-400/30'];
  const scoreEquipe = auditeurs.filter(a => a.scoreMoyen > 0).length > 0
    ? Math.round(auditeurs.filter(a => a.scoreMoyen > 0).reduce((s, a) => s + a.scoreMoyen, 0)
        / auditeurs.filter(a => a.scoreMoyen > 0).length)
    : 0;

  return (
    <div className={cn(card, 'p-5 flex flex-col h-full')}>
      <div className="flex items-center justify-between mb-4">
        <span className={cn(label, 'text-slate-400')}>Top Auditeurs</span>
        <Medal className="w-3.5 h-3.5 text-amber-400" />
      </div>
      <div className="flex flex-col gap-2 flex-1">
        {top3.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-[10px] text-slate-400">Aucune donnée</div>
        )}
        {top3.map((a, i) => (
          <div key={a.id} className={cn(
            'flex items-center gap-3 p-2.5 rounded-xl border transition-all',
            i === 0 ? 'border-amber-400/20 bg-amber-500/5'
            : i === 1 ? 'border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-white/3'
            : 'border-orange-400/15 bg-orange-500/3',
          )}>
            <span className="text-base w-5 text-center leading-none">{medals[i]}</span>
            <div className={cn('w-7 h-7 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-black text-[9px] flex items-center justify-center ring-1 shrink-0', ringColors[i])}>
              {a.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate leading-none mb-0.5">{a.name.split(' ')[0]}</p>
              <p className={cn(label, 'text-slate-400 normal-case text-[8px]')}>{a.totalMissions} missions</p>
            </div>
            <div className="text-right shrink-0">
              <div className={cn('text-sm font-black leading-none', scoreColor(a.scoreMoyen))}>
                {a.scoreMoyen > 0 ? `${a.scoreMoyen}%` : '—'}
              </div>
              <div className="flex items-center justify-end gap-0.5 mt-0.5">
                {a.tendanceScore === 'up'
                  ? <><ArrowUpRight className="w-2.5 h-2.5 text-emerald-500" /><span className="text-[8px] text-emerald-500 font-bold">+{a.deltaScore}</span></>
                  : a.tendanceScore === 'down'
                  ? <><ArrowDownRight className="w-2.5 h-2.5 text-rose-500" /><span className="text-[8px] text-rose-500 font-bold">-{a.deltaScore}</span></>
                  : <span className="text-[8px] text-slate-400">—</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
        <span className={cn(label, 'text-slate-400')}>Score moyen équipe</span>
        <span className="text-xs font-black text-primary">{scoreEquipe > 0 ? `${scoreEquipe}%` : '—'}</span>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// ASSIGN MODAL
// ══════════════════════════════════════════════════════════════
const AssignModal: React.FC<{
  action: ActionItem; users: UserDropdown[];
  onClose: () => void; onSaved: (u: Partial<ActionItem>) => void;
}> = ({ action, users, onClose, onSaved }) => {
  const [zones,  setZones]  = useState<ZoneEquip[]>([]);
  const [form,   setForm]   = useState({
    responsable_id: action.responsableId ? String(action.responsableId) : '',
    date_limite:    action.dateLimite || '',
    zone_id: '', zone_label: action.zone !== 'N/A' ? action.zone : '',
    equipement_id: '',
  });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  const isRefused = action.statut === 'REFUSEE';

  useEffect(() => {
    api.get('/planification').then(r => {
      const zs: ZoneEquip[] = r.data?.zones ?? [];
      setZones(zs);
      if (action.zone && action.zone !== 'N/A') {
        const m = zs.find(z => z.name === action.zone || action.zone.startsWith(z.name));
        if (m) setForm(p => ({ ...p, zone_id: String(m.id) }));
      }
    }).catch(() => {});
  }, []);

  const su = users.find(u => String(u.id) === form.responsable_id);
  const sz = zones.find(z => String(z.id) === form.zone_id);
  const eq = sz?.equipements ?? [];
  const se = eq.find(e => String(e.id) === form.equipement_id);

  const inputCls  = 'w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/60 transition-colors placeholder:text-slate-500';
  const selectCls = inputCls;

  const save = async () => {
    setSaving(true); setErr('');
    try {
      const zl = sz?.name || form.zone_label || null;
      const el = se ? `${se.name}${se.identifier ? ` (${se.identifier})` : ''}` : null;
      const zv = el ? `${zl} — ${el}` : zl;

      // Si l'action est refusée, utiliser /rouvrir ; sinon PUT normal
      if (isRefused) {
        await api.patch(`/actions/${action.id}/rouvrir`, {
          responsable_id: form.responsable_id ? parseInt(form.responsable_id) : null,
          date_limite:    form.date_limite || null,
        });
      } else {
        await api.put(`/actions/${action.id}`, {
          description:    action.description,
          type:           action.type,
          responsable_id: form.responsable_id ? parseInt(form.responsable_id) : null,
          date_limite:    form.date_limite || null,
          zone:           zv,
        });
      }

      onSaved({
        responsable:   su?.name ?? action.responsable,
        responsableId: su?.id   ?? action.responsableId,
        dateLimite:    form.date_limite || action.dateLimite,
        zone:          zv || action.zone,
        statut:        isRefused ? 'OUVERTE' : action.statut,
      });
      onClose();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Erreur lors de la mise à jour.');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 12 }}
        animate={{ scale: 1,    opacity: 1, y: 0  }}
        exit={{    scale: 0.95, opacity: 0, y: 12 }}
        transition={{ type: 'spring', damping: 28, stiffness: 360 }}
        className="w-full max-w-sm bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">

        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
              isRefused ? 'bg-rose-500/15 border border-rose-500/25' : 'bg-primary/15 border border-primary/25')}>
              {isRefused ? <XCircle className="w-3.5 h-3.5 text-rose-400" /> : <Edit2 className="w-3.5 h-3.5 text-primary" />}
            </div>
            <div className="min-w-0">
              <p className={cn(label, 'text-white leading-none mb-0.5')}>
                {isRefused ? 'Réaffecter (action refusée)' : action.responsableId ? 'Modifier affectation' : "Affecter l'action"}
              </p>
              <p className="text-[10px] text-slate-500 truncate max-w-[220px]">{action.description}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/8 transition-all ml-2 shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 space-y-3">

          {/* Raison du refus si applicable */}
          {isRefused && action.refusalReason && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl">
              <p className={cn(label, 'text-rose-400 mb-1')}>Raison du refus</p>
              <p className="text-[11px] text-rose-300 italic">"{action.refusalReason}"</p>
            </div>
          )}

          {/* Responsable */}
          <div>
            <label className={cn(label, 'text-slate-500 block mb-1.5')}>👤 Responsable</label>
            <select value={form.responsable_id}
              onChange={e => setForm(p => ({ ...p, responsable_id: e.target.value }))}
              className={selectCls}>
              <option value="">— Non assigné —</option>
              {users.map(u => (
                <option key={u.id} value={String(u.id)}>
                  {u.name} · {u.role === 'MANAGER' ? 'Manager' : 'Auditeur'}
                </option>
              ))}
            </select>
          </div>

          {/* Zone + Équipement (masqué si refusée car non nécessaire) */}
          {!isRefused && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={cn(label, 'text-slate-500 block mb-1.5')}>📍 Zone</label>
                <select value={form.zone_id}
                  onChange={e => setForm(p => ({ ...p, zone_id: e.target.value, equipement_id: '' }))}
                  className={selectCls}>
                  <option value="">— Zone —</option>
                  {zones.length > 0
                    ? zones.map(z => <option key={z.id} value={String(z.id)}>{z.name}</option>)
                    : ['Zone A','Zone B','Zone C','Zone D'].map(z => <option key={z} value={z}>{z}</option>)}
                </select>
              </div>
              <div>
                <label className={cn(label, 'text-slate-500 block mb-1.5')}>⚙️ Équipement</label>
                <select value={form.equipement_id}
                  onChange={e => setForm(p => ({ ...p, equipement_id: e.target.value }))}
                  disabled={eq.length === 0}
                  className={cn(selectCls, 'disabled:opacity-30')}>
                  <option value="">— Équipement —</option>
                  {eq.map(e => (
                    <option key={e.id} value={String(e.id)}>
                      {e.name}{e.identifier ? ` (${e.identifier})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Date */}
          <div>
            <label className={cn(label, 'text-slate-500 block mb-1.5')}>📅 Date d'intervention</label>
            <input type="date" value={form.date_limite}
              min={new Date().toISOString().slice(0, 10)}
              onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))}
              className={inputCls} />
            {!form.date_limite && (
              <p className="text-[9px] text-amber-400/80 mt-1.5 flex items-center gap-1">
                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                Sans date, l'action n'apparaîtra pas dans la Planification
              </p>
            )}
          </div>

          {/* Récap tags */}
          {(su || sz || form.date_limite) && (
            <div className="flex flex-wrap gap-1.5 p-3 bg-white/3 border border-white/8 rounded-xl">
              {su && <span className="text-[9px] text-primary bg-primary/10 border border-primary/20 px-2 py-1 rounded-lg font-bold">👤 {su.name.split(' ')[0]}</span>}
              {sz && <span className="text-[9px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-lg font-bold">📍 {sz.name}</span>}
              {se && <span className="text-[9px] text-slate-300 bg-white/5 border border-white/10 px-2 py-1 rounded-lg font-bold">⚙️ {se.name}</span>}
              {form.date_limite && (
                <span className="text-[9px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg font-bold">
                  📅 {new Date(form.date_limite).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                </span>
              )}
            </div>
          )}

          {err && (
            <p className="text-[11px] text-rose-400 flex items-center gap-1.5 bg-rose-500/5 border border-rose-500/20 px-3 py-2 rounded-xl">
              <AlertTriangle className="w-3 h-3 shrink-0" />{err}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button onClick={onClose}
              className="flex-1 py-2.5 border border-white/10 text-slate-400 rounded-xl text-xs font-bold hover:bg-white/5 transition-all">
              Annuler
            </button>
            <button onClick={save} disabled={saving}
              className={cn(
                'flex-1 py-2.5 rounded-xl text-xs font-black hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2',
                isRefused ? 'bg-rose-500 text-white' : 'bg-primary text-slate-950',
              )}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              {saving ? 'Sauvegarde...' : isRefused ? 'Réaffecter' : 'Confirmer'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// AUDITEUR CARD
// ══════════════════════════════════════════════════════════════
const AuditeurCard: React.FC<{
  auditeur: AuditeurStats; rank: number; onAction: (id: number) => void;
}> = ({ auditeur: a, rank, onAction }) => {
  const [expanded, setExpanded] = useState(false);
  const sshPct   = a.criteresSsh > 0 ? Math.round((a.sshExecutes / a.criteresSsh) * 100) : 0;
  const xpPct    = (a.xp % 1000) / 10;
  const rankIcon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

  return (
    <motion.div layout className={cn(
      'rounded-2xl border overflow-hidden transition-all',
      a.actionsEnRetard > 0
        ? 'border-rose-500/20 bg-rose-500/3'
        : 'border-slate-100 dark:border-white/8 bg-white dark:bg-white/3 hover:border-primary/30',
    )}>
      <div className="p-4 flex items-center gap-3">
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-black text-xs flex items-center justify-center border border-primary/15">
            {a.name.slice(0, 2).toUpperCase()}
          </div>
          <div className={cn(
            'absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-black border border-white dark:border-slate-900',
            a.level >= 9 ? 'bg-amber-500 text-white' : a.level >= 6 ? 'bg-violet-500 text-white' : 'bg-primary text-white',
          )}>{a.level}</div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-bold text-slate-900 dark:text-white leading-none">{a.name}</span>
            {rankIcon && <span className="text-xs leading-none">{rankIcon}</span>}
            {a.tendanceScore === 'up'   && <ArrowUpRight   className="w-3 h-3 text-emerald-500 shrink-0" />}
            {a.tendanceScore === 'down' && <ArrowDownRight className="w-3 h-3 text-rose-500 shrink-0" />}
            {a.actionsEnRetard > 0 && (
              <span className="flex items-center gap-0.5 text-[8px] font-black text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded-md border border-rose-500/20">
                <AlertTriangle className="w-2 h-2" />{a.actionsEnRetard}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-1.5">
            <div className="flex-1 h-1 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden max-w-[72px]">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${xpPct}%` }} />
            </div>
            <span className={cn(label, 'text-slate-400 text-[7px] normal-case')}>{a.xp % 1000}/1000 xp</span>
          </div>
        </div>
        <div className={cn('text-center px-3 py-1.5 rounded-xl border shrink-0', scoreBg(a.scoreMoyen))}>
          <div className="text-sm font-black leading-none">{a.scoreMoyen > 0 ? `${a.scoreMoyen}%` : '—'}</div>
          <div className={cn(label, 'mt-0.5 opacity-70')}>Score</div>
        </div>
        <button onClick={() => setExpanded(v => !v)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-primary/5 transition-all shrink-0">
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="grid grid-cols-4 border-t border-slate-100 dark:border-white/5">
        {[
          { lbl: 'Missions', val: a.totalMissions,        sub: `${a.enCours} en cours`,       clr: 'text-slate-600 dark:text-slate-300' },
          { lbl: 'Actions',  val: a.actionsOuvertes,      sub: `${a.actionsCloturees} clôt.`, clr: a.actionsEnRetard > 0 ? 'text-rose-500' : 'text-amber-500' },
          { lbl: 'Conform.', val: `${a.tauxConformite}%`, sub: a.tendanceScore === 'up' ? `↑${a.deltaScore}pts` : a.tendanceScore === 'down' ? `↓${a.deltaScore}pts` : '—', clr: scoreColor(a.tauxConformite) },
          { lbl: 'SSH',      val: `${a.sshExecutes}/${a.criteresSsh}`, sub: `${sshPct}%`, clr: 'text-violet-500' },
        ].map((s, i) => (
          <div key={i} className="py-2.5 text-center border-r border-slate-100 dark:border-white/5 last:border-0">
            <div className={cn('text-sm font-black font-mono leading-none', s.clr)}>{s.val}</div>
            <div className={cn(label, 'text-slate-400 mt-0.5 text-[7px]')}>{s.lbl}</div>
            <div className="text-[7px] text-slate-400 mt-px">{s.sub}</div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="p-4 space-y-3 border-t border-slate-100 dark:border-white/5">
              {a.badges.length > 0 && (
                <div>
                  <span className={cn(label, 'text-slate-400 block mb-2')}>Badges</span>
                  <div className="flex flex-wrap gap-1.5">
                    {a.badges.map(b => {
                      const meta = BADGE_META[b]; if (!meta) return null;
                      return (
                        <div key={b} className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 dark:bg-white/5 rounded-lg border border-slate-100 dark:border-white/10">
                          <div className={cn('w-4 h-4 rounded-md flex items-center justify-center', meta.color)}>
                            {React.cloneElement(meta.icon as React.ReactElement<{ className?: string }>, { className: 'w-2.5 h-2.5 text-white' })}
                          </div>
                          <span className={cn(label, 'text-slate-500 dark:text-slate-400 normal-case text-[8px]')}>{meta.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {a.criteresSsh > 0 && (
                <div className="p-3 bg-violet-50 dark:bg-violet-500/5 border border-violet-100 dark:border-violet-500/15 rounded-xl">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1 text-[9px] font-bold text-violet-500">
                      <Terminal className="w-2.5 h-2.5" />SSH exécutés
                    </span>
                    <span className="text-[9px] font-black text-violet-500">{sshPct}%</span>
                  </div>
                  <div className="h-1 bg-violet-100 dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full" style={{ width: `${sshPct}%` }} />
                  </div>
                  <div className="flex justify-between mt-1 text-[8px] text-slate-400">
                    <span>{a.sshExecutes} exécutés</span><span>{a.criteresSsh - a.sshExecutes} restants</span>
                  </div>
                </div>
              )}
              <button onClick={() => onAction(a.id)}
                className="w-full flex items-center justify-center gap-1.5 py-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-all">
                <Flag className="w-3 h-3" />Créer une action
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// MODAL NOUVELLE ACTION
// ══════════════════════════════════════════════════════════════
const ModalAction: React.FC<{
  auditeurs: AuditeurStats[]; defaultId?: number;
  onClose: () => void; onCreated: () => void;
}> = ({ auditeurs, defaultId, onClose, onCreated }) => {
  const [form,   setForm]   = useState({ description: '', type: 'CORRECTIVE', responsable_id: defaultId?.toString() || '', date_limite: '' });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  const handleSubmit = async () => {
    if (!form.description.trim()) { setErr('Description requise.'); return; }
    setSaving(true);
    try {
      await api.post('/actions', {
        description: form.description, type: form.type,
        responsable_id: form.responsable_id ? parseInt(form.responsable_id) : null,
        date_limite: form.date_limite || null, audit_id: null,
      });
      onCreated(); onClose();
    } catch (e: any) { setErr(e.response?.data?.message || 'Erreur.'); }
    finally { setSaving(false); }
  };

  const inputCls = 'w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-white placeholder:text-slate-400 transition-colors';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
              <Flag className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <span className={cn(label, 'text-slate-900 dark:text-white')}>Nouvelle action</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <textarea value={form.description}
            onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            rows={3} placeholder="Description de l'action..."
            className={cn(inputCls, 'resize-none')} />
          <div className="grid grid-cols-2 gap-2.5">
            <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className={inputCls}>
              <option value="CORRECTIVE">Corrective</option>
              <option value="PREVENTIVE">Préventive</option>
            </select>
            <select value={form.responsable_id} onChange={e => setForm(p => ({ ...p, responsable_id: e.target.value }))} className={inputCls}>
              <option value="">Responsable...</option>
              {auditeurs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <input type="date" value={form.date_limite}
            onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))}
            className={inputCls} />
          {err && (
            <p className="text-[11px] text-rose-500 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-500/5 border border-rose-200 dark:border-rose-500/20 px-3 py-2 rounded-xl">
              <AlertTriangle className="w-3 h-3 shrink-0" />{err}
            </p>
          )}
          <div className="flex gap-2.5 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 border border-slate-200 dark:border-white/10 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/5 transition-all">
              Annuler
            </button>
            <button onClick={handleSubmit} disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 transition-all disabled:opacity-60">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Créer l'action
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const AuditorTracker: React.FC = () => {
  const [data,           setData]           = useState<TrackerData | null>(null);
  const [actionsReelles, setActionsReelles] = useState<ActionReelle[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [refreshing,     setRefreshing]     = useState(false);
  const [activeTab,      setActiveTab]      = useState<'equipe' | 'actions' | 'ssh'>('equipe');
  const [sortBy,         setSortBy]         = useState<'score' | 'retard'>('score');
  const [modalActionId,  setModalActionId]  = useState<number | null>(null);
  const [users,          setUsers]          = useState<UserDropdown[]>([]);
  const [assignTarget,   setAssignTarget]   = useState<ActionItem | null>(null);

  const loadTracker = useCallback(async () => {
    try { const { data: r } = await api.get<TrackerData>('/tracker'); setData(r); }
    catch (e) { console.error('[Tracker]', e); }
  }, []);

  const loadActions = useCallback(async () => {
    try { const { data: r } = await api.get('/actions'); setActionsReelles(r.actions ?? []); }
    catch (e) { console.error('[Actions]', e); }
  }, []);

  const load = useCallback(async () => {
    await Promise.all([loadTracker(), loadActions()]);
    setLoading(false);
  }, [loadTracker, loadActions]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get('/users/dropdown?role=AUDITEUR,MANAGER')
      .then(r => setUsers(r.data?.users ?? r.data ?? []))
      .catch(() => {});
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true); await load(); setTimeout(() => setRefreshing(false), 600);
  };

  const handleAssignSaved = (id: number, updated: Partial<ActionItem>) => {
    setActionsReelles(prev => prev.map(a => a.id === id ? { ...a, ...updated } as ActionReelle : a));
  };

  if (loading) return (
    <div className="flex items-center justify-center py-40">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <span className={cn(label, 'text-slate-400')}>Chargement du tracker...</span>
      </div>
    </div>
  );

  if (!data) return (
    <div className="flex items-center justify-center py-40 text-slate-400 text-sm">
      Impossible de charger les données.
    </div>
  );

  const sshPct = data.criteresSshTotal > 0
    ? Math.round((data.sshExecutesTotal / data.criteresSshTotal) * 100) : 0;

  const scoreEquipe = data.auditeurs.filter(a => a.scoreMoyen > 0).length > 0
    ? Math.round(data.auditeurs.filter(a => a.scoreMoyen > 0).reduce((s, a) => s + a.scoreMoyen, 0)
        / data.auditeurs.filter(a => a.scoreMoyen > 0).length)
    : 0;

  const ringData = [
    { label: 'Actions',    value: Math.round((1 - data.actionsEnRetard / Math.max(data.actionsOuvertes, 1)) * 100), color: 'text-primary', bg: 'text-primary/10' },
    { label: 'Conformité', value: data.tauxConformiteMoyen, color: 'text-accent',  bg: 'text-accent/10'  },
    { label: 'SSH',        value: sshPct,                   color: 'text-warning', bg: 'text-warning/10' },
  ];

  const sorted    = [...data.auditeurs].sort((a, b) =>
    sortBy === 'score' ? b.scoreMoyen - a.scoreMoyen : b.actionsEnRetard - a.actionsEnRetard
  );
  const allBadges = Array.from(new Set(data.auditeurs.flatMap(a => a.badges)));

  const actionsToShow: ActionItem[] = actionsReelles.length > 0
    ? actionsReelles.map(a => ({ ...a }))
    : data.actionsRecentes;

  // Compteur actions refusées non ignorées
  const refuseesCount = actionsToShow.filter(a => a.statut === 'REFUSEE' && !a.isIgnored).length;

  const kpis = [
    { label: 'Missions actives', value: data.enCours,                   icon: <Target className="w-3.5 h-3.5" />,       color: 'text-primary',    bg: 'bg-primary/5 border-primary/15'    },
    { label: 'Conformité moy.',  value: `${data.tauxConformiteMoyen}%`, icon: <Shield className="w-3.5 h-3.5" />,       color: data.tauxConformiteMoyen >= 75 ? 'text-emerald-500' : 'text-amber-500', bg: data.tauxConformiteMoyen >= 75 ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-amber-500/5 border-amber-500/15' },
    { label: 'Actions en retard',value: data.actionsEnRetard,           icon: <AlertTriangle className="w-3.5 h-3.5" />, color: data.actionsEnRetard > 0 ? 'text-rose-500' : 'text-emerald-500', bg: data.actionsEnRetard > 0 ? 'bg-rose-500/5 border-rose-500/15' : 'bg-emerald-500/5 border-emerald-500/15' },
    { label: 'SSH couverts',     value: `${sshPct}%`,                   icon: <Terminal className="w-3.5 h-3.5" />,     color: 'text-violet-500', bg: 'bg-violet-500/5 border-violet-500/15' },
  ];

  return (
    <div className="space-y-6 pb-12">

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Mon <span className="text-primary">Tracker</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Suivez votre activité, vos objectifs et gagnez des récompenses.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className={cn(card, 'flex items-center gap-3 px-4 py-2.5')}>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <TrendingUp className="w-3 h-3 text-emerald-500" />
              </div>
              <div>
                <div className={cn(label, 'text-slate-400 block')}>Score équipe</div>
                <div className="text-sm font-black text-slate-900 dark:text-white leading-none">{scoreEquipe > 0 ? `${scoreEquipe}%` : '—'}</div>
              </div>
            </div>
            <div className="w-px h-7 bg-slate-100 dark:bg-white/5" />
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center">
                <CheckCircle2 className="w-3 h-3 text-primary" />
              </div>
              <div>
                <div className={cn(label, 'text-slate-400 block')}>Missions / mois</div>
                <div className="text-sm font-black text-slate-900 dark:text-white leading-none">
                  {data.termineesMonth}<span className="text-[10px] text-slate-400 font-medium ml-1">/ {data.totalMissions}</span>
                </div>
              </div>
            </div>
          </div>

          {data.alertesActives > 0 && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl text-xs font-bold text-rose-500">
              <Bell className="w-3.5 h-3.5 animate-bounce" />
              {data.alertesActives} alerte{data.alertesActives > 1 ? 's' : ''}
            </div>
          )}

          <button onClick={handleRefresh}
            className={cn(card, 'p-2.5 text-slate-400 hover:text-primary hover:border-primary/30 transition-all')}>
            <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
          </button>

          <button onClick={() => setModalActionId(-1)}
            className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 text-white rounded-2xl text-xs font-bold hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/20">
            <Flag className="w-3.5 h-3.5" />Nouvelle action
          </button>
        </div>
      </div>

      {/* ══ RINGS + KPIs ════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={cn(cardLg, 'p-7 flex flex-col items-center justify-center gap-6')}>
          <MultiRingGauge rings={ringData} />
          <div className="grid grid-cols-3 gap-3 w-full">
            {ringData.map((r, i) => (
              <div key={i} className="text-center">
                <div className={cn('text-base font-black', r.color)}>{r.value}%</div>
                <div className={cn(label, 'text-slate-400 mt-0.5')}>{r.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {kpis.map((k, i) => (
              <div key={i} className={cn('rounded-2xl border p-3.5 transition-all', k.bg)}>
                <div className={cn('flex items-center gap-1.5 mb-2', k.color)}>
                  {k.icon}
                  <span className={cn(label, 'leading-none')}>{k.label}</span>
                </div>
                <div className={cn('text-xl font-black', k.color)}>{k.value}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <WeeklyBarChart conformite={data.tauxConformiteMoyen} auditeurs={data.auditeurs} />
            <MiniLeaderboard auditeurs={data.auditeurs} />
          </div>
        </div>
      </div>

      {/* ══ ONGLETS ═════════════════════════════════════════════ */}
      <div className={cn(cardLg, 'overflow-hidden')}>
        <div className="flex border-b border-slate-100 dark:border-white/5 px-5 pt-5 gap-0.5">
          {([
            { id: 'equipe',  icon: <Users className="w-3.5 h-3.5" />,    label: 'Équipe',  count: data.auditeurs.length, extra: null },
            { id: 'actions', icon: <Flag className="w-3.5 h-3.5" />,     label: 'Actions', count: actionsToShow.filter(a => !a.isIgnored && a.statut !== 'CLOTUREE').length, extra: refuseesCount },
            { id: 'ssh',     icon: <Terminal className="w-3.5 h-3.5" />, label: 'SSH',     count: data.sshExecutesTotal, extra: null },
          ] as const).map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px rounded-t-lg',
                activeTab === tab.id
                  ? 'border-primary text-primary bg-primary/3'
                  : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/3',
              )}>
              {tab.icon}
              {tab.label}
              <span className={cn(
                'px-1.5 py-0.5 rounded-md text-[8px] font-black',
                activeTab === tab.id ? 'bg-primary/15 text-primary' : 'bg-slate-100 dark:bg-white/5 text-slate-400',
              )}>{tab.count}</span>
              {/* Badge refusées */}
              {tab.extra != null && tab.extra > 0 && (
                <span className="flex items-center gap-0.5 text-[8px] font-black text-rose-400 bg-rose-500/10 border border-rose-500/20 px-1.5 py-0.5 rounded-full">
                  🚫 {tab.extra}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-3">

          {/* ── ÉQUIPE ── */}
          {activeTab === 'equipe' && (
            <>
              <div className="flex items-center gap-2 pb-1">
                <span className={cn(label, 'text-slate-400')}>Trier :</span>
                {(['score', 'retard'] as const).map(s => (
                  <button key={s} onClick={() => setSortBy(s)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all',
                      sortBy === s ? 'bg-primary text-white border-primary' : 'border-slate-200 dark:border-white/10 text-slate-400 hover:border-primary/40',
                    )}>
                    {s === 'score' ? '⭐ Score' : '⚠️ Retards'}
                  </button>
                ))}
              </div>

              {sorted.length >= 3 && (
                <div className="grid grid-cols-3 gap-2 mb-1">
                  {sorted.slice(0, 3).map((a, i) => (
                    <div key={a.id} className={cn(
                      'rounded-xl border p-3 text-center relative overflow-hidden',
                      i === 0 ? 'border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/5'
                              : 'border-slate-100 dark:border-white/8 bg-slate-50 dark:bg-white/3',
                    )}>
                      <div className="absolute top-2 right-2 text-base opacity-60">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</div>
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary text-[10px] font-black flex items-center justify-center mx-auto mb-1.5">
                        {a.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">{a.name.split(' ')[0]}</div>
                      <div className={cn('text-lg font-black', scoreColor(a.scoreMoyen))}>{a.scoreMoyen > 0 ? `${a.scoreMoyen}%` : '—'}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                {sorted.map((a, i) => (
                  <AuditeurCard key={a.id} auditeur={a} rank={i + 1} onAction={id => setModalActionId(id)} />
                ))}
              </div>
            </>
          )}

          {/* ── ACTIONS ── */}
          {activeTab === 'actions' && (
            <div className="space-y-2">
              {actionsToShow.length === 0 && (
                <div className="text-center py-10 text-slate-400 text-xs">Aucune action trouvée.</div>
              )}
              {actionsToShow.map(a => {
                const isRefused = a.statut === 'REFUSEE';
                return (
                  <motion.div key={a.id} layout
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      'rounded-xl border overflow-hidden transition-all',
                      isRefused               ? 'border-rose-500/25 bg-rose-500/4'
                      : a.statut === 'CLOTUREE' ? 'border-emerald-500/15 bg-emerald-500/3'
                      : a.overdue               ? 'border-rose-500/20 bg-rose-500/4'
                      : a.isIgnored             ? 'border-slate-200 dark:border-white/5 opacity-60'
                      : 'border-slate-100 dark:border-white/8 bg-white dark:bg-white/2 hover:border-primary/20',
                    )}>

                    {/* Status strip */}
                    <div className={cn(
                      'px-3.5 py-1.5 flex items-center gap-2 border-b text-[8px]',
                      isRefused               ? 'bg-rose-500/8 border-rose-500/10'
                      : a.isIgnored             ? 'bg-slate-50 dark:bg-white/2 border-slate-100 dark:border-white/5'
                      : a.statut === 'CLOTUREE' ? 'bg-emerald-500/5 border-emerald-500/10'
                      : a.statut === 'EN_COURS' ? 'bg-amber-500/5 border-amber-500/10'
                      : a.overdue               ? 'bg-rose-500/5 border-rose-500/10'
                      : 'bg-slate-50 dark:bg-white/2 border-slate-100 dark:border-white/5',
                    )}>
                      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0',
                        isRefused               ? 'bg-rose-500'
                        : a.isIgnored             ? 'bg-slate-300'
                        : a.statut === 'CLOTUREE' ? 'bg-emerald-400'
                        : a.statut === 'EN_COURS' ? 'bg-amber-400'
                        : a.overdue               ? 'bg-rose-400 animate-pulse'
                        : 'bg-sky-400',
                      )} />
                      <span className={cn('font-black uppercase tracking-widest',
                        isRefused               ? 'text-rose-500'
                        : a.isIgnored             ? 'text-slate-400 line-through'
                        : a.statut === 'CLOTUREE' ? 'text-emerald-500'
                        : a.statut === 'EN_COURS' ? 'text-amber-500'
                        : a.overdue               ? 'text-rose-500'
                        : 'text-sky-500',
                      )}>
                        {isRefused ? '🚫 Refusée'
                          : a.isIgnored             ? 'Ignorée'
                          : a.statut === 'OUVERTE'  ? (a.overdue ? '⚠ En retard' : 'Ouverte')
                          : a.statut === 'EN_COURS' ? 'En cours'
                          : 'Clôturée'}
                      </span>
                      <div className="ml-auto flex items-center gap-3 text-slate-400">
                        {a.createdBy  && <span>✍ {a.createdBy}</span>}
                        {a.assignedBy && <span>👤 {a.assignedBy}</span>}
                        {a.assignedAt && <span>📅 {a.assignedAt}</span>}
                      </div>
                      <span className={cn(pill, 'bg-slate-100 dark:bg-white/5 text-slate-400 ml-1')}>
                        {a.type === 'CORRECTIVE' ? 'Corrective' : 'Préventive'}
                      </span>
                    </div>

                    {/* Corps */}
                    <div className="px-3.5 py-3 flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm font-semibold leading-snug',
                          a.statut === 'CLOTUREE' || isRefused ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white',
                        )}>
                          {a.description}
                        </p>

                        {/* Raison du refus */}
                        {isRefused && a.refusalReason && (
                          <div className="mt-1.5 flex items-start gap-1.5 px-2 py-1.5 bg-rose-500/5 border border-rose-500/10 rounded-lg">
                            <XCircle className="w-3 h-3 text-rose-400 shrink-0 mt-px" />
                            <p className="text-[9px] text-rose-300 italic leading-relaxed">{a.refusalReason}</p>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <span className="flex items-center gap-1 text-[9px] text-slate-500">
                            <Users className="w-2.5 h-2.5 text-primary/50" />
                            {a.responsable && a.responsable !== 'N/A'
                              ? a.responsable : <span className="italic text-slate-400">Non assigné</span>}
                          </span>
                          {a.zone && a.zone !== 'N/A' && (
                            <span className={cn(pill, 'bg-slate-100 dark:bg-white/5 text-slate-500')}>
                              📍 {a.zone}{a.equipement ? ` · ${a.equipement}` : ''}
                            </span>
                          )}
                          {a.dateLimite && (
                            <span className={cn(pill,
                              a.overdue && a.statut !== 'CLOTUREE'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15'
                                : 'bg-slate-100 dark:bg-white/5 text-slate-400',
                            )}>
                              <Clock className="w-2 h-2 inline mr-0.5" />{a.dateLimite}
                            </span>
                          )}
                          {a.auditType && a.auditType !== 'N/A' && (
                            <span className={cn(pill, 'bg-slate-100 dark:bg-white/5 text-slate-400 border border-slate-200 dark:border-white/5')}>
                              {a.auditType}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* ── Boutons ── */}
                      <div className="shrink-0 flex flex-col gap-1">

                        {/* Action REFUSEE : Réaffecter + Ignorer */}
                        {isRefused && !a.isIgnored && (
                          <>
                            <button onClick={() => setAssignTarget(a)}
                              className={cn(btnSm, 'border-sky-500/25 bg-sky-500/8 text-sky-400 hover:bg-sky-500/15')}>
                              <Edit2 className="w-3 h-3" />Réaffecter
                            </button>
                            <button onClick={async () => {
                              try {
                                await api.patch(`/actions/${a.id}/ignorer`);
                                setActionsReelles(p => p.map(x => x.id === a.id ? { ...x, isIgnored: true } : x));
                              } catch { alert('Erreur.'); }
                            }} className={cn(btnSm, 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200')}>
                              <X className="w-3 h-3" />Ignorer
                            </button>
                          </>
                        )}

                        {/* Actions normales (non refusées) */}
                        {!isRefused && !a.isIgnored && a.statut !== 'CLOTUREE' && (
                          <button onClick={async () => {
                            try {
                              await api.patch(`/actions/${a.id}/ignorer`);
                              setActionsReelles(p => p.map(x => x.id === a.id ? { ...x, isIgnored: true } : x));
                            } catch { alert('Erreur.'); }
                          }} className={cn(btnSm, 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200')}>
                            <X className="w-3 h-3" />Ignorer
                          </button>
                        )}

                        {a.isIgnored && (
                          <button onClick={async () => {
                            try {
                              await api.patch(`/actions/${a.id}/reactiver`);
                              setActionsReelles(p => p.map(x => x.id === a.id ? { ...x, isIgnored: false } : x));
                            } catch { alert('Erreur.'); }
                          }} className={cn(btnSm, 'border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20')}>
                            <RefreshCw className="w-3 h-3" />Réactiver
                          </button>
                        )}

                        {!a.isIgnored && !isRefused && (
                          <button onClick={() => setAssignTarget(a)}
                            className={cn(btnSm,
                              a.statut === 'CLOTUREE'
                                ? 'border-emerald-500/25 bg-emerald-500/8 text-emerald-500 hover:bg-emerald-500/15'
                                : (a.responsableId && a.responsable !== 'N/A')
                                ? 'border-primary/25 bg-primary/8 text-primary hover:bg-primary/15'
                                : 'border-sky-500/25 bg-sky-500/8 text-sky-500 hover:bg-sky-500/15',
                            )}>
                            <Edit2 className="w-3 h-3" />
                            {a.statut === 'CLOTUREE' ? 'Valider'
                              : (a.responsableId && a.responsable !== 'N/A') ? 'Vérifier' : 'Affecter'}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* ── SSH ── */}
          {activeTab === 'ssh' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Critères SSH', value: data.criteresSshTotal, color: 'text-violet-500', bg: 'bg-violet-500/5 border-violet-500/15' },
                  { label: 'Exécutés',     value: data.sshExecutesTotal, color: 'text-emerald-500', bg: 'bg-emerald-500/5 border-emerald-500/15' },
                  { label: 'Couverture',   value: `${sshPct}%`, color: sshPct >= 80 ? 'text-emerald-500' : 'text-amber-500', bg: sshPct >= 80 ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-amber-500/5 border-amber-500/15' },
                ].map((k, i) => (
                  <div key={i} className={cn('rounded-xl border p-3.5 text-center', k.bg)}>
                    <div className={cn('text-xl font-black', k.color)}>{k.value}</div>
                    <div className={cn(label, 'text-slate-400 mt-0.5')}>{k.label}</div>
                  </div>
                ))}
              </div>

              {data.auditeurs.filter(a => a.criteresSsh > 0).length === 0 && (
                <div className="text-center py-8 text-slate-400 text-xs">Aucun critère SSH configuré.</div>
              )}
              {data.auditeurs.filter(a => a.criteresSsh > 0).map(a => {
                const pct = Math.round((a.sshExecutes / a.criteresSsh) * 100);
                return (
                  <div key={a.id} className={cn(card, 'p-4')}>
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-[9px] font-black flex items-center justify-center">
                          {a.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-sm font-bold text-slate-800 dark:text-white">{a.name}</span>
                      </div>
                      <span className={cn('text-sm font-black',
                        pct >= 80 ? 'text-emerald-500' : pct >= 50 ? 'text-amber-500' : 'text-rose-500',
                      )}>{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all duration-700',
                        pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500',
                      )} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between mt-1.5 text-[9px] text-slate-400">
                      <span className="flex items-center gap-1 text-violet-500 font-bold">
                        <Terminal className="w-2.5 h-2.5" />{a.sshExecutes} exécutés
                      </span>
                      <span>{a.criteresSsh - a.sshExecutes} restants</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ══ BADGES ══════════════════════════════════════════════ */}
      <div className={cn(cardLg, 'p-6')}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center">
              <Award className="w-3.5 h-3.5 text-accent" />
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-white">Badges de l'équipe</span>
          </div>
          <span className={cn(label, 'text-slate-400')}>
            {allBadges.length} débloqué{allBadges.length !== 1 ? 's' : ''}
          </span>
        </div>
        {allBadges.length === 0 ? (
          <p className="text-center text-slate-400 text-xs py-6">Aucun badge débloqué pour l'instant.</p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
            {allBadges.map(b => {
              const meta = BADGE_META[b]; if (!meta) return null;
              const owners = data.auditeurs.filter(a => a.badges.includes(b)).map(a => a.name.split(' ')[0]);
              return (
                <div key={b} className="flex flex-col items-center gap-2 group cursor-pointer">
                  <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-sm transition-all duration-200 group-hover:scale-110 group-hover:-rotate-6', meta.color)}>
                    {React.cloneElement(meta.icon as React.ReactElement<{ className?: string }>, { className: 'w-5 h-5' })}
                  </div>
                  <span className={cn(label, 'text-slate-400 text-center leading-tight text-[8px]')}>{meta.label}</span>
                  <span className="text-[8px] text-slate-400 text-center leading-tight">{owners.join(', ')}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ MODALS ══════════════════════════════════════════════ */}
      {modalActionId !== null && (
        <ModalAction
          auditeurs={data.auditeurs}
          defaultId={modalActionId > 0 ? modalActionId : undefined}
          onClose={() => setModalActionId(null)}
          onCreated={() => { setModalActionId(null); handleRefresh(); }}
        />
      )}

      <AnimatePresence>
        {assignTarget && (
          <AssignModal key={assignTarget.id}
            action={assignTarget} users={users}
            onClose={() => setAssignTarget(null)}
            onSaved={updated => { handleAssignSaved(assignTarget.id, updated); setAssignTarget(null); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};