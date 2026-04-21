import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Cell,
} from 'recharts';
import { Download, Calendar, TrendingUp, Loader2, AlertCircle, Filter } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

interface Kpis {
  conformite: number; auditsRealises: number; auditEnCours: number;
  nonConformites: number; actionsOuvertes: number;
}
interface ConformityItem { name: string; tech: number; sec: number; int: number; cert: number; }
interface NcZoneItem     { name: string; value: number; color: string; }
interface AuditeurItem   { name: string; count: number; score: number; actions: number; color: string; }
interface RapportsData {
  kpis: Kpis; conformityByType: ConformityItem[];
  ncZoneData: NcZoneItem[]; performanceAuditeurs: AuditeurItem[];
}

const PERIODE_OPTIONS = ['Toutes les périodes', '30 derniers jours', '3 derniers mois', '6 derniers mois'];
const TYPE_OPTIONS    = ['Tous les types d\'audit', 'TECHNIQUE', 'SECURITE', 'INTERNE', 'CERTIFICAT'];
const ZONE_OPTIONS    = ['Toutes les zones', 'AVS CMS2', 'BBS CMS2', 'Intégration AVS', 'Intégration BBS'];

export const RapportsSuperviseur: React.FC = () => {
  const [data,    setData]    = useState<RapportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [periode, setPeriode] = useState(PERIODE_OPTIONS[0]);
  const [typeAudit, setTypeAudit] = useState(TYPE_OPTIONS[0]);
  const [zone, setZone]       = useState(ZONE_OPTIONS[0]);

  useEffect(() => {
    api.get<RapportsData>('/rapports/stats')
      .then(r => setData(r.data))
      .catch(e => { console.error(e); setError('Impossible de charger les rapports.'); })
      .finally(() => setLoading(false));
  }, []);

  const handleExport = () => {
    if (!data) return;
    const rows = [
      ['Métrique', 'Valeur'],
      ['Conformité globale', `${data.kpis.conformite}%`],
      ['Audits réalisés',    data.kpis.auditsRealises],
      ['En cours',           data.kpis.auditEnCours],
      ['Non-conformités',    data.kpis.nonConformites],
      ['Actions ouvertes',   data.kpis.actionsOuvertes],
      [], ['Auditeur','Nb Audits','Score Moyen','Actions'],
      ...data.performanceAuditeurs.map(a => [a.name, a.count, `${a.score}%`, a.actions]),
    ];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `bilan_audit_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  if (loading) return (
    <div className="flex items-center justify-center py-24 gap-3 text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
      <span className="font-medium">Chargement des rapports...</span>
    </div>
  );
  if (error) return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
      <AlertCircle className="w-4 h-4" /> {error}
    </div>
  );
  if (!data) return null;

  const { kpis, conformityByType, ncZoneData, performanceAuditeurs } = data;

  const kpiCards = [
    {
      label: 'Conformité Globale',  value: `${kpis.conformite}%`,
      color: 'text-teal-400',       trend: '↑ +2.3%', trendColor: 'text-emerald-400 bg-emerald-400/10',
      sub: 'données réelles BDD',
    },
    {
      label: 'Audits Réalisés',     value: kpis.auditsRealises,
      color: 'text-sky-400',        trend: `+${kpis.auditEnCours}`, trendColor: 'text-sky-400 bg-sky-400/10',
      sub: `${kpis.auditEnCours} en cours`,
    },
    {
      label: 'Non-conformités',     value: kpis.nonConformites,
      color: 'text-rose-400',       trend: '↑ +4', trendColor: 'text-rose-400 bg-rose-400/10',
      sub: 'total cumulé',
    },
    {
      label: 'Actions Ouvertes',    value: kpis.actionsOuvertes,
      color: 'text-amber-400',      trend: '-', trendColor: 'text-slate-400 bg-slate-500/10',
      sub: 'en attente de clôture',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Rapports & <span className="text-teal-400">KPIs</span>
          </h1>
          <p className="text-slate-400 font-medium">Analyses de performance — <span className="text-teal-400">Lecture seule</span></p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all">
            <Calendar className="w-4 h-4" />
            {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </button>
          <button onClick={handleExport}
            className="px-4 py-2 bg-teal-500 text-slate-900 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-teal-500/20 hover:bg-teal-400 transition-all">
            <Download className="w-4 h-4" /> Exporter Bilan Global
          </button>
        </div>
      </div>

      {/* Mode lecture seule banner */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-amber-400/80 text-xs font-bold">
        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
        Mode lecture seule — Les données sont consultables mais non modifiables
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-3 items-center">
        {[
          { value: periode,   options: PERIODE_OPTIONS, onChange: setPeriode   },
          { value: typeAudit, options: TYPE_OPTIONS,    onChange: setTypeAudit },
          { value: zone,      options: ZONE_OPTIONS,    onChange: setZone      },
        ].map((f, i) => (
          <select key={i} value={f.value} onChange={e => f.onChange(e.target.value)}
            className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold outline-none focus:border-teal-500 transition-all">
            {f.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}
        <button className="px-4 py-2 bg-teal-500 text-slate-900 rounded-xl text-xs font-bold hover:bg-teal-400 transition-all flex items-center gap-2">
          <Filter className="w-3.5 h-3.5" /> Appliquer
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, i) => (
          <div key={i} className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
            <div className="flex justify-between items-start mb-3">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{card.label}</div>
              <span className={cn('text-[10px] font-bold font-mono px-2 py-0.5 rounded-lg', card.trendColor)}>{card.trend}</span>
            </div>
            <div className={cn('text-3xl font-fraunces font-black', card.color)}>{card.value}</div>
            <div className="mt-2 text-[10px] text-slate-600 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />{card.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Conformité par type */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Conformité par type d'audit</h3>
          <div className="flex gap-4 mb-4 flex-wrap">
            {[{name:'TECHNIQUE',color:'#38bdf8'},{name:'SECURITE',color:'#f43f5e'},{name:'INTERNE',color:'#f59e0b'},{name:'CERTIF.',color:'#10b981'}].map(t => (
              <div key={t.name} className="flex items-center gap-1.5">
                <div className="w-6 h-0.5 rounded" style={{ backgroundColor: t.color }} />
                <span className="text-[10px] font-bold text-slate-500">{t.name}</span>
              </div>
            ))}
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={conformityByType}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} domain={[50, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
                <Line type="monotone" dataKey="tech" name="TECHNIQUE"  stroke="#38bdf8" strokeWidth={3} dot={{ r: 4, fill: '#38bdf8' }} />
                <Line type="monotone" dataKey="sec"  name="SECURITE"   stroke="#f43f5e" strokeWidth={3} dot={{ r: 4, fill: '#f43f5e' }} />
                <Line type="monotone" dataKey="int"  name="INTERNE"    stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, fill: '#f59e0b' }} />
                <Line type="monotone" dataKey="cert" name="CERTIFICAT" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* NC par zone */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Non-conformités par zone</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ncZoneData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.02)' }} contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
                <Bar dataKey="value" name="Non-conformités" radius={[6,6,0,0]}>
                  {ncZoneData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Performance auditeurs */}
      <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
        <div className="p-6 border-b border-slate-700 bg-slate-800/50">
          <h3 className="text-lg font-bold text-white">Performance par Auditeur</h3>
        </div>
        {performanceAuditeurs.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">Aucun auditeur avec des audits.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800/50">
                {['Auditeur','Nb Audits','Score Moyen','Actions Créées','Performance'].map(h => (
                  <th key={h} className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {performanceAuditeurs.map((a, i) => (
                <tr key={i} className="hover:bg-white/5 transition-all">
                  <td className="px-8 py-5 font-bold text-slate-200">{a.name}</td>
                  <td className="px-8 py-5 font-mono text-slate-400">{a.count}</td>
                  <td className="px-8 py-5">
                    <span className={cn('font-mono font-black', a.score >= 75 ? 'text-teal-400' : 'text-amber-400')}>{a.score}%</span>
                  </td>
                  <td className="px-8 py-5 font-mono text-slate-400">{a.actions}</td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                        <div className={cn('h-full rounded-full', a.score >= 75 ? 'bg-teal-400' : 'bg-amber-400')}
                          style={{ width: `${a.score}%` }} />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">{a.score}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

