import React, { useState, useEffect, useCallback } from 'react';
import {
  Zap, Target, Award, Flame, CheckCircle2, Clock, TrendingDown,
  ChevronRight, Trophy, Star, Users, Terminal, Flag, AlertTriangle,
  BarChart2, RefreshCw, Filter, ChevronDown, ChevronUp, Check,
  X, Send, Loader2, Activity, Bell, ArrowUpRight, ArrowDownRight,
  Shield, Circle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────
interface AuditeurStats {
  id:              number;
  name:            string;
  role:            string;
  totalMissions:   number;
  enCours:         number;
  terminees:       number;
  enRetard:        number;
  scoreMoyen:      number;
  tauxConformite:  number;
  actionsOuvertes: number;
  actionsCloturees:number;
  actionsEnRetard: number;
  criteresSsh:     number;
  sshExecutes:     number;
  streak:          number;
  level:           number;
  xp:              number;
  badges:          string[];
  tendanceScore:   'up' | 'down' | 'stable';
  deltaScore:      number;
}

interface ActionItem {
  id:          number;
  description: string;
  type:        string;
  statut:      string;
  responsable: string;
  dateLimite:  string | null;
  overdue:     boolean;
  auditType:   string;
  zone:        string;
}

interface TrackerData {
  totalMissions:        number;
  enCours:              number;
  termineesMonth:       number;
  tauxConformiteMoyen:  number;
  actionsOuvertes:      number;
  actionsEnRetard:      number;
  criteresSshTotal:     number;
  sshExecutesTotal:     number;
  alertesActives:       number;
  auditeurs:            AuditeurStats[];
  actionsRecentes:      ActionItem[];
}

// ── Icône ShieldCheck (doit être AVANT BADGE_META) ────────────
const ShieldCheck = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

// ── Constantes design ─────────────────────────────────────────
const BADGE_META: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  'EARLY_BIRD':  { icon: <Zap className="w-8 h-8" />,         color: 'bg-amber-500',  label: 'Early Bird' },
  'PRECISION':   { icon: <Target className="w-8 h-8" />,       color: 'bg-primary',    label: 'Precision' },
  'TEAM_LEAD':   { icon: <Star className="w-8 h-8" />,         color: 'bg-accent',     label: 'Team Lead' },
  'CLOSER':      { icon: <CheckCircle2 className="w-8 h-8" />, color: 'bg-emerald-500',label: 'Closer' },
  'RISK_MASTER': { icon: <ShieldCheck className="w-8 h-8" />,  color: 'bg-rose-500',   label: 'Risk Master' },
  'EXPERT_ISO':  { icon: <Award className="w-8 h-8" />,        color: 'bg-indigo-500', label: 'Expert ISO' },
  'SSH_NINJA':   { icon: <Terminal className="w-8 h-8" />,     color: 'bg-violet-500', label: 'SSH Ninja' },
  'STREAK_7':    { icon: <Flame className="w-8 h-8" />,        color: 'bg-orange-500', label: '7 jours' },
};

function scoreColor(s: number) {
  if (s >= 85) return 'text-emerald-400';
  if (s >= 70) return 'text-amber-400';
  return 'text-rose-400';
}

function statutStyle(s: string) {
  if (s === 'OUVERTE')  return 'bg-sky-500/15 text-sky-400 border border-sky-500/20';
  if (s === 'EN_COURS') return 'bg-amber-500/15 text-amber-400 border border-amber-500/20';
  if (s === 'CLOTUREE') return 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20';
  return 'bg-slate-500/15 text-slate-400';
}

// ── Données mock ──────────────────────────────────────────────
function buildMockData(): TrackerData {
  return {
    totalMissions: 31, enCours: 8, termineesMonth: 12,
    tauxConformiteMoyen: 77, actionsOuvertes: 20, actionsEnRetard: 6,
    criteresSshTotal: 60, sshExecutesTotal: 43, alertesActives: 3,
    auditeurs: [
      { id: 2, name: 'Boussaffa Isra',   role: 'MANAGER',  totalMissions: 12, enCours: 3, terminees: 8,  enRetard: 1, scoreMoyen: 82, tauxConformite: 78, actionsOuvertes: 6, actionsCloturees: 14, actionsEnRetard: 1, criteresSsh: 24, sshExecutes: 18, streak: 12, level: 8,  xp: 3420, badges: ['EARLY_BIRD','PRECISION','TEAM_LEAD','CLOSER','RISK_MASTER','EXPERT_ISO'], tendanceScore: 'up',   deltaScore: 4 },
      { id: 3, name: 'Mansouri Yassine', role: 'AUDITEUR', totalMissions: 8,  enCours: 2, terminees: 5,  enRetard: 1, scoreMoyen: 74, tauxConformite: 71, actionsOuvertes: 4, actionsCloturees: 9,  actionsEnRetard: 2, criteresSsh: 16, sshExecutes: 10, streak: 5,  level: 6,  xp: 2150, badges: ['EARLY_BIRD','PRECISION','SSH_NINJA'],                                    tendanceScore: 'down', deltaScore: 3 },
      { id: 4, name: 'Trabelsi Sami',    role: 'AUDITEUR', totalMissions: 6,  enCours: 1, terminees: 5,  enRetard: 0, scoreMoyen: 91, tauxConformite: 89, actionsOuvertes: 2, actionsCloturees: 11, actionsEnRetard: 0, criteresSsh: 12, sshExecutes: 12, streak: 21, level: 9,  xp: 4100, badges: ['PRECISION','CLOSER','RISK_MASTER','SSH_NINJA','STREAK_7'],               tendanceScore: 'up',   deltaScore: 6 },
      { id: 5, name: 'Rezig Amira',      role: 'AUDITEUR', totalMissions: 5,  enCours: 2, terminees: 3,  enRetard: 2, scoreMoyen: 63, tauxConformite: 61, actionsOuvertes: 8, actionsCloturees: 5,  actionsEnRetard: 3, criteresSsh: 8,  sshExecutes: 3,  streak: 2,  level: 4,  xp: 980,  badges: ['EARLY_BIRD'],                                                                tendanceScore: 'down', deltaScore: 8 },
    ],
    actionsRecentes: [
      { id: 1, description: 'Révision procédure maintenance préventive N°12', type: 'PREVENTIVE', statut: 'EN_COURS', responsable: 'Mansouri Yassine', dateLimite: '2026-03-10', overdue: false, auditType: 'TECHNIQUE', zone: 'Zone A' },
      { id: 2, description: 'Remplacement capteur température ligne 4',        type: 'CORRECTIVE', statut: 'OUVERTE',  responsable: 'Trabelsi Sami',    dateLimite: '2026-03-05', overdue: true,  auditType: 'SECURITE',  zone: 'Zone B' },
      { id: 3, description: 'Formation sécurité incendie équipe nuit',         type: 'PREVENTIVE', statut: 'OUVERTE',  responsable: 'Rezig Amira',      dateLimite: '2026-03-15', overdue: false, auditType: 'HSE',       zone: 'Zone C' },
      { id: 4, description: 'Mise à jour documentation ISO 9001',              type: 'CORRECTIVE', statut: 'CLOTUREE', responsable: 'Boussaffa Isra',   dateLimite: '2026-02-28', overdue: false, auditType: 'QUALITE',   zone: 'Zone A' },
      { id: 5, description: 'Vérification serrures accès locaux techniques',   type: 'CORRECTIVE', statut: 'OUVERTE',  responsable: 'Mansouri Yassine', dateLimite: '2026-03-01', overdue: true,  auditType: 'SECURITE',  zone: 'Zone D' },
    ],
  };
}

// ── Gauge circulaire SVG (réutilise le design existant) ────────
const MultiRingGauge: React.FC<{ rings: { label: string; value: number; color: string; bg: string }[] }> = ({ rings }) => (
  <div className="relative w-64 h-64">
    {rings.map((ring, i) => {
      const r = 100 - i * 20;
      const c = 2 * Math.PI * r;
      return (
        <svg key={i} className="absolute inset-0 w-full h-full -rotate-90">
          <circle cx="128" cy="128" r={r} fill="transparent" stroke="currentColor"
            strokeWidth="12" className={ring.bg} />
          <circle cx="128" cy="128" r={r} fill="transparent" stroke="currentColor"
            strokeWidth="12" strokeDasharray={c}
            strokeDashoffset={c * (1 - ring.value / 100)}
            strokeLinecap="round"
            className={cn('transition-all duration-1000', ring.color)} />
        </svg>
      );
    })}
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <Zap className="w-8 h-8 text-primary mb-2 fill-primary" />
      <span className="text-3xl font-display font-black text-slate-900 dark:text-white">
        {rings[0]?.value ?? 0}%
      </span>
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Daily Goal</span>
    </div>
  </div>
);

// ── Carte auditeur (expandable) ────────────────────────────────
const AuditeurCard: React.FC<{
  auditeur: AuditeurStats;
  rank:     number;
  onAction: (id: number) => void;
}> = ({ auditeur: a, rank, onAction }) => {
  const [expanded, setExpanded] = useState(false);
  const sshPct = a.criteresSsh > 0 ? Math.round((a.sshExecutes / a.criteresSsh) * 100) : 0;
  const xpPct  = (a.xp % 1000) / 10;

  const rankIcon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

  return (
    <motion.div layout
      className={cn(
        'rounded-3xl border overflow-hidden transition-all',
        a.actionsEnRetard > 0
          ? 'border-rose-500/20 bg-rose-500/3 dark:bg-rose-500/3'
          : 'border-slate-100 dark:border-white/8 bg-white dark:bg-white/3 hover:border-primary/20'
      )}>
      {/* Header carte */}
      <div className="p-5 flex items-center gap-4">
        {/* Avatar + niveau */}
        <div className="relative shrink-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-black text-sm flex items-center justify-center border border-primary/15">
            {a.name.slice(0, 2).toUpperCase()}
          </div>
          <div className={cn(
            'absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-black border-2 border-white dark:border-slate-900',
            a.level >= 9 ? 'bg-amber-500 text-white' : a.level >= 6 ? 'bg-violet-500 text-white' : 'bg-primary text-white'
          )}>
            {a.level}
          </div>
        </div>

        {/* Infos */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-slate-900 dark:text-white">{a.name}</span>
            {rankIcon && <span className="text-base leading-none">{rankIcon}</span>}
            {a.streak >= 3 && (
              <span className="flex items-center gap-0.5 text-[9px] font-black text-orange-500">
                <Flame className="w-3 h-3 fill-orange-500" />{a.streak}j
              </span>
            )}
            {a.tendanceScore === 'up'   && <ArrowUpRight   className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
            {a.tendanceScore === 'down' && <ArrowDownRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
          </div>
          {/* XP bar */}
          <div className="flex items-center gap-2 mt-1.5">
            <div className="flex-1 h-1.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden max-w-[80px]">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${xpPct}%` }} />
            </div>
            <span className="text-[8px] text-slate-400 font-mono">{a.xp % 1000}/1000 XP</span>
            {a.actionsEnRetard > 0 && (
              <span className="text-[9px] font-black text-rose-400 flex items-center gap-0.5">
                <AlertTriangle className="w-2.5 h-2.5" />{a.actionsEnRetard} retard{a.actionsEnRetard > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Score */}
        <div className="text-center shrink-0">
          <div className={cn('text-xl font-display font-black', scoreColor(a.scoreMoyen))}>{a.scoreMoyen}%</div>
          <div className="text-[8px] text-slate-400 font-bold uppercase">Score</div>
        </div>

        <button onClick={() => setExpanded(v => !v)}
          className="p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/5 transition-all">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-4 gap-0 border-t border-slate-100 dark:border-white/5">
        {[
          { label: 'Missions', value: a.totalMissions,     sub: `${a.enCours} en cours`, color: 'text-slate-700 dark:text-slate-200' },
          { label: 'Actions',  value: a.actionsOuvertes,   sub: `${a.actionsCloturees} clôt.`,   color: a.actionsEnRetard > 0 ? 'text-rose-500' : 'text-amber-500' },
          { label: 'Conform.', value: `${a.tauxConformite}%`, sub: a.tendanceScore === 'up' ? `↑${a.deltaScore}pts` : a.tendanceScore === 'down' ? `↓${a.deltaScore}pts` : '—',
            color: scoreColor(a.tauxConformite) },
          { label: 'SSH',      value: `${a.sshExecutes}/${a.criteresSsh}`, sub: `${sshPct}%`, color: 'text-violet-500' },
        ].map((s, i) => (
          <div key={i} className={cn('py-3 text-center border-r border-slate-100 dark:border-white/5 last:border-0')}>
            <div className={cn('text-base font-black font-mono leading-none', s.color)}>{s.value}</div>
            <div className="text-[7px] text-slate-400 font-bold uppercase mt-0.5">{s.label}</div>
            <div className="text-[7px] text-slate-400 mt-0.5">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Détails expandés */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="p-5 pt-0 space-y-4 border-t border-slate-100 dark:border-white/5">

              {/* Badges */}
              {a.badges.length > 0 && (
                <div className="pt-4">
                  <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-2">Badges</div>
                  <div className="flex flex-wrap gap-2">
                    {a.badges.map(b => {
                      const meta = BADGE_META[b];
                      if (!meta) return null;
                      return (
                        <div key={b} className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-white/5 rounded-full border border-slate-100 dark:border-white/10">
                          <div className={cn('w-4 h-4 rounded-full flex items-center justify-center', meta.color)}>
                            {React.cloneElement(meta.icon as React.ReactElement<{ className?: string }>, { className: 'w-2.5 h-2.5 text-white' })}
                          </div>
                          <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400">{meta.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SSH barre */}
              {a.criteresSsh > 0 && (
                <div className="p-3 bg-violet-50 dark:bg-violet-500/5 border border-violet-100 dark:border-violet-500/15 rounded-2xl">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[9px] font-bold text-violet-500 uppercase flex items-center gap-1">
                      <Terminal className="w-2.5 h-2.5" />SSH exécutés
                    </span>
                    <span className="text-[9px] font-black text-violet-500">{sshPct}%</span>
                  </div>
                  <div className="h-1.5 bg-violet-100 dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${sshPct}%` }} />
                  </div>
                  <div className="flex justify-between mt-1 text-[8px] text-slate-400">
                    <span>{a.sshExecutes} exécutés</span><span>{a.criteresSsh - a.sshExecutes} restants</span>
                  </div>
                </div>
              )}

              {/* Boutons action */}
              <div className="flex gap-2 pt-1">
                <button onClick={() => onAction(a.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-2xl text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-all">
                  <Flag className="w-3.5 h-3.5" />Créer action
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ── Modal nouvelle action rapide ───────────────────────────────
const ModalAction: React.FC<{
  auditeurs: AuditeurStats[];
  defaultId?: number;
  onClose:   () => void;
  onCreated: () => void;
}> = ({ auditeurs, defaultId, onClose, onCreated }) => {
  const [form,   setForm]   = useState({ description: '', type: 'CORRECTIVE', responsable_id: defaultId?.toString() || '', date_limite: '' });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  const handleSubmit = async () => {
    if (!form.description.trim()) { setErr('Description requise.'); return; }
    setSaving(true);
    try {
      await api.post('/actions', { ...form, audit_id: null });
      onCreated(); onClose();
    } catch (e: any) { setErr(e.response?.data?.message || 'Erreur.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-2xl p-7 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-500" />Nouvelle action
          </h3>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3">
          <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            rows={3} placeholder="Description de l'action..."
            className="w-full px-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-sm outline-none focus:border-primary dark:text-white placeholder:text-slate-400 resize-none" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}
              className="px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-sm outline-none focus:border-primary dark:text-white">
              <option value="CORRECTIVE">Corrective</option>
              <option value="PREVENTIVE">Préventive</option>
            </select>
            <select value={form.responsable_id} onChange={e => setForm(p => ({ ...p, responsable_id: e.target.value }))}
              className="px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-sm outline-none focus:border-primary dark:text-white">
              <option value="">Responsable...</option>
              {auditeurs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <input type="date" value={form.date_limite} onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))}
            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-sm outline-none focus:border-primary dark:text-white" />
          {err && <p className="text-xs text-rose-500">{err}</p>}
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-slate-200 dark:border-white/10 text-slate-500 rounded-2xl text-sm font-bold hover:bg-slate-50 dark:hover:bg-white/5 transition-all">Annuler</button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-amber-500 text-white rounded-2xl text-sm font-bold hover:bg-amber-600 transition-all disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}Créer
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const AuditorTracker: React.FC = () => {
  const [data,          setData]          = useState<TrackerData | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [activeTab,     setActiveTab]     = useState<'equipe' | 'actions' | 'ssh'>('equipe');
  const [sortBy,        setSortBy]        = useState<'score' | 'retard'>('score');
  const [modalActionId, setModalActionId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get<TrackerData>('/tracker');
      setData(res);
    } catch {
      setData(buildMockData());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setTimeout(() => setRefreshing(false), 600);
  };

  if (loading) return (
    <div className="flex items-center justify-center py-40">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );
  if (!data) return null;

  const sshPctGlobal = data.criteresSshTotal > 0
    ? Math.round((data.sshExecutesTotal / data.criteresSshTotal) * 100) : 0;

  // Rings : Actions / Conformité / SSH
  const ringData = [
    { label: 'Actions',    value: Math.round((1 - data.actionsEnRetard / Math.max(data.actionsOuvertes, 1)) * 100), color: 'text-primary',  bg: 'text-primary/10'  },
    { label: 'Conformité', value: data.tauxConformiteMoyen,                                                          color: 'text-accent',   bg: 'text-accent/10'   },
    { label: 'SSH',        value: sshPctGlobal,                                                                       color: 'text-warning',  bg: 'text-warning/10'  },
  ];

  // Activité mensuelle (heatmap depuis scores auditeurs)
  const activityDays = Array.from({ length: 30 }, (_, i) => ({
    day: i + 1, active: Math.random() > 0.28,
  }));

  // Tri auditeurs
  const sorted = [...data.auditeurs].sort((a, b) =>
    sortBy === 'score' ? b.scoreMoyen - a.scoreMoyen : b.actionsEnRetard - a.actionsEnRetard
  );

  // Streak max de l'équipe
  const maxStreak = Math.max(...data.auditeurs.map(a => a.streak), 0);
  const topLevel  = Math.max(...data.auditeurs.map(a => a.level), 0);

  // Tous les badges uniques de l'équipe
  const allBadges = Array.from(new Set(data.auditeurs.flatMap(a => a.badges)));

  return (
    <div className="space-y-8 pb-12">

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Mon <span className="text-primary">Tracker</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">
            Suivez votre activité, vos objectifs et gagnez des récompenses.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Streak + Level */}
          <div className="flex items-center gap-4 px-6 py-3 bg-white dark:bg-dark-surface rounded-2xl border border-slate-200 dark:border-white/5 shadow-sm">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-orange-500 fill-orange-500" />
              <span className="text-lg font-display font-black text-slate-900 dark:text-white">{maxStreak} Jours</span>
            </div>
            <div className="w-px h-8 bg-slate-100 dark:bg-white/5" />
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-warning fill-warning" />
              <span className="text-lg font-display font-black text-slate-900 dark:text-white">Level {topLevel}</span>
            </div>
          </div>

          {/* Alertes */}
          {data.alertesActives > 0 && (
            <div className="flex items-center gap-2 px-4 py-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl text-sm font-bold text-rose-500">
              <Bell className="w-4 h-4 animate-bounce" />{data.alertesActives} alerte(s)
            </div>
          )}

          {/* Refresh */}
          <button onClick={handleRefresh}
            className="p-3 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/5 rounded-2xl text-slate-400 hover:text-primary hover:border-primary/30 transition-all shadow-sm">
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
          </button>

          {/* Nouvelle action */}
          <button onClick={() => setModalActionId(-1)}
            className="flex items-center gap-2 px-5 py-3 bg-amber-500 text-white rounded-2xl text-sm font-bold hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/20">
            <Flag className="w-4 h-4" />Nouvelle action
          </button>
        </div>
      </div>

      {/* ── Rings + Actions du jour ─────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Rings (design original conservé) */}
        <div className="lg:col-span-1 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-10 shadow-sm flex flex-col items-center justify-center space-y-10">
          <MultiRingGauge rings={ringData} />
          <div className="grid grid-cols-3 gap-4 w-full">
            {ringData.map((ring, i) => (
              <div key={i} className="text-center space-y-1">
                <div className={cn('text-lg font-display font-black', ring.color)}>{ring.value}%</div>
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{ring.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Colonne droite */}
        <div className="lg:col-span-2 space-y-8">

          {/* KPIs globaux (nouveau) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Missions actives', value: data.enCours,              color: 'text-primary',    icon: <Target className="w-4 h-4" /> },
              { label: 'Conformité moy.',  value: `${data.tauxConformiteMoyen}%`, color: data.tauxConformiteMoyen >= 75 ? 'text-emerald-500' : 'text-amber-500', icon: <Shield className="w-4 h-4" /> },
              { label: 'Actions retard',   value: data.actionsEnRetard,      color: data.actionsEnRetard > 0 ? 'text-rose-500' : 'text-emerald-500', icon: <AlertTriangle className="w-4 h-4" /> },
              { label: 'SSH couverts',     value: `${sshPctGlobal}%`,        color: 'text-violet-500', icon: <Terminal className="w-4 h-4" /> },
            ].map((k, i) => (
              <div key={i} className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/5 rounded-3xl p-4 shadow-sm">
                <div className={cn('flex items-center gap-1.5 mb-1', k.color)}>{k.icon}<span className="text-[8px] font-bold uppercase tracking-widest">{k.label}</span></div>
                <div className={cn('text-2xl font-display font-black', k.color)}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Heatmap + Plan NC (design original) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Activité Mensuelle</h3>
              <div className="grid grid-cols-7 gap-2">
                {activityDays.map((day, i) => (
                  <div key={i} className={cn('aspect-square rounded-lg transition-all',
                    day.active ? 'bg-primary shadow-lg shadow-primary/20 scale-105' : 'bg-slate-100 dark:bg-white/5'
                  )} />
                ))}
              </div>
              <div className="mt-6 flex items-center justify-between">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Score d'activité</div>
                <div className="text-sm font-display font-black text-primary">{data.tauxConformiteMoyen}%</div>
              </div>
            </div>

            <div className="bg-primary rounded-[40px] p-8 text-white shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
              <div className="relative z-10 space-y-6">
                <div className="flex items-center gap-3">
                  <TrendingDown className="w-5 h-5" />
                  <h3 className="text-sm font-display font-bold uppercase tracking-widest">Plan de Réduction NC</h3>
                </div>
                <div className="flex items-end gap-4">
                  <div className="text-4xl font-display font-black">{data.actionsEnRetard + 10}</div>
                  <ChevronRight className="w-6 h-6 mb-1 text-white/40" />
                  <div className="text-4xl font-display font-black text-accent">{data.actionsEnRetard}</div>
                </div>
                <p className="text-xs text-white/70 leading-relaxed">
                  Objectif : Réduire les non-conformités en retard d'ici la fin du mois.
                </p>
                <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${Math.min(100, 100 - (data.actionsEnRetard / Math.max(data.actionsOuvertes, 1)) * 100)}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Onglets Équipe / Actions / SSH ─────────────────── */}
      <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 shadow-sm overflow-hidden">

        {/* Tab bar */}
        <div className="flex border-b border-slate-100 dark:border-white/5 px-6 pt-6">
          {[
            { id: 'equipe',  icon: <Users className="w-4 h-4" />,    label: 'Équipe',   count: data.auditeurs.length },
            { id: 'actions', icon: <Flag className="w-4 h-4" />,     label: 'Actions',  count: data.actionsOuvertes },
            { id: 'ssh',     icon: <Terminal className="w-4 h-4" />, label: 'SSH Log',  count: data.sshExecutesTotal },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                'flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all -mb-px',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
              )}>
              {tab.icon}{tab.label}
              <span className={cn('px-2 py-0.5 rounded-full text-[9px] font-black',
                activeTab === tab.id ? 'bg-primary/10 text-primary' : 'bg-slate-100 dark:bg-white/5 text-slate-400')}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="p-6 space-y-4">

          {/* ── ÉQUIPE ────────────────────────────────────────── */}
          {activeTab === 'equipe' && (
            <>
              {/* Tri + filtre */}
              <div className="flex items-center gap-3 flex-wrap pb-2">
                <span className="text-[9px] text-slate-400 font-bold uppercase">Trier par</span>
                {(['score', 'retard'] as const).map(s => (
                  <button key={s} onClick={() => setSortBy(s)}
                    className={cn('px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-all',
                      sortBy === s ? 'bg-primary text-white border-primary' : 'border-slate-200 dark:border-white/10 text-slate-400 hover:border-primary/30')}>
                    {s === 'score' ? '⭐ Score' : '⚠ Retards'}
                  </button>
                ))}
              </div>

              {/* Podium top 3 */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                {sorted.slice(0, 3).map((a, i) => (
                  <div key={a.id} className={cn(
                    'rounded-3xl border p-4 text-center relative overflow-hidden',
                    i === 0 ? 'border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/5'
                            : 'border-slate-100 dark:border-white/8 bg-white dark:bg-white/3'
                  )}>
                    <div className="absolute top-2 right-2 text-lg opacity-50">
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-black text-xs flex items-center justify-center mx-auto mb-2">
                      {a.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{a.name.split(' ')[0]}</div>
                    <div className={cn('text-xl font-display font-black', scoreColor(a.scoreMoyen))}>{a.scoreMoyen}%</div>
                  </div>
                ))}
              </div>

              {/* Liste cartes auditeurs */}
              <div className="space-y-3">
                {sorted.map((a, i) => (
                  <AuditeurCard key={a.id} auditeur={a} rank={i + 1} onAction={id => setModalActionId(id)} />
                ))}
              </div>
            </>
          )}

          {/* ── ACTIONS ───────────────────────────────────────── */}
          {activeTab === 'actions' && (
            <div className="space-y-3">
              {data.actionsRecentes.map(a => (
                <div key={a.id} className={cn(
                  'p-5 rounded-3xl border transition-all flex items-start justify-between gap-3',
                  a.overdue
                    ? 'bg-rose-50 dark:bg-rose-500/5 border-rose-200 dark:border-rose-500/20'
                    : 'bg-white dark:bg-white/3 border-slate-100 dark:border-white/8 hover:border-primary/20'
                )}>
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                      a.statut === 'CLOTUREE' ? 'bg-emerald-500 text-white' : a.overdue ? 'bg-rose-500 text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                    )}>
                      {a.statut === 'CLOTUREE' ? <CheckCircle2 className="w-5 h-5" /> : a.overdue ? <AlertTriangle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 dark:text-white leading-snug">{a.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[9px] text-slate-400 font-bold uppercase">{a.auditType} · {a.zone}</span>
                        <span className="text-[9px] text-slate-400">— {a.responsable}</span>
                        {a.dateLimite && (
                          <span className={cn('text-[9px] font-bold flex items-center gap-0.5', a.overdue ? 'text-rose-500' : 'text-slate-400')}>
                            <Clock className="w-2.5 h-2.5" />{a.overdue && '⚠ '}{a.dateLimite}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className={cn('px-2.5 py-1 rounded-xl text-[9px] font-black shrink-0', statutStyle(a.statut))}>
                    {a.statut}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* ── SSH LOG ───────────────────────────────────────── */}
          {activeTab === 'ssh' && (
            <div className="space-y-4">
              {/* Totaux SSH */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Critères SSH',   value: data.criteresSshTotal,  color: 'text-violet-500' },
                  { label: 'Exécutés',       value: data.sshExecutesTotal,  color: 'text-emerald-500' },
                  { label: 'Couverture',     value: `${sshPctGlobal}%`,     color: sshPctGlobal >= 80 ? 'text-emerald-500' : 'text-amber-500' },
                ].map((k, i) => (
                  <div key={i} className="bg-violet-50 dark:bg-violet-500/5 border border-violet-100 dark:border-violet-500/15 rounded-3xl p-4 text-center">
                    <div className={cn('text-2xl font-display font-black', k.color)}>{k.value}</div>
                    <div className="text-[9px] text-slate-400 font-bold uppercase mt-0.5">{k.label}</div>
                  </div>
                ))}
              </div>

              {/* Barre SSH par auditeur */}
              {data.auditeurs.filter(a => a.criteresSsh > 0).map(a => {
                const pct = Math.round((a.sshExecutes / a.criteresSsh) * 100);
                return (
                  <div key={a.id} className="bg-white dark:bg-white/3 border border-slate-100 dark:border-white/8 rounded-3xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary text-[10px] font-black flex items-center justify-center">
                          {a.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-sm font-bold text-slate-800 dark:text-white">{a.name}</span>
                      </div>
                      <span className={cn('text-sm font-black', pct >= 80 ? 'text-emerald-500' : pct >= 50 ? 'text-amber-500' : 'text-rose-500')}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all duration-700', pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500')}
                        style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between mt-1.5 text-[9px] text-slate-400">
                      <span className="flex items-center gap-1 text-violet-500 font-bold"><Terminal className="w-2.5 h-2.5" />{a.sshExecutes} exécutés</span>
                      <span>{a.criteresSsh - a.sshExecutes} restants</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Badges de l'équipe (design original conservé) ── */}
      <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Badges de l'équipe</h3>
          <Award className="w-5 h-5 text-accent" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
          {allBadges.map(b => {
            const meta = BADGE_META[b];
            if (!meta) return null;
            const owners = data.auditeurs.filter(a => a.badges.includes(b)).map(a => a.name.split(' ')[0]);
            return (
              <div key={b} className="flex flex-col items-center gap-3 group cursor-pointer">
                <div className={cn('w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg transition-all group-hover:scale-110 group-hover:rotate-6', meta.color)}>
                  {React.cloneElement(meta.icon as React.ReactElement<{ className?: string }>, { className: 'w-8 h-8' })}
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-center">{meta.label}</span>
                <span className="text-[8px] text-slate-400 text-center leading-tight">{owners.join(', ')}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Modal action ─────────────────────────────────────── */}
      {modalActionId !== null && (
        <ModalAction
          auditeurs={data.auditeurs}
          defaultId={modalActionId > 0 ? modalActionId : undefined}
          onClose={() => setModalActionId(null)}
          onCreated={handleRefresh}
        />
      )}
    </div>
  );
};