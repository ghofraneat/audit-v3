import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar, ClipboardList, Factory, FileText, Users,
  BarChart2, AlertTriangle, CheckCircle2, Clock, Target,
  TrendingUp, TrendingDown, Zap, ChevronRight, Plus,
  RefreshCw, Activity, Search, MapPin,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { cn } from '../../lib/utils';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';

// ══════════════════════════════════════════════════════════════
// HOOK DATA
// ══════════════════════════════════════════════════════════════
function useDashboard() {
  const token = localStorage.getItem('accessToken');
  const [data,    setData]    = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) { setError('Non authentifié'); setLoading(false); return; }
    setLoading(true);
    fetch(`${API}/api/dashboard/manager/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => { if (!r.ok) throw new Error(`Erreur ${r.status}`); return r.json(); })
      .then(d  => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [token]);

  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
const SC = (s: number) => s >= 85 ? '#10b981' : s >= 70 ? '#f59e0b' : '#ef4444';
const getInitials = (name = '') => name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
const formatDate  = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const daysUntil   = (d: string | null) =>
  d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null;

const STATUT: Record<string, { label: string; cls: string }> = {
  CLOTURE:  { label: 'Clôturé',  cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  EN_COURS: { label: 'En cours', cls: 'text-amber-400 bg-amber-500/10 border-amber-500/20'       },
  PLANIFIE: { label: 'Planifié', cls: 'text-blue-400 bg-blue-500/10 border-blue-500/20'           },
  TERMINE:  { label: 'Terminé',  cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  ANNULE:   { label: 'Annulé',   cls: 'text-slate-500 bg-slate-500/10 border-slate-500/20'       },
};

// ══════════════════════════════════════════════════════════════
// TOOLTIP RECHARTS
// ══════════════════════════════════════════════════════════════
const ChartTip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-white/10 rounded-xl px-4 py-3 shadow-2xl text-xs">
      <div className="text-slate-400 font-bold uppercase mb-2">{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2 font-bold">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-300">{p.name}:</span>
          <span className="text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// MODULE TILE
// ══════════════════════════════════════════════════════════════
const ModuleTile: React.FC<{
  icon: React.FC<any>; label: string; desc: string;
  path: string; color: string; badge?: number; idx: number;
}> = ({ icon: Icon, label, desc, path, color, badge, idx }) => {
  const navigate = useNavigate();
  return (
    <motion.button
      onClick={() => navigate(path)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.05, type: 'spring', stiffness: 300, damping: 26 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      className="group relative text-left p-5 bg-slate-900 border border-white/6 rounded-2xl overflow-hidden hover:border-white/14 transition-all duration-200"
    >
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
        style={{ background: `radial-gradient(circle at 30% 30%, ${color}14, transparent 65%)` }} />
      <div className="absolute top-0 left-6 right-6 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, transparent, ${color}70, transparent)` }} />
      <div className="relative z-10 flex flex-col gap-3">
        <div className="flex items-start justify-between">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center"
            style={{ background: `${color}18`, border: `1px solid ${color}28` }}>
            <Icon className="w-5 h-5" style={{ color }} />
          </div>
          {badge !== undefined && badge > 0 && (
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-rose-500 text-white">{badge}</span>
          )}
        </div>
        <div>
          <div className="text-xs font-black text-white uppercase tracking-wider">{label}</div>
          <div className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">{desc}</div>
        </div>
        <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all mt-auto"
          style={{ color }}>
          Accéder <ChevronRight className="w-3 h-3" />
        </div>
      </div>
    </motion.button>
  );
};

// ══════════════════════════════════════════════════════════════
// KPI CARD
// ══════════════════════════════════════════════════════════════
const KpiCard: React.FC<{
  label: string; value: any; icon: React.FC<any>;
  color: string; sub?: string; idx: number;
}> = ({ label, value, icon: Icon, color, sub, idx }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: 0.25 + idx * 0.07, type: 'spring', stiffness: 270, damping: 24 }}
    className="relative bg-slate-900 border border-white/6 rounded-2xl p-5 overflow-hidden group hover:border-white/10 transition-colors"
  >
    <div className="absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-8 group-hover:opacity-15 transition-opacity"
      style={{ background: color }} />
    <div className="relative z-10">
      <div className="flex items-center justify-between mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: `${color}14`, border: `1px solid ${color}22` }}>
          <Icon className="w-4 h-4" style={{ color }} />
        </div>
      </div>
      <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</div>
      <div className="text-3xl font-black text-white font-mono leading-none">{value ?? '—'}</div>
      {sub && <div className="text-[9px] text-slate-600 mt-1.5">{sub}</div>}
    </div>
  </motion.div>
);

// ══════════════════════════════════════════════════════════════
// SECTION LABEL
// ══════════════════════════════════════════════════════════════
const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-2 mb-3">
    <div className="w-1 h-4 rounded-full bg-primary/50" />
    <span className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">{children}</span>
  </div>
);

// ══════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ══════════════════════════════════════════════════════════════
export const Dashboard360: React.FC = () => {
  const { data, loading, error, reload } = useDashboard();
  const navigate = useNavigate();
  const [search,   setSearch]   = useState('');
  const [chartTab, setChartTab] = useState<'area' | 'bar'>('area');

  const kpis         = data?.kpis         || {};
  const evolution    = data?.evolution    || [];
  const missions     = data?.missions     || [];
  const topAuditeurs = data?.topAuditeurs || [];
  const nextAudit    = data?.nextAudit    || null;
  const calEvents: { day: number; statut: string }[] = data?.calendarEvents || [];

  const daysWithEvent = new Set(calEvents.map(e => e.day));
  const today      = new Date().getDate();
  const monthLabel = new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

  const filteredMissions = missions.filter((m: any) =>
    !search ||
    m.entity?.toLowerCase().includes(search.toLowerCase()) ||
    m.auditeur?.toLowerCase().includes(search.toLowerCase())
  );

  const MODULES = [
    { icon: Calendar,      label: 'Planification', desc: "Gérer l'agenda & missions",       path: '/manager/planification', color: '#10b981', badge: kpis.auditsPlanifies },
    { icon: ClipboardList, label: "Plan d'actions", desc: 'Suivre les actions PDCA',         path: '/manager/actions',       color: '#f59e0b', badge: kpis.actionsOuvertes },
    { icon: Factory,       label: 'Cartographie',  desc: 'Zones, lignes & équipements',      path: '/manager/cartographie',  color: '#6366f1' },
    { icon: FileText,      label: 'Rapports',      desc: 'Générer & consulter rapports',      path: '/manager/rapports',      color: '#06b6d4' },
    { icon: BarChart2,     label: 'Missions',       desc: 'Toutes les missions',              path: '/manager/missions',      color: '#8b5cf6', badge: kpis.auditsEnCours },
    { icon: Users,         label: 'Équipes',        desc: 'Auditeurs & responsables',         path: '/manager/equipes',       color: '#ec4899' },
  ];

  const KPIS = [
    { label: 'En cours',        value: kpis.auditsEnCours,   icon: Clock,         color: '#10b981', sub: 'audits actifs' },
    { label: 'Planifiés',       value: kpis.auditsPlanifies, icon: Calendar,      color: '#6366f1', sub: 'à venir' },
    { label: 'Clôturés',        value: kpis.auditsClotures,  icon: CheckCircle2,  color: '#06b6d4', sub: 'ce mois' },
    { label: 'Non-conformités', value: kpis.nonConformites,  icon: AlertTriangle, color: '#ef4444', sub: 'NC ouvertes' },
  ];

  return (
    <div className="space-y-6 pb-12">

      {/* ── HEADER ── */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-1 h-10 rounded-full bg-primary" />
          <div>
            <h1 className="text-2xl font-black text-white uppercase tracking-widest">
              Dashboard <span className="text-primary">360°</span>
            </h1>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{monthLabel} · AuditPro360</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher..."
              className="pl-9 pr-4 py-2.5 bg-slate-900 border border-white/8 rounded-xl text-xs text-white w-44 outline-none focus:border-primary/50 placeholder:text-slate-600 transition-colors" />
          </div>
          <button onClick={reload}
            className="p-2.5 bg-slate-900 border border-white/8 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all">
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </button>
          <button onClick={() => navigate('/manager/planification')}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-slate-950 rounded-xl text-xs font-black uppercase hover:bg-primary/90 transition-all shadow-lg shadow-primary/20">
            <Plus className="w-3.5 h-3.5" />Mission
          </button>
        </div>
      </motion.div>

      {/* ── ACCÈS RAPIDE ── */}
      <div>
        <SectionLabel>Accès rapide aux modules</SectionLabel>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {MODULES.map((m, i) => <ModuleTile key={m.path} {...m} idx={i} />)}
        </div>
      </div>

      {/* ── KPIs ── */}
      <div>
        <SectionLabel>Indicateurs clés</SectionLabel>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {loading
            ? [...Array(4)].map((_, i) => <div key={i} className="h-28 bg-slate-900 border border-white/5 rounded-2xl animate-pulse" />)
            : KPIS.map((k, i) => <KpiCard key={k.label} {...k} idx={i} />)
          }
        </div>
      </div>

      {/* ── GRAPHIQUE + PANNEAU DROIT ── */}
      <div>
        <SectionLabel>Évolution & analyse</SectionLabel>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

          {/* Graphique 7/12 */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
            className="lg:col-span-7 bg-slate-900 border border-white/6 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <div>
                <div className="text-xs font-black text-white uppercase tracking-wider">Évolution mensuelle</div>
                <div className="text-[9px] text-slate-500 mt-0.5">Planifié vs Réalisé</div>
              </div>
              <div className="flex items-center gap-1 bg-slate-800 border border-white/6 rounded-xl p-1">
                {(['area', 'bar'] as const).map(t => (
                  <button key={t} onClick={() => setChartTab(t)}
                    className={cn('px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all',
                      chartTab === t ? 'bg-primary text-slate-950' : 'text-slate-400 hover:text-white')}>
                    {t === 'area' ? 'Tendance' : 'Barres'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-5 px-6 py-2 border-b border-white/3">
              {[{ c: '#10b981', l: 'Réalisé' }, { c: '#6366f1', l: 'Planifié' }].map(x => (
                <div key={x.l} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full" style={{ background: x.c }} />
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{x.l}</span>
                </div>
              ))}
            </div>
            <div className="h-52 px-4 py-4">
              {loading ? (
                <div className="h-full bg-white/3 rounded-xl animate-pulse" />
              ) : evolution.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-700">
                  <BarChart2 className="w-8 h-8 opacity-30" />
                  <span className="text-xs">Aucune donnée</span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  {chartTab === 'area' ? (
                    <AreaChart data={evolution} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                      <defs>
                        <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#475569' }} />
                      <Tooltip content={<ChartTip />} />
                      <Area type="monotone" dataKey="completed" name="Réalisé"  stroke="#10b981" strokeWidth={2} fill="url(#gR)" dot={false} activeDot={{ r: 4, fill: '#10b981' }} />
                      <Area type="monotone" dataKey="planned"   name="Planifié" stroke="#6366f1" strokeWidth={2} fill="url(#gP)" dot={false} activeDot={{ r: 4, fill: '#6366f1' }} />
                    </AreaChart>
                  ) : (
                    <BarChart data={evolution} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#475569' }} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="completed" name="Réalisé"  fill="#10b981" radius={[4,4,0,0]} barSize={12} />
                      <Bar dataKey="planned"   name="Planifié" fill="#6366f1" radius={[4,4,0,0]} barSize={12} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              )}
            </div>
          </motion.div>

          {/* Panneau droit 5/12 */}
          <div className="lg:col-span-5 flex flex-col gap-4">

            {/* Prochain audit */}
            <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.55 }}
              className="relative bg-slate-900 border border-primary/18 rounded-2xl p-5 overflow-hidden flex-1"
              style={{ background: 'linear-gradient(140deg, rgba(16,185,129,0.10), rgba(16,185,129,0.02))' }}>
              <div className="absolute top-0 right-0 w-28 h-28 rounded-full blur-3xl opacity-15" style={{ background: '#10b981' }} />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  <span className="text-[9px] font-black text-primary uppercase tracking-widest">Prochain audit</span>
                </div>
                {loading ? (
                  <div className="space-y-2 animate-pulse">
                    {[...Array(3)].map((_, i) => <div key={i} className="h-3 bg-white/10 rounded" style={{ width: `${70-i*15}%` }} />)}
                  </div>
                ) : nextAudit ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-xs font-black text-primary shrink-0">
                        {getInitials(nextAudit.auditeur)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-white truncate">{nextAudit.auditeur}</div>
                        <div className="text-[9px] text-slate-500 flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5 shrink-0" />{nextAudit.zone}
                        </div>
                      </div>
                    </div>
                    <div className="bg-black/20 border border-white/6 rounded-xl p-3 space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-200 truncate">{nextAudit.equipement} · {nextAudit.type_audit}</div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3 h-3 text-primary shrink-0" />
                        <span className="text-[9px] font-mono text-primary">{formatDate(nextAudit.date_planifiee)}</span>
                        {(() => {
                          const d = daysUntil(nextAudit.date_planifiee);
                          if (d === null || d < 0) return null;
                          return (
                            <span className={cn('text-[8px] font-black px-1.5 py-0.5 rounded ml-auto shrink-0',
                              d === 0 ? 'bg-rose-500/15 text-rose-400' : d <= 3 ? 'bg-amber-500/15 text-amber-400' : 'bg-blue-500/15 text-blue-400')}>
                              {d === 0 ? "Aujourd'hui" : `J-${d}`}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                    <button onClick={() => navigate('/manager/planification')}
                      className="w-full py-2 bg-primary/15 border border-primary/25 text-primary rounded-xl text-[10px] font-bold hover:bg-primary/25 transition-all flex items-center justify-center gap-1">
                      Voir planning <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <CheckCircle2 className="w-8 h-8 text-primary/30 mx-auto mb-2" />
                    <div className="text-xs text-slate-500">Aucun audit planifié.</div>
                    <button onClick={() => navigate('/manager/planification')} className="mt-2 text-[10px] font-bold text-primary hover:underline">Planifier →</button>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Score + NC */}
            <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }}
              className="bg-slate-900 border border-white/6 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Conformité globale</span>
                </div>
                <span className="text-2xl font-black font-mono" style={{ color: SC(kpis.scoreMoyen ?? 0) }}>
                  {loading ? '—' : `${kpis.scoreMoyen ?? 0}%`}
                </span>
              </div>
              <div className="relative h-2 bg-slate-800 rounded-full overflow-hidden mb-1.5">
                <div className="absolute inset-0 opacity-15 rounded-full"
                  style={{ background: 'linear-gradient(90deg,#ef4444,#f59e0b 50%,#10b981)' }} />
                <motion.div initial={{ width: 0 }}
                  animate={{ width: `${kpis.scoreMoyen ?? 0}%` }}
                  transition={{ duration: 1.2, ease: 'easeOut', delay: 0.9 }}
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ background: SC(kpis.scoreMoyen ?? 0) }} />
              </div>
              <div className="flex justify-between text-[8px] text-slate-700 font-bold mb-4">
                <span>0%</span><span className="text-amber-700">70%</span><span className="text-emerald-700">85%</span><span>100%</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-amber-500/6 border border-amber-500/15 rounded-xl">
                <div>
                  <div className="text-[9px] text-amber-400 font-black uppercase tracking-widest mb-0.5">Actions NC</div>
                  <div className={cn('text-xl font-black font-mono', (kpis.actionsOuvertes ?? 0) > 0 ? 'text-amber-400' : 'text-slate-600')}>
                    {loading ? '—' : kpis.actionsOuvertes ?? 0}
                  </div>
                </div>
                <button onClick={() => navigate('/manager/actions')}
                  className="flex items-center gap-1.5 px-3 py-2 bg-amber-500/12 border border-amber-500/20 text-amber-400 rounded-xl text-[9px] font-bold hover:bg-amber-500/20 transition-all">
                  <Zap className="w-3 h-3" />Gérer
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* ── CALENDRIER + MISSIONS + TOP AUDITEURS ── */}
      <div>
        <SectionLabel>Suivi opérationnel</SectionLabel>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* Calendrier 1/3 */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }}
            className="bg-slate-900 border border-white/6 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Calendrier</span>
              </div>
              <button onClick={() => navigate('/manager/planification')}
                className="text-[9px] font-bold text-primary hover:underline flex items-center gap-0.5">
                Planning <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-7 mb-1">
              {['L','M','M','J','V','S','D'].map((d, i) => (
                <div key={i} className="text-center text-[7px] font-black text-slate-700 uppercase py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {Array.from({ length: 31 }).map((_, i) => {
                const day = i + 1;
                const ev  = calEvents.find(e => e.day === day);
                const isToday = day === today;
                const dotColor = ev?.statut === 'CLOTURE' ? '#10b981' : ev?.statut === 'EN_COURS' ? '#f59e0b' : '#6366f1';
                return (
                  <div key={i} onClick={() => navigate('/manager/planification')}
                    className={cn('aspect-square rounded-lg flex flex-col items-center justify-center text-[10px] font-bold cursor-pointer transition-all gap-0.5',
                      isToday ? 'bg-primary text-slate-950 shadow shadow-primary/30' :
                      ev      ? 'bg-white/5 text-white hover:bg-white/8' :
                      'text-slate-700 hover:bg-white/4 hover:text-slate-400')}>
                    {day}
                    {ev && !isToday && <div className="w-1 h-1 rounded-full" style={{ background: dotColor }} />}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-4 pt-3 border-t border-white/5">
              {[{c:'#10b981',l:'Clôturé'},{c:'#f59e0b',l:'En cours'},{c:'#6366f1',l:'Planifié'}].map(x => (
                <div key={x.l} className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: x.c }} />
                  <span className="text-[8px] text-slate-500 font-bold">{x.l}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Missions récentes 6/12 */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
            className="bg-slate-900 border border-white/6 rounded-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 shrink-0">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-slate-400" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Missions récentes</span>
              </div>
              <button onClick={() => navigate('/manager/missions')}
                className="text-[9px] font-bold text-primary hover:underline flex items-center gap-0.5">
                Tout voir <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="flex-1 divide-y divide-white/4 overflow-auto">
              {loading ? (
                <div className="p-5 space-y-3">
                  {[...Array(5)].map((_, i) => <div key={i} className="h-9 bg-white/3 rounded-xl animate-pulse" />)}
                </div>
              ) : filteredMissions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-slate-700">
                  <ClipboardList className="w-8 h-8 mb-2 opacity-30" />
                  <span className="text-xs">{search ? 'Aucun résultat' : 'Aucune mission'}</span>
                </div>
              ) : filteredMissions.slice(0, 7).map((m: any, i: number) => {
                const s = STATUT[m.statut] || { label: m.statut, cls: 'text-slate-400 bg-slate-500/10 border-slate-500/20' };
                return (
                  <div key={i} className="flex items-center gap-3 px-6 py-4 hover:bg-white/3 transition-all">
                    <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/6 flex items-center justify-center text-[9px] font-black text-slate-400 shrink-0">
                      {getInitials(m.auditeur)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold text-slate-200 truncate">{m.entity}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {m.zone && m.zone !== 'N/A' && (
                          <span className="text-[8px] text-slate-600 flex items-center gap-0.5">
                            <MapPin className="w-2 h-2" />{m.zone}
                          </span>
                        )}
                        <span className="text-[8px] text-slate-600">{m.auditeur}</span>
                      </div>
                    </div>
                    <span className="text-[8px] font-black text-slate-600 uppercase hidden sm:block shrink-0">{m.type}</span>
                    <span className={cn('text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border shrink-0', s.cls)}>{s.label}</span>
                    <span className="text-[10px] font-black font-mono w-9 text-right shrink-0"
                      style={{ color: m.score > 0 ? SC(m.score) : '#334155' }}>
                      {m.score > 0 ? `${m.score}%` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
            {filteredMissions.length > 7 && (
              <div className="px-5 py-3 border-t border-white/5 shrink-0">
                <button onClick={() => navigate('/manager/missions')}
                  className="w-full text-[9px] font-bold text-primary hover:underline flex items-center justify-center gap-1">
                  +{filteredMissions.length - 7} missions <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </motion.div>

          {/* Top auditeurs 3/12 */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }}
            className="bg-slate-900 border border-white/6 rounded-2xl p-6 flex flex-col">
            <div className="flex items-center gap-2 mb-4 shrink-0">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Top auditeurs</span>
            </div>
            {loading ? (
              <div className="space-y-2 flex-1">
                {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-white/3 rounded-xl animate-pulse" />)}
              </div>
            ) : topAuditeurs.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-slate-700 text-xs">Aucune donnée</div>
            ) : (
              <div className="space-y-2 flex-1">
                {topAuditeurs.slice(0, 5).map((a: any, i: number) => {
                  const palette = ['#10b981','#6366f1','#f59e0b','#06b6d4','#ec4899'];
                  const c = palette[i] || '#475569';
                  return (
                    <div key={a.id} className="flex items-center gap-3 p-4 bg-white/3 border border-white/4 rounded-xl hover:bg-white/5 transition-colors">
                      <span className="text-[9px] font-black text-slate-700 w-3 shrink-0">{i+1}</span>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black shrink-0"
                        style={{ background:`${c}20`, color:c, border:`1px solid ${c}28` }}>
                        {getInitials(a.name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-slate-300 truncate">{a.name}</div>
                        <div className="text-[9px] text-slate-600 mt-0.5">{a.nbAudits ?? 0} audits</div>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-[10px] font-black font-mono" style={{ color: SC(a.score) }}>{a.score}%</span>
                        <div className="w-14 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full rounded-full" style={{ width:`${a.score}%`, background: SC(a.score) }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button onClick={() => navigate('/manager/equipes')}
              className="mt-4 w-full py-2 bg-white/3 border border-white/6 text-slate-400 rounded-xl text-[9px] font-bold hover:bg-white/6 hover:text-white transition-all flex items-center justify-center gap-1.5 shrink-0">
              <Users className="w-3 h-3" />Voir toutes les équipes
            </button>
          </motion.div>

        </div>
      </div>

    </div>
  );
};