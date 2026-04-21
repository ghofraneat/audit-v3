// src/pages/manager/PerformanceIA.tsx
// Données réelles depuis /api/ai/performance — plus rien de hardcodé
import React, { useEffect, useState, useCallback } from 'react';
import {
  BrainCircuit, Activity, Zap, ShieldCheck, Clock,
  Loader2, AlertCircle, RefreshCw, TrendingUp, TrendingDown,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────
interface PerfData {
  kpis: {
    propositions_validees:  number | null;
    alertes_pertinentes:    number | null;
    temps_moyen_analyse_s:  number | null;
    confiance_moyenne:      number | null;
  };
  evolution: {
    mois: string;
    score_moyen:    number | null;
    nb_audits:      number;
    taux_reussite:  number | null;
  }[];
  systemInfo: {
    modele:           string;
    version:          string;
    derniereMaj:      string;
    apprentissage:    string;
    precision:        number | null;
    totalAuditsAnalyses: number;
  };
  logs: {
    time: string;
    msg: string;
    status: 'OK' | 'WARN' | 'ERR';
  }[];
}

// ── KPI Card ───────────────────────────────────────────────────
const KpiCard: React.FC<{
  label: string;
  value: string | null;
  icon: React.ReactNode;
  color: 'green' | 'blue' | 'amber' | 'purple';
  loading: boolean;
  trend?: number | null;
}> = ({ label, value, icon, color, loading, trend }) => {
  const colors = {
    green:  { border: 'border-emerald-500', text: 'text-emerald-500', bg: 'bg-emerald-500/10', icon: 'text-emerald-400' },
    blue:   { border: 'border-blue-500',    text: 'text-blue-500',    bg: 'bg-blue-500/10',    icon: 'text-blue-400'    },
    amber:  { border: 'border-amber-500',   text: 'text-amber-500',   bg: 'bg-amber-500/10',   icon: 'text-amber-400'   },
    purple: { border: 'border-violet-500',  text: 'text-violet-500',  bg: 'bg-violet-500/10',  icon: 'text-violet-400'  },
  }[color];

  return (
    <div className={cn(
      'bg-white dark:bg-dark-surface rounded-3xl border-t-4 border-x border-b p-6 shadow-sm flex flex-col gap-4',
      colors.border,
      'border-x-slate-100 border-b-slate-100 dark:border-x-white/8 dark:border-b-white/8',
    )}>
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">{label}</span>
        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', colors.bg)}>
          <span className={cn('w-5 h-5', colors.icon)}>{icon}</span>
        </div>
      </div>
      {loading ? (
        <div className="h-10 flex items-center">
          <Loader2 className="w-5 h-5 animate-spin text-slate-300" />
        </div>
      ) : (
        <div className="flex items-end gap-3">
          <span className={cn('text-4xl font-black font-mono tracking-tight', colors.text)}>
            {value ?? '—'}
          </span>
          {trend !== null && trend !== undefined && (
            <span className={cn(
              'flex items-center gap-0.5 text-xs font-bold mb-1',
              trend >= 0 ? 'text-emerald-500' : 'text-rose-500',
            )}>
              {trend >= 0
                ? <TrendingUp className="w-3.5 h-3.5" />
                : <TrendingDown className="w-3.5 h-3.5" />
              }
              {Math.abs(trend)}%
            </span>
          )}
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const PerformanceIA: React.FC = () => {
  const [data,    setData]    = useState<PerfData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const fetchPerf = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data: res } = await api.get('/ai/performance');
      setData(res);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Impossible de charger les métriques IA.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchPerf(); }, [fetchPerf]);

  const kpis = data?.kpis;
  const sysInfo = data?.systemInfo;
  const evolution = data?.evolution || [];
  const logs = data?.logs || [];

  // Calcul tendance (dernier mois vs avant-dernier)
  const getTrend = (): number | null => {
    if (evolution.length < 2) return null;
    const last  = evolution[evolution.length - 1]?.score_moyen;
    const prev  = evolution[evolution.length - 2]?.score_moyen;
    if (!last || !prev) return null;
    return Math.round(((last - prev) / prev) * 100);
  };

  return (
    <div className="space-y-8">

      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Performance <span className="text-primary">IA</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            Métriques et évolution du Système Intelligent AuditPRO360.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchPerf}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/8 rounded-2xl text-xs font-bold text-slate-500 hover:bg-slate-50 dark:hover:bg-white/5 transition-all disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            Actualiser
          </button>

          {!loading && !error && (
            <div className="flex items-center gap-2.5 px-5 py-3 bg-emerald-500 text-white rounded-2xl text-sm font-bold shadow-lg shadow-emerald-500/20">
              <Zap className="w-4 h-4 animate-pulse" />
              {sysInfo?.totalAuditsAnalyses
                ? `${sysInfo.totalAuditsAnalyses} audits analysés`
                : 'Système Actif'}
            </div>
          )}
        </div>
      </div>

      {/* ERREUR */}
      {error && (
        <div className="flex items-center gap-3 p-4 bg-rose-500/5 border border-rose-500/20 rounded-2xl text-rose-500">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <div>
            <p className="text-sm font-bold">{error}</p>
            <p className="text-[10px] text-rose-400 mt-0.5">
              Vérifiez que l'endpoint <code>/api/ai/performance</code> existe dans votre backend.
            </p>
          </div>
        </div>
      )}

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <KpiCard
          label="% Propositions validées"
          value={kpis?.propositions_validees != null ? `${kpis.propositions_validees}%` : null}
          color="green"
          icon={<ShieldCheck className="w-5 h-5" />}
          loading={loading}
        />
        <KpiCard
          label="Alertes pertinentes"
          value={kpis?.alertes_pertinentes != null ? `${kpis.alertes_pertinentes}%` : null}
          color="blue"
          icon={<Activity className="w-5 h-5" />}
          loading={loading}
        />
        <KpiCard
          label="Temps moy. analyse"
          value={kpis?.temps_moyen_analyse_s != null ? `${kpis.temps_moyen_analyse_s}s` : null}
          color="amber"
          icon={<Clock className="w-5 h-5" />}
          loading={loading}
        />
        <KpiCard
          label="Score moyen audits"
          value={kpis?.confiance_moyenne != null ? `${kpis.confiance_moyenne}%` : null}
          color="purple"
          icon={<BrainCircuit className="w-5 h-5" />}
          loading={loading}
          trend={getTrend()}
        />
      </div>

      {/* GRAPHIQUE ÉVOLUTION */}
      <div className="bg-white dark:bg-dark-surface rounded-3xl border border-slate-100 dark:border-white/8 p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Évolution Performance IA</h3>
            <p className="text-xs text-slate-400 font-medium mt-1">
              Score moyen et taux de réussite par mois — données réelles.
            </p>
          </div>
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Score moyen</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Taux réussite</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : evolution.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center gap-3 text-slate-400">
            <BrainCircuit className="w-10 h-10 opacity-20" />
            <p className="text-sm">Pas encore de données d'évolution.</p>
            <p className="text-xs text-center max-w-xs">
              Le graphique s'alimentera automatiquement dès que des audits seront réalisés.
            </p>
          </div>
        ) : (
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={evolution} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradScore" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#10b981" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradTaux" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.08} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border-tertiary, #f1f5f9)" />
                <XAxis
                  dataKey="mois"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={v => {
                    const [y, m] = v.split('-');
                    return new Date(+y, +m - 1).toLocaleDateString('fr-FR', { month: 'short' });
                  }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[0, 100]}
                  tickFormatter={v => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '16px',
                    border: '0.5px solid var(--color-border-secondary, #e2e8f0)',
                    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
                    background: 'var(--color-background-primary, #fff)',
                  }}
                  formatter={(value: any, name: string) => [
                    `${Math.round(value)}%`,
                    name === 'score_moyen' ? 'Score moyen' : 'Taux réussite',
                  ]}
                  labelFormatter={label => {
                    const [y, m] = label.split('-');
                    return new Date(+y, +m - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score_moyen"
                  name="score_moyen"
                  stroke="#10b981"
                  strokeWidth={3}
                  fill="url(#gradScore)"
                  dot={false}
                  activeDot={{ r: 5, fill: '#10b981' }}
                  connectNulls
                />
                <Area
                  type="monotone"
                  dataKey="taux_reussite"
                  name="taux_reussite"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  strokeDasharray="8 4"
                  fill="url(#gradTaux)"
                  dot={false}
                  activeDot={{ r: 5, fill: '#3b82f6' }}
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ÉTAT MODÈLE + LOGS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* État du modèle */}
        <div className="lg:col-span-2 bg-slate-900 dark:bg-white/5 rounded-3xl p-8 text-white relative overflow-hidden shadow-xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-primary/8 rounded-full -mr-40 -mt-40" />
          <div className="relative z-10 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                <BrainCircuit className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-bold">État du Système IA</h3>
                {loading ? (
                  <div className="flex items-center gap-2 mt-1">
                    <Loader2 className="w-3 h-3 animate-spin text-white/40" />
                    <span className="text-sm text-white/40">Chargement...</span>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 mt-1">
                    {sysInfo?.modele || 'Gemini 1.5 Flash'} · {sysInfo?.version || 'v1.0'}
                    {sysInfo?.derniereMaj && ` · Mis à jour : ${sysInfo.derniereMaj}`}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="text-[9px] font-black text-primary uppercase tracking-widest">Apprentissage</div>
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white/40" />
                ) : (
                  <>
                    <div className="text-xl font-black font-mono">
                      {sysInfo?.apprentissage || 'CONTINU'}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Le modèle analyse vos données réelles à chaque appel.
                    </p>
                  </>
                )}
              </div>

              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Score global</div>
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white/40" />
                ) : (
                  <>
                    <div className="text-xl font-black font-mono text-emerald-400">
                      {kpis?.confiance_moyenne != null ? `${kpis.confiance_moyenne}%` : '—'}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Score moyen sur les {sysInfo?.totalAuditsAnalyses || 0} audits des 90 derniers jours.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Logs système */}
        <div className="bg-white dark:bg-dark-surface rounded-3xl border border-slate-100 dark:border-white/8 p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-5">Activité récente</h3>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              <Activity className="w-8 h-8 opacity-20 mx-auto mb-2" />
              <p className="text-xs">Aucune activité récente.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {logs.map((log, i) => (
                <div key={i} className="flex items-start justify-between py-3 border-b border-slate-50 dark:border-white/5 last:border-0 gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="text-[10px] font-mono font-bold text-slate-400 shrink-0 mt-0.5">
                      {log.time}
                    </span>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-snug">
                      {log.msg}
                    </span>
                  </div>
                  <span className={cn(
                    'text-[9px] font-black font-mono shrink-0',
                    log.status === 'OK'   ? 'text-emerald-500'
                    : log.status === 'WARN' ? 'text-amber-500'
                    : 'text-rose-500',
                  )}>
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={fetchPerf}
            className="w-full mt-4 py-2.5 bg-slate-50 dark:bg-white/5 text-slate-400 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-white/8 transition-all"
          >
            Actualiser l'activité
          </button>
        </div>
      </div>
    </div>
  );
};

