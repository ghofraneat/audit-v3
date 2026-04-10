import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList, Calendar as CalendarIcon, CheckCircle2,
  AlertTriangle, TrendingUp, TrendingDown, Clock,
  Search, ChevronRight, Zap, Users, Target,
  ArrowUpRight, Activity, BarChart2
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts';
import { cn } from '../../lib/utils';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';

// ── Hook data ────────────────────────────────────────────────
function useDashboard() {
  // ✅ Même source que api.ts (tokenStorage.setAccess lors du login)
  const token = localStorage.getItem('accessToken');
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    if (!token) {
      setError('Non authentifié');
      setLoading(false);
      return;
    }
    fetch(`${API}/api/dashboard/manager/stats`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async r => {
        if (!r.ok) throw new Error(`Erreur ${r.status}`);
        return r.json();
      })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [token]);

  return { data, loading, error };
}

// ── Helpers ──────────────────────────────────────────────────
function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function getInitials(name = '') {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

const STATUS_MAP: Record<string, { label: string; dot: string; text: string }> = {
  CLOTURE:   { label: 'Clôturé',  dot: 'bg-emerald-500', text: 'text-emerald-600' },
  EN_COURS:  { label: 'En cours', dot: 'bg-blue-500',    text: 'text-blue-600'    },
  PLANIFIE:  { label: 'Planifié', dot: 'bg-amber-400',   text: 'text-amber-600'   },
  TERMINE:   { label: 'Terminé',  dot: 'bg-emerald-500', text: 'text-emerald-600' },
  ANNULE:    { label: 'Annulé',   dot: 'bg-slate-400',   text: 'text-slate-500'   },
};

// ── KPI Card ─────────────────────────────────────────────────
function KpiCard({ label, value, trend, icon: Icon, accent, delay = 0 }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: 'easeOut' }}
      whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(0,0,0,0.08)' }}
      className="bg-white dark:bg-dark-surface p-6 rounded-[28px] border border-slate-100 dark:border-white/5 shadow-sm relative overflow-hidden group cursor-default"
    >
      <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-15 group-hover:opacity-25 transition-opacity"
        style={{ background: accent }} />
      <div className="flex items-start justify-between relative z-10">
        <div className="space-y-4">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110"
            style={{ background: accent + '18' }}>
            <Icon className="w-5 h-5" style={{ color: accent }} />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</div>
            <div className="text-3xl font-display font-black text-slate-900 dark:text-white">{value}</div>
          </div>
        </div>
        {trend !== undefined && (
          <div className={cn(
            'flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold mt-1',
            trend >= 0
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
              : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
          )}>
            {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ── Score Bar ─────────────────────────────────────────────────
function ScoreBar({ score }: { score: number }) {
  const color = score >= 85 ? '#10b981' : score >= 70 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
          style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="text-xs font-black" style={{ color }}>{score}%</span>
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────
export const Dashboard360: React.FC = () => {
  const { data, loading, error } = useDashboard();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const kpis = data?.kpis || {};
  const evolution = data?.evolution || [];
  const missions  = data?.missions  || [];
  const topAuditeurs = data?.topAuditeurs || [];
  const nextAudit = data?.nextAudit || null;
  const calendarEvents: { day: number; statut: string }[] = data?.calendarEvents || [];

  const filteredMissions = missions.filter(m =>
    !search ||
    m.entity?.toLowerCase().includes(search.toLowerCase()) ||
    m.auditeur?.toLowerCase().includes(search.toLowerCase())
  );

  // Jours du mois avec événements
  const daysWithEvent = new Set(calendarEvents.map(e => e.day));
  const today = new Date().getDate();

  return (
    <div className="space-y-8 pb-12">

      {/* ── Header ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-1">
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Dashboard <span className="text-primary">Global</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">
            Bienvenue sur AuditPro360. Voici l'état de vos missions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher une mission..."
              className="pl-11 pr-4 py-3 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none w-64 focus:ring-4 focus:ring-primary/5 transition-all"
            />
          </div>
          <button
            onClick={() => navigate('/manager/missions')}
            className="p-3 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
          >
            <ArrowUpRight className="w-5 h-5" />
          </button>
        </div>
      </motion.div>

      {/* ── KPIs ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-[28px] border border-slate-100 p-6 h-36 animate-pulse">
              <div className="w-11 h-11 bg-slate-100 rounded-2xl mb-4" />
              <div className="w-16 h-3 bg-slate-100 rounded mb-2" />
              <div className="w-12 h-7 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard label="Audits en cours"  value={kpis.auditsEnCours   ?? '—'} icon={Clock}         accent="#00C853" delay={0}    />
          <KpiCard label="Audits planifiés" value={kpis.auditsPlanifies ?? '—'} icon={CalendarIcon}  accent="#FFB300" delay={0.07} />
          <KpiCard label="Audits clôturés"  value={kpis.auditsClotures  ?? '—'} icon={CheckCircle2}  accent="#10b981" delay={0.14} />
          <KpiCard label="Non-conformités"  value={kpis.nonConformites  ?? '—'} icon={AlertTriangle} accent="#ef4444" delay={0.21} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* ── Graphique évolution ── */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-2 bg-white dark:bg-dark-surface rounded-[32px] border border-slate-100 dark:border-white/5 p-8 shadow-sm"
        >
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
          <div className="h-[300px]">
            {loading ? (
              <div className="h-full bg-slate-50 rounded-2xl animate-pulse" />
            ) : evolution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                Aucune donnée disponible
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={evolution}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip
                    cursor={{ fill: 'rgba(0,200,83,0.05)' }}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="completed" name="Réalisé" fill="#00C853" radius={[6, 6, 0, 0]} barSize={20} />
                  <Bar dataKey="planned"   name="Planifié" fill="#FFB300" radius={[6, 6, 0, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </motion.div>

        {/* ── Panneau droit ── */}
        <div className="space-y-6">

          {/* Prochain audit */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-primary rounded-[28px] p-6 text-white shadow-2xl shadow-primary/20 relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full -mr-24 -mt-24 blur-3xl group-hover:scale-110 transition-transform" />
            <div className="relative z-10 space-y-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-white/60">
                {nextAudit ? 'Prochain audit planifié' : 'Aucun audit planifié'}
              </div>
              {loading ? (
                <div className="space-y-2">
                  <div className="w-32 h-4 bg-white/20 rounded animate-pulse" />
                  <div className="w-24 h-3 bg-white/10 rounded animate-pulse" />
                </div>
              ) : nextAudit ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center font-black text-lg">
                      {getInitials(nextAudit.auditeur)}
                    </div>
                    <div>
                      <div className="font-black text-base">{nextAudit.auditeur}</div>
                      <div className="text-xs text-white/70">{nextAudit.zone}</div>
                    </div>
                  </div>
                  <div className="p-3 bg-white/10 rounded-2xl border border-white/10">
                    <div className="text-sm font-bold mb-1">{nextAudit.equipement} — {nextAudit.type_audit}</div>
                    <div className="text-[11px] font-mono opacity-80">
                      📅 {formatDate(nextAudit.date_planifiee)}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-sm text-white/70">Tous les audits sont à jour.</div>
              )}
              <button
                onClick={() => navigate('/manager/planification')}
                className="w-full py-2.5 bg-white text-primary rounded-xl font-bold text-xs hover:bg-white/90 transition-all"
              >
                Voir le planning →
              </button>
            </div>
          </motion.div>

          {/* Calendrier */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white dark:bg-dark-surface rounded-[28px] border border-slate-100 dark:border-white/5 p-6 shadow-sm"
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-display font-bold text-slate-900 dark:text-white">Calendrier</h4>
              <button
                onClick={() => navigate('/manager/planification')}
                className="text-[10px] font-bold text-primary uppercase tracking-widest"
              >Voir tout</button>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 31 }).map((_, i) => {
                const day = i + 1;
                const hasEvent = daysWithEvent.has(day);
                const isToday = day === today;
                return (
                  <div key={i} className={cn(
                    'aspect-square rounded-lg flex items-center justify-center text-[10px] font-bold transition-all cursor-pointer',
                    isToday  ? 'bg-primary text-white shadow-lg shadow-primary/20' :
                    hasEvent ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' :
                    'text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5'
                  )}>
                    {day}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Stats supplémentaires ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="bg-white dark:bg-dark-surface rounded-[28px] border border-slate-100 dark:border-white/5 p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center">
              <Target className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500">Score moyen</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {loading ? '—' : `${kpis.scoreMoyen ?? 0}%`}
              </div>
            </div>
          </div>
          <ScoreBar score={kpis.scoreMoyen ?? 0} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white dark:bg-dark-surface rounded-[28px] border border-slate-100 dark:border-white/5 p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center">
              <Activity className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500">Actions ouvertes</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {loading ? '—' : kpis.actionsOuvertes ?? 0}
              </div>
            </div>
          </div>
          <button
            onClick={() => navigate('/manager/actions')}
            className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
          >
            Voir les actions <ChevronRight className="w-3 h-3" />
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="bg-white dark:bg-dark-surface rounded-[28px] border border-slate-100 dark:border-white/5 p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Users className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-xs font-bold text-slate-500">Top auditeurs</div>
          </div>
          {loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-4 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : topAuditeurs.length === 0 ? (
            <div className="text-xs text-slate-400">Aucune donnée</div>
          ) : (
            <div className="space-y-2">
              {topAuditeurs.slice(0, 3).map((a, i) => (
                <div key={a.id} className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-slate-400 w-4">{i + 1}</span>
                  <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center text-[9px] font-black text-emerald-700">
                    {getInitials(a.name)}
                  </div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex-1 truncate">{a.name}</span>
                  <span className="text-[10px] font-black text-emerald-600">{a.score}%</span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* ── Table missions récentes ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-100 dark:border-white/5 overflow-hidden shadow-sm"
      >
        <div className="p-8 border-b border-slate-50 dark:border-white/5 flex items-center justify-between">
          <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Missions Récentes</h3>
          <button
            onClick={() => navigate('/manager/missions')}
            className="flex items-center gap-2 text-xs font-bold text-primary hover:underline"
          >
            Toutes les missions <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="p-8 space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-10 bg-slate-50 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredMissions.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            {search ? 'Aucune mission trouvée.' : 'Aucune mission pour le moment.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 dark:bg-white/2">
                  {['Entité', 'Auditeur', 'Type', 'Statut', 'Score'].map(h => (
                    <th key={h} className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                {filteredMissions.map((m, i) => {
                  const s = STATUS_MAP[m.statut] || { label: m.statut, dot: 'bg-slate-400', text: 'text-slate-500' };
                  const scoreColor = m.score >= 85 ? 'text-emerald-500' : m.score >= 70 ? 'text-amber-500' : m.score > 0 ? 'text-red-500' : 'text-slate-400';
                  return (
                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-white/2 transition-all">
                      <td className="px-8 py-5">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{m.entity}</div>
                        {m.zone && m.zone !== 'N/A' && (
                          <div className="text-[10px] text-slate-400">{m.zone}</div>
                        )}
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[10px] font-bold text-slate-500">
                            {getInitials(m.auditeur)}
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{m.auditeur}</span>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <span className="text-xs font-bold text-slate-500">{m.type}</span>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-2">
                          <div className={cn('w-1.5 h-1.5 rounded-full', s.dot)} />
                          <span className={cn('text-xs font-bold', s.text)}>{s.label}</span>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <span className={cn('text-sm font-mono font-black', scoreColor)}>
                          {m.score > 0 ? `${m.score}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
};