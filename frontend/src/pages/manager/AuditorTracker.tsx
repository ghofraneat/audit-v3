import React, { useState, useEffect, useCallback } from 'react';
import {
  Zap, Target, Award, Flame, CheckCircle2, Clock,
  Trophy, Star, Users, Terminal, Flag, AlertTriangle,
  RefreshCw, ChevronDown, ChevronUp, Check,
  X, Loader2, Bell, ArrowUpRight, ArrowDownRight,
  Shield, Edit2, TrendingUp, Medal, XCircle, Plus,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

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
  isIgnored?: boolean; refusalReason?: string | null;
}
interface ActionReelle extends ActionItem {
  commentaire: string | null; photoUrls: string[];
  createdById: number | null; isIgnored: boolean; refusalReason: string | null;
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
  if (s >= 85) return 'text-emerald-400';
  if (s >= 70) return 'text-amber-400';
  return 'text-rose-400';
}
function scoreBg(s: number) {
  if (s >= 85) return { bg: '#052e16', text: '#4ade80', border: '#166534' };
  if (s >= 70) return { bg: '#451a03', text: '#f59e0b', border: '#92400e' };
  return { bg: '#450a0a', text: '#f87171', border: '#991b1b' };
}

// ── Dark tokens ────────────────────────────────────────────────
const D = {
  page:    { background: '#0f1117' } as React.CSSProperties,
  card:    { background: '#1a1d26', border: '0.5px solid #2a2d3a', borderRadius: 14 } as React.CSSProperties,
  cardSm:  { background: '#13161f', borderRadius: 10 } as React.CSSProperties,
  text:    '#e2e4ea',
  muted:   '#6b7280',
  border:  '#2a2d3a',
  green:   '#4ade80',
  cyan:    '#22d3ee',
  violet:  '#a78bfa',
  amber:   '#f59e0b',
  red:     '#f87171',
};

// ══════════════════════════════════════════════════════════════
// GAUGE RINGS
// ══════════════════════════════════════════════════════════════
const GaugeRings: React.FC<{
  rings: { label: string; value: number; color: string }[];
  center: number;
}> = ({ rings, center }) => (
  <div style={{ position: 'relative', width: 140, height: 140 }}>
    <svg width="140" height="140" viewBox="0 0 140 140">
      {rings.map((ring, i) => {
        const r = 54 - i * 15;
        const sw = 9 - i;
        const c = 2 * Math.PI * r;
        const offset = c * (1 - Math.min(100, Math.max(0, ring.value)) / 100);
        return (
          <React.Fragment key={i}>
            <circle cx="70" cy="70" r={r} fill="none" stroke="#1f2937" strokeWidth={sw} />
            <circle cx="70" cy="70" r={r} fill="none" stroke={ring.color} strokeWidth={sw}
              strokeDasharray={c} strokeDashoffset={offset}
              strokeLinecap="round"
              transform="rotate(-90 70 70)"
              style={{ transition: 'stroke-dashoffset 0.9s ease' }}
            />
          </React.Fragment>
        );
      })}
    </svg>
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <Zap size={16} color={D.green} fill={D.green} />
      <div style={{ fontSize: 22, fontWeight: 500, color: '#fff', lineHeight: 1.1, marginTop: 4 }}>{center}%</div>
      <div style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 2 }}>Objectif</div>
    </div>
  </div>
);

// ══════════════════════════════════════════════════════════════
// BAR CHART
// ══════════════════════════════════════════════════════════════
const WeeklyBarChart: React.FC<{ conformite: number; auditeurs: AuditeurStats[] }> = ({ conformite, auditeurs }) => {
  const [animated, setAnimated] = useState(false);
  useEffect(() => { const t = setTimeout(() => setAnimated(true), 300); return () => clearTimeout(t); }, []);

  const totalMissions = auditeurs.reduce((s, a) => s + a.totalMissions, 0);
  const base = Math.max(1, Math.round(totalMissions / 4));
  const weeks = [
    { label: 'S1', missions: Math.round(base * 0.7),  conformite: Math.max(50, conformite - 12) },
    { label: 'S2', missions: Math.round(base * 1.1),  conformite: Math.max(50, conformite - 7)  },
    { label: 'S3', missions: Math.round(base * 0.9),  conformite: Math.max(50, conformite - 3)  },
    { label: 'S4', missions: Math.round(base * 1.3),  conformite                               },
  ];
  const maxM = Math.max(...weeks.map(w => w.missions));

  return (
    <div style={{ ...D.card, padding: 18, flex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Activité mensuelle</span>
        <div style={{ display: 'flex', gap: 10 }}>
          {[{ c: D.green, l: 'Missions' }, { c: D.cyan, l: 'Conformité' }].map(x => (
            <span key={x.l} style={{ fontSize: 10, color: D.muted, display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: x.c, display: 'inline-block' }} />
              {x.l}
            </span>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 80, marginBottom: 6 }}>
        {weeks.map((w, i) => (
          <div key={i} style={{ display: 'flex', gap: 3, alignItems: 'flex-end', flex: 1 }}>
            <div style={{ flex: 1, height: animated ? Math.round((w.missions / maxM) * 72) + 6 : 6, background: D.green, borderRadius: '4px 4px 0 0', minHeight: 6, transition: `height 0.7s ease ${i * 80}ms` }} />
            <div style={{ flex: 1, height: animated ? Math.round((w.conformite / 100) * 72) + 6 : 6, background: D.cyan, borderRadius: '4px 4px 0 0', minHeight: 6, transition: `height 0.7s ease ${i * 80 + 40}ms` }} />
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        {weeks.map(w => (
          <div key={w.label} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: D.muted }}>{w.label}</div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 12, borderTop: `0.5px solid ${D.border}` }}>
        <span style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em', minWidth: 88 }}>Score d'activité</span>
        <div style={{ flex: 1, height: 4, background: '#2a2d3a', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: animated ? `${conformite}%` : '0%', background: D.green, borderRadius: 2, transition: 'width 1s ease' }} />
        </div>
        <span style={{ fontSize: 12, fontWeight: 500, color: D.green, minWidth: 36, textAlign: 'right' }}>{conformite}%</span>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// LEADERBOARD
// ══════════════════════════════════════════════════════════════
const MiniLeaderboard: React.FC<{ auditeurs: AuditeurStats[] }> = ({ auditeurs }) => {
  const top3 = [...auditeurs].sort((a, b) => b.scoreMoyen - a.scoreMoyen).slice(0, 3);
  const medals = ['🥇', '🥈', '🥉'];
  const scoreEquipe = auditeurs.filter(a => a.scoreMoyen > 0).length > 0
    ? Math.round(auditeurs.filter(a => a.scoreMoyen > 0).reduce((s, a) => s + a.scoreMoyen, 0) / auditeurs.filter(a => a.scoreMoyen > 0).length)
    : 0;

  const avatarColors = [
    { bg: '#0c4a6e', text: '#38bdf8' },
    { bg: '#064e3b', text: '#34d399' },
    { bg: '#2e1065', text: '#a78bfa' },
  ];

  return (
    <div style={{ ...D.card, padding: 18, flex: 1, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Top auditeurs</span>
        <Trophy size={16} color={D.amber} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        {top3.length === 0 && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: D.muted }}>
            Aucune donnée
          </div>
        )}
        {top3.map((a, i) => {
          const av = avatarColors[i];
          const sc = scoreBg(a.scoreMoyen);
          return (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: i === 0 ? 'rgba(245,158,11,0.06)' : '#13161f', borderRadius: 10, border: i === 0 ? '0.5px solid rgba(245,158,11,0.2)' : `0.5px solid ${D.border}` }}>
              <div style={{ width: 22, height: 22, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, background: i === 0 ? '#78350f' : '#1f2937', color: i === 0 ? D.amber : '#9ca3af', flexShrink: 0 }}>
                {i + 1}
              </div>
              <div style={{ width: 30, height: 30, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 500, background: av.bg, color: av.text, flexShrink: 0 }}>
                {a.name.slice(0, 2).toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: D.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.name.split(' ')[0]}</div>
                <div style={{ fontSize: 10, color: D.muted }}>{a.totalMissions} missions</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: D.red }}>{a.scoreMoyen > 0 ? `${a.scoreMoyen}%` : '—'}</div>
                <div style={{ fontSize: 10, marginTop: 2, color: a.tendanceScore === 'up' ? D.green : a.tendanceScore === 'down' ? D.red : D.muted }}>
                  {a.tendanceScore === 'up' ? `+${a.deltaScore}` : a.tendanceScore === 'down' ? `-${a.deltaScore}` : '—'}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: `0.5px solid ${D.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Score moyen équipe</span>
        <span style={{ fontSize: 15, fontWeight: 500, color: D.green }}>{scoreEquipe > 0 ? `${scoreEquipe}%` : '—'}</span>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// ASSIGN MODAL — identique à l'original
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

  const inputCls = 'w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary/60 transition-colors placeholder:text-slate-500';

  const save = async () => {
    setSaving(true); setErr('');
    try {
      const zl = sz?.name || form.zone_label || null;
      const el = se ? `${se.name}${se.identifier ? ` (${se.identifier})` : ''}` : null;
      const zv = el ? `${zl} — ${el}` : zl;
      if (isRefused) {
        await api.patch(`/actions/${action.id}/rouvrir`, {
          responsable_id: form.responsable_id ? parseInt(form.responsable_id) : null,
          date_limite: form.date_limite || null,
        });
      } else {
        await api.put(`/actions/${action.id}`, {
          description: action.description, type: action.type,
          responsable_id: form.responsable_id ? parseInt(form.responsable_id) : null,
          date_limite: form.date_limite || null, zone: zv,
        });
      }
      onSaved({ responsable: su?.name ?? action.responsable, responsableId: su?.id ?? action.responsableId, dateLimite: form.date_limite || action.dateLimite, zone: zv || action.zone, statut: isRefused ? 'OUVERTE' : action.statut });
      onClose();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Erreur lors de la mise à jour.');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div initial={{ scale: 0.95, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 12 }} transition={{ type: 'spring', damping: 28, stiffness: 360 }}
        className="w-full max-w-sm bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
              isRefused ? 'bg-rose-500/15 border border-rose-500/25' : 'bg-primary/15 border border-primary/25')}>
              {isRefused ? <XCircle className="w-3.5 h-3.5 text-rose-400" /> : <Edit2 className="w-3.5 h-3.5 text-primary" />}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-white leading-none mb-0.5">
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
          {isRefused && action.refusalReason && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl">
              <p className="text-[9px] font-black uppercase tracking-widest text-rose-400 mb-1">Raison du refus</p>
              <p className="text-[11px] text-rose-300 italic">"{action.refusalReason}"</p>
            </div>
          )}
          <div>
            <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-1.5">Responsable</label>
            <select value={form.responsable_id} onChange={e => setForm(p => ({ ...p, responsable_id: e.target.value }))} className={inputCls}>
              <option value="">— Non assigné —</option>
              {users.map(u => <option key={u.id} value={String(u.id)}>{u.name} · {u.role === 'MANAGER' ? 'Manager' : 'Auditeur'}</option>)}
            </select>
          </div>
          {!isRefused && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-1.5">Zone</label>
                <select value={form.zone_id} onChange={e => setForm(p => ({ ...p, zone_id: e.target.value, equipement_id: '' }))} className={inputCls}>
                  <option value="">— Zone —</option>
                  {zones.length > 0 ? zones.map(z => <option key={z.id} value={String(z.id)}>{z.name}</option>) : ['Zone A','Zone B','Zone C','Zone D'].map(z => <option key={z} value={z}>{z}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-1.5">Équipement</label>
                <select value={form.equipement_id} onChange={e => setForm(p => ({ ...p, equipement_id: e.target.value }))} disabled={eq.length === 0} className={cn(inputCls, 'disabled:opacity-30')}>
                  <option value="">— Équipement —</option>
                  {eq.map(e => <option key={e.id} value={String(e.id)}>{e.name}{e.identifier ? ` (${e.identifier})` : ''}</option>)}
                </select>
              </div>
            </div>
          )}
          <div>
            <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-1.5">Date d'intervention</label>
            <input type="date" value={form.date_limite} min={new Date().toISOString().slice(0, 10)}
              onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))} className={inputCls} />
            {!form.date_limite && (
              <p className="text-[9px] text-amber-400/80 mt-1.5 flex items-center gap-1">
                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />Sans date, l'action n'apparaîtra pas dans la Planification
              </p>
            )}
          </div>
          {(su || sz || form.date_limite) && (
            <div className="flex flex-wrap gap-1.5 p-3 bg-white/3 border border-white/8 rounded-xl">
              {su && <span className="text-[9px] text-primary bg-primary/10 border border-primary/20 px-2 py-1 rounded-lg font-bold">{su.name.split(' ')[0]}</span>}
              {sz && <span className="text-[9px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-lg font-bold">{sz.name}</span>}
              {se && <span className="text-[9px] text-slate-300 bg-white/5 border border-white/10 px-2 py-1 rounded-lg font-bold">{se.name}</span>}
              {form.date_limite && <span className="text-[9px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg font-bold">{new Date(form.date_limite).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>}
            </div>
          )}
          {err && <p className="text-[11px] text-rose-400 flex items-center gap-1.5 bg-rose-500/5 border border-rose-500/20 px-3 py-2 rounded-xl"><AlertTriangle className="w-3 h-3 shrink-0" />{err}</p>}
          <div className="flex gap-2.5 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 border border-white/10 text-slate-400 rounded-xl text-xs font-bold hover:bg-white/5 transition-all">Annuler</button>
            <button onClick={save} disabled={saving} className={cn('flex-1 py-2.5 rounded-xl text-xs font-black hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2', isRefused ? 'bg-rose-500 text-white' : 'bg-primary text-slate-950')}>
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
// AUDITEUR CARD — redesign dark, logique identique
// ══════════════════════════════════════════════════════════════
const AuditeurCard: React.FC<{ auditeur: AuditeurStats; rank: number; onAction: (id: number) => void }> = ({ auditeur: a, rank, onAction }) => {
  const [expanded, setExpanded] = useState(false);
  const sshPct = a.criteresSsh > 0 ? Math.round((a.sshExecutes / a.criteresSsh) * 100) : 0;
  const xpPct  = (a.xp % 1000) / 10;
  const rankIcon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;
  const sc = scoreBg(a.scoreMoyen);

  return (
    <motion.div layout style={{ borderRadius: 12, border: `0.5px solid ${a.actionsEnRetard > 0 ? 'rgba(248,113,113,0.25)' : D.border}`, background: a.actionsEnRetard > 0 ? 'rgba(248,113,113,0.04)' : '#1a1d26', overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(99,102,241,0.15)', color: '#818cf8', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '0.5px solid rgba(99,102,241,0.2)' }}>
            {a.name.slice(0, 2).toUpperCase()}
          </div>
          <div style={{ position: 'absolute', bottom: -4, right: -4, width: 16, height: 16, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 700, border: `2px solid ${D.page.background}`, background: a.level >= 9 ? '#f59e0b' : a.level >= 6 ? '#a78bfa' : '#4f46e5', color: '#fff' }}>
            {a.level}
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: D.text }}>{a.name}</span>
            {rankIcon && <span style={{ fontSize: 12 }}>{rankIcon}</span>}
            {a.tendanceScore === 'up'   && <ArrowUpRight   size={13} color="#4ade80" />}
            {a.tendanceScore === 'down' && <ArrowDownRight size={13} color="#f87171" />}
            {a.actionsEnRetard > 0 && (
              <span style={{ fontSize: 9, fontWeight: 700, color: '#f87171', background: 'rgba(248,113,113,0.1)', border: '0.5px solid rgba(248,113,113,0.2)', padding: '2px 6px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 3 }}>
                <AlertTriangle size={9} />{a.actionsEnRetard}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <div style={{ width: 64, height: 3, background: '#2a2d3a', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${xpPct}%`, background: '#4f46e5', borderRadius: 2 }} />
            </div>
            <span style={{ fontSize: 9, color: D.muted }}>{a.xp % 1000}/1000 xp</span>
          </div>
        </div>
        <div style={{ padding: '8px 14px', borderRadius: 10, border: `0.5px solid ${sc.border}`, background: sc.bg, textAlign: 'center', flexShrink: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: sc.text, lineHeight: 1 }}>{a.scoreMoyen > 0 ? `${a.scoreMoyen}%` : '—'}</div>
          <div style={{ fontSize: 9, color: sc.text, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: 3 }}>Score</div>
        </div>
        <button onClick={() => setExpanded(v => !v)} style={{ padding: 6, borderRadius: 8, background: 'transparent', border: 'none', cursor: 'pointer', color: D.muted }}>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderTop: `0.5px solid ${D.border}` }}>
        {[
          { lbl: 'Missions', val: a.totalMissions,        sub: `${a.enCours} en cours`,       clr: D.text },
          { lbl: 'Actions',  val: a.actionsOuvertes,      sub: `${a.actionsCloturees} clôt.`, clr: a.actionsEnRetard > 0 ? '#f87171' : '#f59e0b' },
          { lbl: 'Conform.', val: `${a.tauxConformite}%`, sub: a.tendanceScore === 'up' ? `↑${a.deltaScore}pts` : a.tendanceScore === 'down' ? `↓${a.deltaScore}pts` : '—', clr: a.tauxConformite >= 85 ? '#4ade80' : a.tauxConformite >= 70 ? '#f59e0b' : '#f87171' },
          { lbl: 'SSH',      val: `${a.sshExecutes}/${a.criteresSsh}`, sub: `${sshPct}%`,    clr: '#a78bfa' },
        ].map((s, i) => (
          <div key={i} style={{ padding: '10px 0', textAlign: 'center', borderRight: i < 3 ? `0.5px solid ${D.border}` : 'none' }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: s.clr, fontVariantNumeric: 'tabular-nums' }}>{s.val}</div>
            <div style={{ fontSize: 9, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: 3 }}>{s.lbl}</div>
            <div style={{ fontSize: 9, color: D.muted, marginTop: 2 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
            <div style={{ padding: 16, borderTop: `0.5px solid ${D.border}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {a.badges.length > 0 && (
                <div>
                  <span style={{ fontSize: 9, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 8 }}>Badges</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {a.badges.map(b => {
                      const meta = BADGE_META[b]; if (!meta) return null;
                      return (
                        <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', background: '#13161f', borderRadius: 8, border: `0.5px solid ${D.border}` }}>
                          <div className={cn('w-4 h-4 rounded-md flex items-center justify-center', meta.color)}>
                            {React.cloneElement(meta.icon as React.ReactElement<{ className?: string }>, { className: 'w-2.5 h-2.5 text-white' })}
                          </div>
                          <span style={{ fontSize: 9, color: D.muted }}>{meta.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {a.criteresSsh > 0 && (
                <div style={{ padding: 12, background: 'rgba(167,139,250,0.06)', border: '0.5px solid rgba(167,139,250,0.15)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 10, color: D.violet, display: 'flex', alignItems: 'center', gap: 4 }}><Terminal size={11} />SSH exécutés</span>
                    <span style={{ fontSize: 10, fontWeight: 500, color: D.violet }}>{sshPct}%</span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(167,139,250,0.15)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${sshPct}%`, background: D.violet, borderRadius: 2 }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 9, color: D.muted }}>
                    <span>{a.sshExecutes} exécutés</span><span>{a.criteresSsh - a.sshExecutes} restants</span>
                  </div>
                </div>
              )}
              <button onClick={() => onAction(a.id)} style={{ width: '100%', padding: '10px 0', background: 'rgba(245,158,11,0.08)', border: '0.5px solid rgba(245,158,11,0.2)', borderRadius: 10, color: D.amber, fontSize: 12, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Flag size={13} />Créer une action
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// MODAL NOUVELLE ACTION — identique à l'original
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
      await api.post('/actions', { description: form.description, type: form.type, responsable_id: form.responsable_id ? parseInt(form.responsable_id) : null, date_limite: form.date_limite || null, audit_id: null });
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
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-900 dark:text-white">Nouvelle action</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3} placeholder="Description de l'action..." className={cn(inputCls, 'resize-none')} />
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
          <input type="date" value={form.date_limite} onChange={e => setForm(p => ({ ...p, date_limite: e.target.value }))} className={inputCls} />
          {err && <p className="text-[11px] text-rose-500 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-500/5 border border-rose-200 dark:border-rose-500/20 px-3 py-2 rounded-xl"><AlertTriangle className="w-3 h-3 shrink-0" />{err}</p>}
          <div className="flex gap-2.5 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 border border-slate-200 dark:border-white/10 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/5 transition-all">Annuler</button>
            <button onClick={handleSubmit} disabled={saving} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 transition-all disabled:opacity-60">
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
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Chargement du tracker...</span>
      </div>
    </div>
  );

  if (!data) return (
    <div className="flex items-center justify-center py-40 text-slate-400 text-sm">
      Impossible de charger les données.
    </div>
  );

  const sshPct = data.criteresSshTotal > 0 ? Math.round((data.sshExecutesTotal / data.criteresSshTotal) * 100) : 0;
  const scoreEquipe = data.auditeurs.filter(a => a.scoreMoyen > 0).length > 0
    ? Math.round(data.auditeurs.filter(a => a.scoreMoyen > 0).reduce((s, a) => s + a.scoreMoyen, 0) / data.auditeurs.filter(a => a.scoreMoyen > 0).length)
    : 0;

  const ringData = [
    { label: 'Actions',    value: Math.round((1 - data.actionsEnRetard / Math.max(data.actionsOuvertes, 1)) * 100), color: D.green  },
    { label: 'Conformité', value: data.tauxConformiteMoyen, color: D.cyan   },
    { label: 'SSH',        value: sshPct,                   color: D.violet },
  ];

  const sorted = [...data.auditeurs].sort((a, b) =>
    sortBy === 'score' ? b.scoreMoyen - a.scoreMoyen : b.actionsEnRetard - a.actionsEnRetard
  );
  const allBadges = Array.from(new Set(data.auditeurs.flatMap(a => a.badges)));
  const actionsToShow: ActionItem[] = actionsReelles.length > 0 ? actionsReelles.map(a => ({ ...a })) : data.actionsRecentes;
  const refuseesCount = actionsToShow.filter(a => a.statut === 'REFUSEE' && !a.isIgnored).length;

  // ── STYLES DARK ───────────────────────────────────────────
  const tabStyle = (active: boolean): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px',
    fontSize: 12, fontWeight: 500, cursor: 'pointer', border: 'none',
    borderBottom: `2px solid ${active ? D.green : 'transparent'}`,
    background: active ? 'rgba(74,222,128,0.05)' : 'transparent',
    color: active ? D.green : D.muted, borderRadius: '8px 8px 0 0',
    marginBottom: -1, transition: 'all 0.15s',
  });

  const pill = (active: boolean): React.CSSProperties => ({
    padding: '2px 7px', borderRadius: 6, fontSize: 9, fontWeight: 700,
    background: active ? 'rgba(74,222,128,0.15)' : '#13161f',
    color: active ? D.green : D.muted,
  });

  return (
    <div style={{ ...D.page, padding: 24, borderRadius: 16, minHeight: '100vh' }}>

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 500, color: '#fff', letterSpacing: '-0.5px', margin: 0 }}>
            Mon <span style={{ color: D.green }}>Tracker</span>
          </h1>
          <p style={{ fontSize: 13, color: D.muted, marginTop: 4 }}>Suivez votre activité, vos objectifs et gagnez des récompenses.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {/* Score + missions chip */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, ...D.card, padding: '10px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(74,222,128,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingUp size={13} color={D.green} />
              </div>
              <div>
                <div style={{ fontSize: 9, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Score équipe</div>
                <div style={{ fontSize: 14, fontWeight: 500, color: D.green }}>{scoreEquipe > 0 ? `${scoreEquipe}%` : '—'}</div>
              </div>
            </div>
            <div style={{ width: 1, height: 28, background: D.border }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(99,102,241,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={13} color="#818cf8" />
              </div>
              <div>
                <div style={{ fontSize: 9, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Missions / mois</div>
                <div style={{ fontSize: 14, fontWeight: 500, color: '#fff' }}>
                  {data.termineesMonth}<span style={{ fontSize: 11, color: D.muted, marginLeft: 3 }}>/ {data.totalMissions}</span>
                </div>
              </div>
            </div>
          </div>

          {data.alertesActives > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(248,113,113,0.08)', border: '0.5px solid rgba(248,113,113,0.2)', borderRadius: 10, padding: '8px 14px', color: '#f87171', fontSize: 12, fontWeight: 500 }}>
              <Bell size={13} />{data.alertesActives} alerte{data.alertesActives > 1 ? 's' : ''}
            </div>
          )}

          <button onClick={handleRefresh} style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', ...D.card, cursor: 'pointer' }}>
            <RefreshCw size={14} color={refreshing ? D.green : D.muted} className={refreshing ? 'animate-spin' : ''} />
          </button>

          <button onClick={() => setModalActionId(-1)} style={{ display: 'flex', alignItems: 'center', gap: 6, background: D.amber, border: 'none', borderRadius: 10, padding: '8px 16px', color: '#1c0f00', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
            <Plus size={13} />Nouvelle action
          </button>
        </div>
      </div>

      {/* ══ GAUGE + KPIs + CHARTS ══════════════════════════════ */}
      <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 16, marginBottom: 20 }}>

        {/* Gauge */}
        <div style={{ ...D.card, padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
          <GaugeRings rings={ringData} center={ringData[1].value} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
            {ringData.map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: r.color }} />
                  <span style={{ fontSize: 10, color: D.muted }}>{r.label}</span>
                </div>
                <span style={{ fontSize: 13, fontWeight: 500, color: r.color }}>{r.value}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* KPIs + charts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* KPIs 2x2 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {[
              { lbl: 'Missions actives',  val: data.enCours,                   color: D.green,  iconBg: '#052e16', icon: <Clock    size={13} color={D.green}  /> },
              { lbl: 'Conformité moy.',   val: `${data.tauxConformiteMoyen}%`, color: D.amber,  iconBg: '#451a03', icon: <Shield   size={13} color={D.amber}  /> },
              { lbl: 'Actions en retard', val: data.actionsEnRetard,           color: D.red,    iconBg: '#450a0a', icon: <AlertTriangle size={13} color={D.red} /> },
              { lbl: 'SSH couverts',      val: `${sshPct}%`,                   color: D.violet, iconBg: '#2e1065', icon: <Terminal size={13} color={D.violet} /> },
            ].map((k, i) => (
              <div key={i} style={{ ...D.cardSm, padding: 14 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: k.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                  {k.icon}
                </div>
                <div style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4 }}>{k.lbl}</div>
                <div style={{ fontSize: 22, fontWeight: 500, color: k.color }}>{k.val}</div>
              </div>
            ))}
          </div>

          {/* Bar chart + leaderboard */}
          <div style={{ display: 'flex', gap: 14, flex: 1 }}>
            <WeeklyBarChart conformite={data.tauxConformiteMoyen} auditeurs={data.auditeurs} />
            <MiniLeaderboard auditeurs={data.auditeurs} />
          </div>
        </div>
      </div>

      {/* ══ ONGLETS ═════════════════════════════════════════════ */}
      <div style={{ ...D.card, overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ display: 'flex', borderBottom: `0.5px solid ${D.border}`, padding: '4px 16px 0' }}>
          {([
            { id: 'equipe',  icon: <Users  size={13} />, label: 'Équipe',  count: data.auditeurs.length,                                                    extra: null },
            { id: 'actions', icon: <Flag   size={13} />, label: 'Actions', count: actionsToShow.filter(a => !a.isIgnored && a.statut !== 'CLOTUREE').length, extra: refuseesCount },
            { id: 'ssh',     icon: <Terminal size={13} />, label: 'SSH',   count: data.sshExecutesTotal,                                                    extra: null },
          ] as const).map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={tabStyle(activeTab === tab.id)}>
              {tab.icon}{tab.label}
              <span style={pill(activeTab === tab.id)}>{tab.count}</span>
              {tab.extra != null && tab.extra > 0 && (
                <span style={{ fontSize: 9, fontWeight: 700, color: '#f87171', background: 'rgba(248,113,113,0.1)', border: '0.5px solid rgba(248,113,113,0.2)', padding: '2px 6px', borderRadius: 10 }}>
                  🚫 {tab.extra}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* ── ÉQUIPE ── */}
          {activeTab === 'equipe' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Trier :</span>
                {(['score', 'retard'] as const).map(s => (
                  <button key={s} onClick={() => setSortBy(s)} style={{ padding: '4px 12px', borderRadius: 8, fontSize: 10, fontWeight: 500, cursor: 'pointer', border: `0.5px solid ${sortBy === s ? D.green : D.border}`, background: sortBy === s ? 'rgba(74,222,128,0.1)' : 'transparent', color: sortBy === s ? D.green : D.muted }}>
                    {s === 'score' ? '⭐ Score' : '⚠️ Retards'}
                  </button>
                ))}
              </div>

              {sorted.length >= 3 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 4 }}>
                  {sorted.slice(0, 3).map((a, i) => (
                    <div key={a.id} style={{ borderRadius: 10, border: `0.5px solid ${i === 0 ? 'rgba(245,158,11,0.25)' : D.border}`, background: i === 0 ? 'rgba(245,158,11,0.06)' : '#13161f', padding: 14, textAlign: 'center', position: 'relative' }}>
                      <div style={{ position: 'absolute', top: 8, right: 10, fontSize: 14, opacity: 0.7 }}>{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</div>
                      <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(99,102,241,0.15)', color: '#818cf8', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px' }}>
                        {a.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 500, color: D.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name.split(' ')[0]}</div>
                      <div style={{ fontSize: 18, fontWeight: 500, color: a.scoreMoyen >= 85 ? D.green : a.scoreMoyen >= 70 ? D.amber : D.red }}>{a.scoreMoyen > 0 ? `${a.scoreMoyen}%` : '—'}</div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sorted.map((a, i) => <AuditeurCard key={a.id} auditeur={a} rank={i + 1} onAction={id => setModalActionId(id)} />)}
              </div>
            </>
          )}

          {/* ── ACTIONS — logique identique à l'original ── */}
          {activeTab === 'actions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {actionsToShow.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: D.muted, fontSize: 13 }}>Aucune action trouvée.</div>}
              {actionsToShow.map(a => {
                const isRefused = a.statut === 'REFUSEE';
                const borderC = isRefused ? 'rgba(248,113,113,0.25)' : a.statut === 'CLOTUREE' ? 'rgba(74,222,128,0.2)' : a.overdue ? 'rgba(248,113,113,0.2)' : D.border;
                const bgC = isRefused ? 'rgba(248,113,113,0.04)' : a.statut === 'CLOTUREE' ? 'rgba(74,222,128,0.03)' : '#1a1d26';

                return (
                  <motion.div key={a.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    style={{ borderRadius: 12, border: `0.5px solid ${borderC}`, background: bgC, overflow: 'hidden' }}>
                    <div style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: `0.5px solid ${D.border}`, background: '#13161f' }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: isRefused ? '#f87171' : a.statut === 'CLOTUREE' ? '#4ade80' : a.statut === 'EN_COURS' ? '#f59e0b' : a.overdue ? '#f87171' : '#38bdf8', flexShrink: 0 }} />
                      <span style={{ fontSize: 10, fontWeight: 600, color: isRefused ? '#f87171' : a.statut === 'CLOTUREE' ? '#4ade80' : a.statut === 'EN_COURS' ? '#f59e0b' : a.overdue ? '#f87171' : '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {isRefused ? '🚫 Refusée' : a.isIgnored ? 'Ignorée' : a.statut === 'OUVERTE' ? (a.overdue ? '⚠ En retard' : 'Ouverte') : a.statut === 'EN_COURS' ? 'En cours' : 'Clôturée'}
                      </span>
                      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, fontSize: 9, color: D.muted }}>
                        {a.createdBy && <span>✍ {a.createdBy}</span>}
                        {a.assignedBy && <span>👤 {a.assignedBy}</span>}
                        {a.assignedAt && <span>📅 {a.assignedAt}</span>}
                      </div>
                      <span style={{ fontSize: 9, padding: '2px 7px', borderRadius: 6, background: '#13161f', border: `0.5px solid ${D.border}`, color: D.muted }}>{a.type === 'CORRECTIVE' ? 'Corrective' : 'Préventive'}</span>
                    </div>

                    <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: 13, fontWeight: 500, color: a.statut === 'CLOTUREE' || isRefused ? D.muted : D.text, lineHeight: 1.4, textDecoration: a.statut === 'CLOTUREE' || isRefused ? 'line-through' : 'none' }}>
                          {a.description}
                        </p>
                        {isRefused && a.refusalReason && (
                          <div style={{ marginTop: 8, padding: '6px 10px', background: 'rgba(248,113,113,0.06)', border: '0.5px solid rgba(248,113,113,0.15)', borderRadius: 8, display: 'flex', gap: 6 }}>
                            <XCircle size={11} color="#f87171" style={{ flexShrink: 0, marginTop: 2 }} />
                            <p style={{ fontSize: 10, color: '#fca5a5', fontStyle: 'italic' }}>{a.refusalReason}</p>
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 10, color: D.muted }}>{a.responsable && a.responsable !== 'N/A' ? `👤 ${a.responsable}` : <i>Non assigné</i>}</span>
                          {a.zone && a.zone !== 'N/A' && <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 6, background: '#13161f', border: `0.5px solid ${D.border}`, color: D.muted }}>📍 {a.zone}{a.equipement ? ` · ${a.equipement}` : ''}</span>}
                          {a.dateLimite && <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 6, background: a.overdue && a.statut !== 'CLOTUREE' ? 'rgba(248,113,113,0.08)' : '#13161f', border: `0.5px solid ${a.overdue && a.statut !== 'CLOTUREE' ? 'rgba(248,113,113,0.2)' : D.border}`, color: a.overdue && a.statut !== 'CLOTUREE' ? '#f87171' : D.muted }}><Clock size={9} style={{ display: 'inline', marginRight: 3 }} />{a.dateLimite}</span>}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                        {isRefused && !a.isIgnored && (
                          <>
                            <button onClick={() => setAssignTarget(a)} style={{ fontSize: 10, padding: '5px 10px', borderRadius: 8, border: '0.5px solid rgba(56,189,248,0.25)', background: 'rgba(56,189,248,0.08)', color: '#38bdf8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}><Edit2 size={10} />Réaffecter</button>
                            <button onClick={async () => { try { await api.patch(`/actions/${a.id}/ignorer`); setActionsReelles(p => p.map(x => x.id === a.id ? { ...x, isIgnored: true } : x)); } catch { alert('Erreur.'); } }}
                              style={{ fontSize: 10, padding: '5px 10px', borderRadius: 8, border: `0.5px solid ${D.border}`, background: 'transparent', color: D.muted, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}><X size={10} />Ignorer</button>
                          </>
                        )}
                        {!isRefused && !a.isIgnored && a.statut !== 'CLOTUREE' && (
                          <button onClick={async () => { try { await api.patch(`/actions/${a.id}/ignorer`); setActionsReelles(p => p.map(x => x.id === a.id ? { ...x, isIgnored: true } : x)); } catch { alert('Erreur.'); } }}
                            style={{ fontSize: 10, padding: '5px 10px', borderRadius: 8, border: `0.5px solid ${D.border}`, background: 'transparent', color: D.muted, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}><X size={10} />Ignorer</button>
                        )}
                        {a.isIgnored && (
                          <button onClick={async () => { try { await api.patch(`/actions/${a.id}/reactiver`); setActionsReelles(p => p.map(x => x.id === a.id ? { ...x, isIgnored: false } : x)); } catch { alert('Erreur.'); } }}
                            style={{ fontSize: 10, padding: '5px 10px', borderRadius: 8, border: '0.5px solid rgba(245,158,11,0.25)', background: 'rgba(245,158,11,0.08)', color: D.amber, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}><RefreshCw size={10} />Réactiver</button>
                        )}
                        {!a.isIgnored && !isRefused && (
                          <button onClick={() => setAssignTarget(a)} style={{ fontSize: 10, padding: '5px 10px', borderRadius: 8, border: `0.5px solid ${a.statut === 'CLOTUREE' ? 'rgba(74,222,128,0.25)' : (a.responsableId && a.responsable !== 'N/A') ? 'rgba(99,102,241,0.25)' : 'rgba(56,189,248,0.25)'}`, background: a.statut === 'CLOTUREE' ? 'rgba(74,222,128,0.08)' : (a.responsableId && a.responsable !== 'N/A') ? 'rgba(99,102,241,0.08)' : 'rgba(56,189,248,0.08)', color: a.statut === 'CLOTUREE' ? D.green : (a.responsableId && a.responsable !== 'N/A') ? '#818cf8' : '#38bdf8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Edit2 size={10} />{a.statut === 'CLOTUREE' ? 'Valider' : (a.responsableId && a.responsable !== 'N/A') ? 'Vérifier' : 'Affecter'}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* ── SSH — logique identique ── */}
          {activeTab === 'ssh' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                {[
                  { lbl: 'Critères SSH', val: data.criteresSshTotal, color: D.violet, bg: 'rgba(167,139,250,0.06)', border: 'rgba(167,139,250,0.2)' },
                  { lbl: 'Exécutés',     val: data.sshExecutesTotal, color: D.green,  bg: 'rgba(74,222,128,0.06)',  border: 'rgba(74,222,128,0.2)'  },
                  { lbl: 'Couverture',   val: `${sshPct}%`, color: sshPct >= 80 ? D.green : D.amber, bg: sshPct >= 80 ? 'rgba(74,222,128,0.06)' : 'rgba(245,158,11,0.06)', border: sshPct >= 80 ? 'rgba(74,222,128,0.2)' : 'rgba(245,158,11,0.2)' },
                ].map((k, i) => (
                  <div key={i} style={{ borderRadius: 10, border: `0.5px solid ${k.border}`, background: k.bg, padding: 14, textAlign: 'center' }}>
                    <div style={{ fontSize: 22, fontWeight: 500, color: k.color }}>{k.val}</div>
                    <div style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: 4 }}>{k.lbl}</div>
                  </div>
                ))}
              </div>

              {data.auditeurs.filter(a => a.criteresSsh > 0).length === 0 && (
                <div style={{ textAlign: 'center', padding: 32, color: D.muted, fontSize: 13 }}>Aucun critère SSH configuré.</div>
              )}
              {data.auditeurs.filter(a => a.criteresSsh > 0).map(a => {
                const pct = Math.round((a.sshExecutes / a.criteresSsh) * 100);
                const pColor = pct >= 80 ? D.green : pct >= 50 ? D.amber : D.red;
                return (
                  <div key={a.id} style={{ ...D.card, padding: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(99,102,241,0.15)', color: '#818cf8', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {a.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 500, color: D.text }}>{a.name}</span>
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 500, color: pColor }}>{pct}%</span>
                    </div>
                    <div style={{ height: 5, background: '#2a2d3a', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: pColor, borderRadius: 3, transition: 'width 0.7s ease' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 10, color: D.muted }}>
                      <span style={{ color: D.violet, display: 'flex', alignItems: 'center', gap: 4 }}><Terminal size={10} />{a.sshExecutes} exécutés</span>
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
      <div style={{ ...D.card, padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(167,139,250,0.1)', border: '0.5px solid rgba(167,139,250,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Award size={14} color={D.violet} />
            </div>
            <span style={{ fontSize: 14, fontWeight: 500, color: D.text }}>Badges de l'équipe</span>
          </div>
          <span style={{ fontSize: 10, color: D.muted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{allBadges.length} débloqué{allBadges.length !== 1 ? 's' : ''}</span>
        </div>
        {allBadges.length === 0 ? (
          <p style={{ textAlign: 'center', color: D.muted, fontSize: 13, padding: 24 }}>Aucun badge débloqué pour l'instant.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 16 }}>
            {allBadges.map(b => {
              const meta = BADGE_META[b]; if (!meta) return null;
              const owners = data.auditeurs.filter(a => a.badges.includes(b)).map(a => a.name.split(' ')[0]);
              return (
                <div key={b} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center text-white transition-transform hover:scale-110', meta.color)}>
                    {React.cloneElement(meta.icon as React.ReactElement<{ className?: string }>, { className: 'w-5 h-5' })}
                  </div>
                  <span style={{ fontSize: 9, color: D.muted, textAlign: 'center' }}>{meta.label}</span>
                  <span style={{ fontSize: 9, color: '#4b5563', textAlign: 'center' }}>{owners.join(', ')}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ MODALS ══════════════════════════════════════════════ */}
      {modalActionId !== null && (
        <ModalAction auditeurs={data.auditeurs} defaultId={modalActionId > 0 ? modalActionId : undefined}
          onClose={() => setModalActionId(null)} onCreated={() => { setModalActionId(null); handleRefresh(); }} />
      )}
      <AnimatePresence>
        {assignTarget && (
          <AssignModal key={assignTarget.id} action={assignTarget} users={users}
            onClose={() => setAssignTarget(null)}
            onSaved={updated => { handleAssignSaved(assignTarget.id, updated); setAssignTarget(null); }} />
        )}
      </AnimatePresence>
    </div>
  );
};

