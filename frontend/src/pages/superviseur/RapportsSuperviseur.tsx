import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Cell,
} from 'recharts';
import { Download, Calendar, TrendingUp, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ─────────────────────────────────────────────────────
interface Kpis {
  conformite:      number;
  auditsRealises:  number;
  auditEnCours:    number;
  nonConformites:  number;
  actionsOuvertes: number;
}
interface ConformityItem {
  name: string;
  tech: number;
  sec:  number;
  int:  number;
  cert: number;
}
interface NcZoneItem  { name: string; value: number; color: string; }
interface AuditeurItem { name: string; count: number; score: number; actions: number; color: string; }
interface RapportsData {
  kpis:                 Kpis;
  conformityByType:     ConformityItem[];
  ncZoneData:           NcZoneItem[];
  performanceAuditeurs: AuditeurItem[];
}

export const RapportsSuperviseur: React.FC = () => {
  const [data,    setData]    = useState<RapportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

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
      ['Conformité globale',  `${data.kpis.conformite}%`],
      ['Audits réalisés',     data.kpis.auditsRealises],
      ['En cours',            data.kpis.auditEnCours],
      ['Non-conformités',     data.kpis.nonConformites],
      ['Actions ouvertes',    data.kpis.actionsOuvertes],
      [],
      ['Auditeur', 'Nb Audits', 'Score Moyen', 'Actions'],
      ...data.performanceAuditeurs.map(a => [a.name, a.count, `${a.score}%`, a.actions]),
    ];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `bilan_audit_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
      label: 'Conformité Globale',
      value: `${kpis.conformite}%`,
      color: 'text-teal-400',
      sub: <span className="text-emerald-400 flex items-center gap-1"><TrendingUp className="w-3 h-3" />données réelles BDD</span>,
    },
    {
      label: 'Audits Réalisés',
      value: kpis.auditsRealises,
      color: 'text-sky-400',
      sub: <span className="text-slate-500">{kpis.auditEnCours} en cours</span>,
    },
    {
      label: 'Non-conformités',
      value: kpis.nonConformites,
      color: 'text-rose-400',
      sub: <span className="text-rose-400/60">total cumulé</span>,
    },
    {
      label: 'Actions Ouvertes',
      value: kpis.actionsOuvertes,
      color: 'text-amber-400',
      sub: <span className="text-amber-400/60">en attente de clôture</span>,
    },
  ];

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Analyses & <span className="text-teal-400">Rapports</span> ▣
          </h1>
          <p className="text-slate-400 font-medium">Données consolidées du parc AVS/BBS.</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all">
            <Calendar className="w-4 h-4" />
            {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </button>
          <button
            onClick={handleExport}
            className="px-4 py-2 bg-teal-500 text-slate-900 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-teal-500/20 hover:bg-teal-400 transition-all"
          >
            <Download className="w-4 h-4" />
            Exporter Bilan Global
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, i) => (
          <div key={i} className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">{card.label}</div>
            <div className={cn('text-3xl font-fraunces font-black', card.color)}>{card.value}</div>
            <div className="mt-2 text-[10px] font-bold">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Conformité par type */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Conformité par Type</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={conformityByType}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} domain={[50, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
                <Line type="monotone" dataKey="tech" name="TECHNIQUE"  stroke="#38bdf8" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="sec"  name="SECURITE"   stroke="#f43f5e" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="int"  name="INTERNE"    stroke="#f59e0b" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="cert" name="CERTIFICAT" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* NC par zone */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Non-conformités par Zone</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ncZoneData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.02)' }} contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
                <Bar dataKey="value" name="Non-conformités" radius={[6, 6, 0, 0]}>
                  {ncZoneData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.7} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Table performance auditeurs */}
      <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
        <div className="p-6 border-b border-slate-700">
          <h3 className="text-lg font-bold text-white">Performance par Auditeur</h3>
        </div>
        {performanceAuditeurs.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            Aucun auditeur avec des audits dans la base de données.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800/50">
                {['Auditeur', 'Nb Audits', 'Score Moyen', 'Actions Créées', 'Performance'].map(h => (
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
                    <span className={cn('font-mono font-black', a.score >= 75 ? 'text-teal-400' : 'text-amber-400')}>
                      {a.score}%
                    </span>
                  </td>
                  <td className="px-8 py-5 font-mono text-slate-400">{a.actions}</td>
                  <td className="px-8 py-5">
                    <div className="w-32 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', a.color)} style={{ width: `${a.score}%` }} />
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