import React, { useEffect, useState } from 'react';
import { Download, Calendar, User, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ─────────────────────────────────────────────────────
interface Kpis {
  tauxCloture: number;
  enRetard:    number;
  onTime:      number;
  delaiMoyen:  number;
  total:       number;
}

interface Action {
  id:          number;
  description: string;
  type:        string;
  statut:      string;
  responsable: string;
  auditType:   string;
  equipement:  string;
  zone:        string;
  dateLimite:  string | null;
  overdue:     boolean;
}

interface ActionsData {
  kpis:    Kpis;
  actions: Action[];
}

// ── Helpers style ─────────────────────────────────────────────
const statutStyle: Record<string, string> = {
  OUVERTE:   'bg-sky-500/10 text-sky-400',
  EN_COURS:  'bg-amber-500/10 text-amber-400',
  CLOTUREE:  'bg-emerald-500/10 text-emerald-400',
};

const typeStyle: Record<string, string> = {
  CORRECTIVE: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  PREVENTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
};

export const PlanActionsSuperviseur: React.FC = () => {
  const [data,    setData]    = useState<ActionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    api.get<ActionsData>('/actions/stats')
      .then(r => setData(r.data))
      .catch(e => { console.error(e); setError('Impossible de charger les actions.'); })
      .finally(() => setLoading(false));
  }, []);

  const handleExport = () => {
    if (!data) return;
    const rows = [
      ['Description', 'Type', 'Responsable', 'Zone', 'Équipement', 'Date Limite', 'Statut'],
      ...data.actions.map(a => [
        `"${a.description}"`, a.type, a.responsable,
        a.zone, a.equipement, a.dateLimite || '', a.statut,
      ]),
    ];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `plan_actions_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return (
    <div className="flex items-center justify-center py-24 gap-3 text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
      <span className="font-medium">Chargement du plan d'actions...</span>
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
      <AlertCircle className="w-4 h-4" /> {error}
    </div>
  );

  if (!data) return null;

  const { kpis, actions } = data;

  const kpiCards = [
    { label: 'Taux de Clôture',    value: `${kpis.tauxCloture}%`, color: 'text-emerald-400' },
    { label: 'Actions en Retard',  value: kpis.enRetard,           color: 'text-rose-400'    },
    { label: 'Délai Moyen',        value: `${kpis.delaiMoyen}j`,   color: 'text-amber-400'   },
    { label: 'Total Actions',      value: kpis.total,               color: 'text-teal-400'    },
  ];

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Plan d'Actions <span className="text-teal-400">Global</span> ⊕
          </h1>
          <p className="text-slate-400 font-medium">Suivi PDCA consolidé — Consultation uniquement.</p>
        </div>
        <button
          onClick={handleExport}
          className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all"
        >
          <Download className="w-4 h-4" />
          Exporter Excel
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, i) => (
          <div key={i} className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">{card.label}</div>
            <div className={cn('text-3xl font-fraunces font-black', card.color)}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
        <div className="p-6 border-b border-slate-700 flex items-center justify-between bg-slate-800/50">
          <h3 className="text-lg font-bold text-white">Toutes les Actions</h3>
          <div className="flex gap-2">
            <span className="px-3 py-1 bg-rose-500/10 text-rose-400 rounded-lg text-[10px] font-bold uppercase tracking-widest border border-rose-500/20">
              {kpis.enRetard} Retards
            </span>
            <span className="px-3 py-1 bg-teal-500/10 text-teal-400 rounded-lg text-[10px] font-bold uppercase tracking-widest border border-teal-500/20">
              {kpis.onTime} On Time
            </span>
          </div>
        </div>

        {actions.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">
            Aucune action dans la base de données.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800/50">
                {['Description', 'Type', 'Responsable', 'Zone / Équip.', 'Date Limite', 'Statut'].map(h => (
                  <th key={h} className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {actions.map((action) => (
                <tr key={action.id} className="hover:bg-white/5 transition-all">
                  <td className="px-8 py-5">
                    <div className="max-w-sm text-sm font-bold text-slate-200 leading-relaxed">
                      {action.description}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className={cn('px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border', typeStyle[action.type] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>
                      {action.type}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 text-slate-400 font-medium text-sm">
                      <User className="w-3 h-3 shrink-0" />
                      {action.responsable}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <div className="text-xs font-mono text-slate-400">{action.zone}</div>
                    <div className="text-[10px] font-mono text-slate-600 mt-0.5">{action.equipement}</div>
                  </td>
                  <td className="px-8 py-5">
                    <div className={cn('flex items-center gap-2 font-mono text-xs font-bold', action.overdue ? 'text-rose-400' : 'text-slate-400')}>
                      <Calendar className="w-3 h-3 shrink-0" />
                      {action.dateLimite || '—'}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className={cn('px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest', statutStyle[action.statut] || 'bg-slate-500/10 text-slate-400')}>
                      {action.statut.replace('_', ' ')}
                    </span>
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