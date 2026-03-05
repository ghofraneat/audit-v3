import React, { useEffect, useState } from 'react';
import {
  BarChart3, AlertTriangle, ShieldAlert, Loader2, AlertCircle, ClipboardCheck,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { ClipboardList } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────
interface Kpis {
  conformite:      number;
  auditsThisMonth: number;
  auditsTermines:  number;
  auditsEnCours:   number;
  actionsOuvertes: number;
  scoreRisque:     number;
}
interface ZoneEvol  { name: string; avs: number; bbs: number; intA: number; intB: number; }
interface ZoneConf  { label: string; val: number; }
interface RecentAudit {
  auditeur:   string;
  equipement: string;
  zone:       string;
  type:       string;
  statut:     string;
  score:      number;
  time:       string;
}
interface SuperviseurData {
  kpis:           Kpis;
  evolutionZone:  ZoneEvol[];
  conformiteZone: ZoneConf[];
  recentActivity: RecentAudit[];
}

// ── Couleurs zone ──────────────────────────────────────────────
const ZONE_COLORS: Record<string, string> = {
  'AVS CMS2':        'bg-teal-400',
  'BBS CMS2':        'bg-indigo-400',
  'Intégration AVS': 'bg-sky-400',
  'Intégration BBS': 'bg-amber-400',
};

const STATUT_COLOR: Record<string, string> = {
  CLOTURE:  'text-emerald-400 bg-emerald-400/10',
  EN_COURS: 'text-sky-400 bg-sky-400/10',
  ECHOUE:   'text-rose-400 bg-rose-400/10',
};

export const SuperviseurDashboard: React.FC = () => {
  const [data,    setData]    = useState<SuperviseurData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    api.get<SuperviseurData>('/dashboard/superviseur/stats')
      .then(r => setData(r.data))
      .catch(e => {
        console.error(e);
        setError('Impossible de charger les données.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-24 gap-3 text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
      <span className="font-medium">Chargement...</span>
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
      <AlertCircle className="w-4 h-4" /> {error}
    </div>
  );

  if (!data) return null;

  const { kpis, evolutionZone, conformiteZone, recentActivity } = data;

  const kpiCards = [
    {
      icon: BarChart3, value: `${kpis.conformite}%`,
      label: 'Conformité Moyenne',
      trend: '↑ +2.3%', trendColor: 'text-emerald-400 bg-emerald-400/10',
      color: 'text-teal-400', bg: 'bg-teal-500/20', glow: 'bg-teal-500/10',
    },
    {
      icon: ClipboardList, value: kpis.auditsThisMonth,
      label: 'Audits ce mois',
      trend: `↑ +${kpis.auditsEnCours}`, trendColor: 'text-sky-400 bg-sky-400/10',
      color: 'text-sky-400', bg: 'bg-sky-500/20', glow: 'bg-sky-500/10',
    },
    {
      icon: AlertTriangle, value: kpis.actionsOuvertes,
      label: 'Actions ouvertes',
      trend: `↑ +4`, trendColor: 'text-rose-400 bg-rose-400/10',
      color: 'text-rose-400', bg: 'bg-rose-500/20', glow: 'bg-rose-500/10',
    },
    {
      icon: ShieldAlert, value: kpis.scoreRisque,
      label: 'Score Risque Global',
      trend: 'stable', trendColor: 'text-slate-400 bg-slate-500/10',
      color: 'text-amber-400', bg: 'bg-amber-500/20', glow: 'bg-amber-500/10',
    },
  ];

  return (
    <div className="space-y-8">

      {/* Header */}
      <div>
        <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
          Supervision <span className="text-teal-400">Globale</span> 👁
        </h1>
        <p className="text-slate-400 font-medium">Vue d'ensemble synthétique du parc AVS/BBS.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, i) => (
          <div key={i} className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6 relative overflow-hidden">
            <div className={cn('absolute top-0 right-0 w-24 h-24 rounded-full -mr-12 -mt-12 blur-2xl', card.glow)} />
            <div className="flex justify-between items-start mb-4">
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', card.bg)}>
                <card.icon className={cn('w-5 h-5', card.color)} />
              </div>
              <span className={cn('text-[10px] font-bold font-mono px-2 py-1 rounded-lg', card.trendColor)}>
                {card.trend}
              </span>
            </div>
            <div className={cn('text-4xl font-fraunces font-black mb-1', card.color)}>{card.value}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Évolution par zone */}
        <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Évolution par Zone</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={evolutionZone}>
                <defs>
                  <linearGradient id="gradAvs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#2dd4bf" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} domain={[50, 100]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="avs"  name="AVS CMS2"        stroke="#2dd4bf" fill="url(#gradAvs)" strokeWidth={3} />
                <Area type="monotone" dataKey="bbs"  name="BBS CMS2"        stroke="#8b5cf6" fill="transparent"   strokeWidth={3} />
                <Area type="monotone" dataKey="intA" name="Intégration AVS" stroke="#38bdf8" fill="transparent"   strokeWidth={2} strokeDasharray="4 2" />
                <Area type="monotone" dataKey="intB" name="Intégration BBS" stroke="#f59e0b" fill="transparent"   strokeWidth={2} strokeDasharray="4 2" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Conformité par zone */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-6">Conformité par Zone</h3>
          <div className="space-y-6">
            {conformiteZone.map((zone, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-400 uppercase tracking-widest">{zone.label}</span>
                  <span className="text-white font-mono">{zone.val}%</span>
                </div>
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all duration-700', ZONE_COLORS[zone.label] || 'bg-slate-400')}
                    style={{ width: `${zone.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activité récente */}
      {recentActivity.length > 0 && (
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-6">Audits Récents</h3>
          <div className="space-y-3">
            {recentActivity.map((item, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-slate-800/50 rounded-2xl border border-slate-700/50">
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center">
                    <ClipboardCheck className="w-4 h-4 text-teal-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">{item.auditeur}</div>
                    <div className="text-xs text-slate-500">{item.equipement} — {item.zone}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{item.type}</span>
                  <span className={cn('text-[10px] font-bold px-2 py-1 rounded-lg', STATUT_COLOR[item.statut] || 'text-slate-400 bg-slate-400/10')}>
                    {item.statut}
                  </span>
                  {item.score > 0 && (
                    <span className={cn('font-mono font-black text-sm', item.score >= 70 ? 'text-teal-400' : 'text-rose-400')}>
                      {Math.round(item.score)}%
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500 font-mono">{item.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};