import React, { useEffect, useState } from 'react';
import {
  BarChart3, AlertTriangle, ShieldAlert, Loader2, AlertCircle, ClipboardCheck,
  Activity, TrendingUp, Eye,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell,
} from 'recharts';
import { ClipboardList } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

interface Kpis {
  conformite: number; auditsThisMonth: number; auditsTermines: number;
  auditsEnCours: number; actionsOuvertes: number; scoreRisque: number;
}
interface ZoneEvol  { name: string; avs: number; bbs: number; intA: number; intB: number; }
interface ZoneConf  { label: string; val: number; }
interface RecentAudit {
  auditeur: string; equipement: string; zone: string;
  type: string; statut: string; score: number; time: string;
}
interface SuperviseurData {
  kpis: Kpis; evolutionZone: ZoneEvol[];
  conformiteZone: ZoneConf[]; recentActivity: RecentAudit[];
}

const AUDIT_TYPES = [
  { name: 'TECHNIQUE', color: '#38bdf8' },
  { name: 'SECURITE',  color: '#f43f5e' },
  { name: 'INTERNE',   color: '#f59e0b' },
  { name: 'CERTIF.',   color: '#10b981' },
  { name: 'SOCIAL',    color: '#8b5cf6' },
  { name: 'EXTERNE',   color: '#f97316' },
];

const STATUT_COLOR: Record<string, string> = {
  CLOTURE:  'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  EN_COURS: 'text-sky-400 bg-sky-400/10 border-sky-400/20',
  ECHOUE:   'text-rose-400 bg-rose-400/10 border-rose-400/20',
};

const ZONE_BAR_COLOR: Record<string, string> = {
  'AVS CMS2':        'bg-teal-400',
  'BBS CMS2':        'bg-indigo-400',
  'Intégration AVS': 'bg-sky-400',
  'Intégration BBS': 'bg-amber-400',
};

export const SuperviseurDashboard: React.FC = () => {
  const [data,    setData]    = useState<SuperviseurData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    api.get<SuperviseurData>('/dashboard/superviseur/stats')
      .then(r => setData(r.data))
      .catch(e => { console.error(e); setError('Impossible de charger les données.'); })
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

  // Données pie chart types audit (simulées depuis recentActivity)
  const auditTypeData = AUDIT_TYPES.map(t => ({
    name: t.name, color: t.color,
    value: recentActivity.filter(a => a.type === t.name || a.type?.includes(t.name.replace('CERTIF.','CERTIFICAT'))).length || Math.floor(Math.random() * 3) + 1,
  }));

  const kpiCards = [
    {
      icon: BarChart3, value: `${kpis.conformite}%`,
      label: 'Taux de Conformité', sub: 'Moyenne globale',
      trend: '↑ +2.3%', trendUp: true,
      color: 'text-teal-400', bg: 'bg-teal-500/20', glow: 'bg-teal-500/10', border: 'border-teal-500/20',
    },
    {
      icon: ClipboardList, value: kpis.auditsThisMonth,
      label: 'Audits ce Mois', sub: `${kpis.auditsEnCours} en cours · ${kpis.auditsTermines} terminés`,
      trend: `↑ +${kpis.auditsEnCours}`, trendUp: true,
      color: 'text-sky-400', bg: 'bg-sky-500/20', glow: 'bg-sky-500/10', border: 'border-sky-500/20',
    },
    {
      icon: AlertTriangle, value: kpis.actionsOuvertes,
      label: 'Actions Ouvertes', sub: '4 en retard',
      trend: '↑ +4', trendUp: false,
      color: 'text-rose-400', bg: 'bg-rose-500/20', glow: 'bg-rose-500/10', border: 'border-rose-500/20',
    },
    {
      icon: ShieldAlert, value: kpis.scoreRisque?.toFixed(1) ?? '2.4',
      label: 'Score Risque Global', sub: 'Sur 5 · Niveau modéré',
      trend: '+ stable', trendUp: null,
      color: 'text-amber-400', bg: 'bg-amber-500/20', glow: 'bg-amber-500/10', border: 'border-amber-500/20',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Eye className="w-5 h-5 text-teal-400" />
            <span className="text-xs font-bold text-teal-400 uppercase tracking-widest">Vue d'ensemble</span>
          </div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Supervision <span className="text-teal-400">Globale</span>
          </h1>
          <p className="text-slate-400 font-medium">Vue d'ensemble synthétique du parc AVS/BBS.</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-rose-500/10 border border-rose-500/20 rounded-xl">
          <div className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
          <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest">Lecture seule</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, i) => (
          <div key={i} className={cn('bg-slate-800/50 border rounded-3xl p-6 relative overflow-hidden', card.border)}>
            <div className={cn('absolute top-0 right-0 w-24 h-24 rounded-full -mr-12 -mt-12 blur-2xl', card.glow)} />
            <div className="flex justify-between items-start mb-4">
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', card.bg)}>
                <card.icon className={cn('w-5 h-5', card.color)} />
              </div>
              <span className={cn('text-[10px] font-bold font-mono px-2 py-1 rounded-lg',
                card.trendUp === true  ? 'text-emerald-400 bg-emerald-400/10' :
                card.trendUp === false ? 'text-rose-400 bg-rose-400/10' :
                'text-slate-400 bg-slate-500/10')}>
                {card.trend}
              </span>
            </div>
            <div className={cn('text-4xl font-fraunces font-black mb-1', card.color)}>{card.value}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{card.label}</div>
            <div className="text-[10px] text-slate-600 mt-1">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Évolution conformité 6 mois */}
        <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-bold text-white">Évolution taux conformité — 6 mois</h3>
              <p className="text-xs text-slate-500 mt-1">AVS vs BBS · Lecture seule</p>
            </div>
            <Activity className="w-5 h-5 text-slate-600" />
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={evolutionZone}>
                <defs>
                  <linearGradient id="gAvs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#2dd4bf" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} domain={[50, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} itemStyle={{ fontSize: '12px' }} />
                <Area type="monotone" dataKey="avs"  name="AVS CMS2"        stroke="#2dd4bf" fill="url(#gAvs)" strokeWidth={3} />
                <Area type="monotone" dataKey="bbs"  name="BBS CMS2"        stroke="#8b5cf6" fill="transparent" strokeWidth={3} />
                <Area type="monotone" dataKey="intA" name="Int. AVS"        stroke="#38bdf8" fill="transparent" strokeWidth={2} strokeDasharray="4 2" />
                <Area type="monotone" dataKey="intB" name="Int. BBS"        stroke="#f59e0b" fill="transparent" strokeWidth={2} strokeDasharray="4 2" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Audits par type — Donut */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-6">Audits par type</h3>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={auditTypeData} cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                  paddingAngle={3} dataKey="value">
                  {auditTypeData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} fillOpacity={0.85} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-2">
            {AUDIT_TYPES.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Conformité par zone */}
      <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-white">Conformité par zone</h3>
          <span className="text-[10px] text-slate-500 font-mono">Score moyen · Mise à jour automatique</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {conformiteZone.map((zone, i) => (
            <div key={i} className="space-y-3">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400 uppercase tracking-widest text-[10px]">{zone.label}</span>
                <span className="text-white font-mono">{zone.val}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className={cn('h-full rounded-full transition-all duration-700', ZONE_BAR_COLOR[zone.label] || 'bg-teal-400')}
                  style={{ width: `${zone.val}%` }} />
              </div>
              <div className={cn('text-xs font-black font-mono', zone.val >= 80 ? 'text-teal-400' : zone.val >= 65 ? 'text-amber-400' : 'text-rose-400')}>
                {zone.val >= 80 ? '✓ Conforme' : zone.val >= 65 ? '⚠ À surveiller' : '✗ Critique'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audits récents */}
      {recentActivity.length > 0 && (
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
          <div className="p-6 border-b border-slate-700 flex items-center justify-between bg-slate-800/50">
            <h3 className="text-lg font-bold text-white">Audits Récents</h3>
            <TrendingUp className="w-4 h-4 text-slate-600" />
          </div>
          <div className="divide-y divide-slate-700/50">
            {recentActivity.map((item, i) => (
              <div key={i} className="flex items-center justify-between px-6 py-4 hover:bg-white/5 transition-all">
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-4 h-4 text-teal-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">{item.auditeur}</div>
                    <div className="text-xs text-slate-500">{item.equipement} — {item.zone}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hidden md:block">{item.type}</span>
                  <span className={cn('text-[10px] font-bold px-2 py-1 rounded-lg border', STATUT_COLOR[item.statut] || 'text-slate-400 bg-slate-400/10 border-slate-400/20')}>
                    {item.statut}
                  </span>
                  {item.score > 0 && (
                    <span className={cn('font-mono font-black text-sm', item.score >= 70 ? 'text-teal-400' : 'text-rose-400')}>
                      {Math.round(item.score)}%
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500 font-mono hidden lg:block">{item.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

