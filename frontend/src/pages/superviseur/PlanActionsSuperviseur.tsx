import React, { useEffect, useState, useMemo } from 'react';
import { Download, Calendar, User, Loader2, AlertCircle, Filter, LayoutGrid, List } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

interface Action {
  id: number; description: string; type: string; statut: string;
  responsable: string | null; type_audit: string | null;
  equipement: string; zone: string; date_limite: string | null; overdue: boolean;
}

const statutDot: Record<string, string> = {
  OUVERTE: 'bg-sky-400', EN_COURS: 'bg-amber-400', CLOTUREE: 'bg-emerald-400',
};
const statutPill: Record<string, string> = {
  OUVERTE:  'bg-sky-500/10 text-sky-400 border-sky-500/20',
  EN_COURS: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  CLOTUREE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
};
const typeTag: Record<string, string> = {
  CORRECTIVE:   'bg-rose-500/10 text-rose-400 border-rose-500/20',
  PREVENTIVE:   'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  AMELIORATION: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};
const COLS = [
  { id: 'OUVERTE',  label: 'OUVERTE',  color: 'text-sky-400',     border: 'border-sky-500/30',     bg: 'bg-sky-500/5'     },
  { id: 'EN_COURS', label: 'EN COURS', color: 'text-amber-400',   border: 'border-amber-500/30',   bg: 'bg-amber-500/5'   },
  { id: 'CLOTUREE', label: 'CLÔTURÉE', color: 'text-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/5' },
];

export const PlanActionsSuperviseur: React.FC = () => {
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [view,    setView]    = useState<'kanban'|'list'>('kanban');
  const [fStatut, setFStatut] = useState('Tous les statuts');
  const [fAudit,  setFAudit]  = useState('Tous les audits');
  const [fResp,   setFResp]   = useState('Tous les responsables');

  useEffect(() => {
    api.get('/actions?limit=200')
      .then(r => setActions(r.data.actions || []))
      .catch(() => setError('Impossible de charger les actions.'))
      .finally(() => setLoading(false));
  }, []);

  const respOptions  = useMemo(() => ['Tous les responsables', ...Array.from(new Set(actions.map(a => a.responsable).filter(Boolean) as string[]))], [actions]);
  const auditOptions = useMemo(() => ['Tous les audits',       ...Array.from(new Set(actions.map(a => a.type_audit).filter(Boolean)  as string[]))], [actions]);

  const filtered = useMemo(() => actions.filter(a => {
    if (fStatut !== 'Tous les statuts'       && a.statut     !== fStatut) return false;
    if (fAudit  !== 'Tous les audits'        && a.type_audit !== fAudit)  return false;
    if (fResp   !== 'Tous les responsables'  && a.responsable!== fResp)   return false;
    return true;
  }), [actions, fStatut, fAudit, fResp]);

  const total     = filtered.length;
  const ouvertes  = filtered.filter(a => a.statut === 'OUVERTE').length;
  const enCours   = filtered.filter(a => a.statut === 'EN_COURS').length;
  const cloturees = filtered.filter(a => a.statut === 'CLOTUREE').length;
  const enRetard  = filtered.filter(a => a.overdue).length;
  const taux      = total > 0 ? Math.round((cloturees / total) * 100) : 0;

  const handleExport = () => {
    const rows = [
      ['Description','Type','Responsable','Zone','Date Limite','Statut'],
      ...filtered.map(a => [`"${a.description.replace(/"/g,'""')}"`, a.type, a.responsable||'N/A', a.zone, a.date_limite||'', a.statut]),
    ];
    const blob = new Blob(['\uFEFF' + rows.map(r => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `plan_actions_${new Date().toISOString().slice(0,10)}.csv`;
    link.click(); URL.revokeObjectURL(url);
  };

  if (loading) return <div className="flex items-center justify-center py-24 gap-3 text-slate-400"><Loader2 className="w-6 h-6 animate-spin text-teal-400" /><span>Chargement...</span></div>;
  if (error)   return <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm"><AlertCircle className="w-4 h-4" />{error}</div>;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Plan d'Actions <span className="text-teal-400">Global</span> ⊕
          </h1>
          <p className="text-slate-400 font-medium">Vue globale PDCA — <span className="text-teal-400">Lecture seule</span> · Aucune modification possible</p>
        </div>
        <button onClick={handleExport} className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all">
          <Download className="w-4 h-4" /> Exporter PDF
        </button>
      </div>

      {/* Lecture seule banner */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-amber-400/80 text-xs font-bold">
        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 animate-pulse" />
        Lecture seule — Vous pouvez consulter et filtrer les actions, mais pas les modifier
      </div>

      {/* Filtres + vue toggle */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-3">
          {[
            { val: fStatut, opts: ['Tous les statuts','OUVERTE','EN_COURS','CLOTUREE'], set: setFStatut },
            { val: fAudit,  opts: auditOptions,                                         set: setFAudit  },
            { val: fResp,   opts: respOptions,                                          set: setFResp   },
          ].map((f, i) => (
            <select key={i} value={f.val} onChange={e => f.set(e.target.value)}
              className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold outline-none focus:border-teal-500 transition-all">
              {f.opts.map(o => <option key={o}>{o}</option>)}
            </select>
          ))}
          <button className="px-4 py-2 bg-teal-500 text-slate-900 rounded-xl text-xs font-bold hover:bg-teal-400 transition-all flex items-center gap-2">
            <Filter className="w-3.5 h-3.5" /> Filtrer
          </button>
        </div>
        <div className="flex gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1">
          {(['kanban','list'] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={cn('px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all',
                view === v ? 'bg-teal-500 text-slate-900' : 'text-slate-400 hover:text-white')}>
              {v === 'kanban' ? <><LayoutGrid className="w-3.5 h-3.5" /> Kanban</> : <><List className="w-3.5 h-3.5" /> Liste</>}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Bar */}
      <div className="grid grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { l: 'TOTAL ACTIONS', v: total,     c: 'text-teal-400'    },
          { l: 'OUVERTES',      v: ouvertes,  c: 'text-sky-400'     },
          { l: 'EN COURS',      v: enCours,   c: 'text-amber-400'   },
          { l: 'CLÔTURÉES',     v: cloturees, c: 'text-emerald-400' },
          { l: 'EN RETARD',     v: enRetard,  c: 'text-rose-400'    },
          { l: 'TAUX CLÔTURE',  v: `${taux}%`,c: 'text-violet-400'  },
          { l: 'DÉLAI MOY.',    v: '8j',      c: 'text-orange-400'  },
        ].map((k, i) => (
          <div key={i} className="bg-slate-800/30 border border-slate-700 rounded-2xl p-4 text-center">
            <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{k.l}</div>
            <div className={cn('text-2xl font-fraunces font-black', k.c)}>{k.v}</div>
          </div>
        ))}
      </div>

      {/* Kanban */}
      {view === 'kanban' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {COLS.map(col => {
            const items = filtered.filter(a => a.statut === col.id);
            return (
              <div key={col.id} className="space-y-4">
                <div className={cn('px-4 py-3 rounded-2xl border flex items-center justify-between', col.bg, col.border)}>
                  <div className="flex items-center gap-2">
                    <div className={cn('w-2 h-2 rounded-full', statutDot[col.id])} />
                    <span className={cn('text-xs font-black uppercase tracking-widest', col.color)}>{col.label}</span>
                  </div>
                  <span className="text-xs font-bold font-mono text-slate-500">{items.length}</span>
                </div>
                <div className="space-y-3">
                  {items.length === 0
                    ? <div className="py-8 text-center text-slate-600 text-xs">Aucune action</div>
                    : items.map(a => (
                      <div key={a.id} className={cn('bg-slate-800/50 border rounded-2xl p-4', a.overdue ? 'border-rose-500/30 bg-rose-500/5' : 'border-slate-700')}>
                        <div className="flex items-start justify-between mb-3">
                          <span className={cn('text-[9px] font-black uppercase px-2 py-0.5 rounded border', typeTag[a.type] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>{a.type}</span>
                          {a.overdue && <span className="text-[9px] font-black text-rose-400">▲ RETARD</span>}
                        </div>
                        <p className="text-sm font-bold text-slate-200 leading-relaxed mb-3">{a.description}</p>
                        {a.type_audit && <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{a.type_audit}{a.zone !== 'N/A' ? ` · ${a.zone}` : ''}</div>}
                        <div className="flex items-center justify-between pt-3 border-t border-slate-700/50">
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                            <div className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-[9px] font-bold text-slate-400">{a.responsable?.charAt(0) || '?'}</div>
                            <span className="font-bold uppercase tracking-widest truncate max-w-[70px]">{a.responsable || 'N/A'}</span>
                          </div>
                          {a.date_limite && (
                            <div className={cn('flex items-center gap-1 text-[10px] font-mono font-bold', a.overdue ? 'text-rose-400' : 'text-slate-500')}>
                              <Calendar className="w-3 h-3" />{a.date_limite}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Liste */}
      {view === 'list' && (
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800/50">
                {['Description','Type','Responsable','Zone','Date Limite','Statut'].map(h => (
                  <th key={h} className="px-6 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {filtered.length === 0
                ? <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500 text-sm">Aucune action.</td></tr>
                : filtered.map(a => (
                  <tr key={a.id} className="hover:bg-white/5 transition-all">
                    <td className="px-6 py-4"><div className="max-w-xs text-sm font-bold text-slate-200 leading-relaxed">{a.description}</div></td>
                    <td className="px-6 py-4"><span className={cn('px-2 py-0.5 rounded text-[9px] font-black uppercase border', typeTag[a.type] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>{a.type}</span></td>
                    <td className="px-6 py-4"><div className="flex items-center gap-2 text-slate-400 text-sm"><User className="w-3 h-3" />{a.responsable||'N/A'}</div></td>
                    <td className="px-6 py-4 text-xs font-mono text-slate-400">{a.zone}</td>
                    <td className="px-6 py-4"><div className={cn('flex items-center gap-1 font-mono text-xs font-bold', a.overdue ? 'text-rose-400' : 'text-slate-400')}><Calendar className="w-3 h-3" />{a.date_limite||'—'}</div></td>
                    <td className="px-6 py-4"><span className={cn('px-3 py-1 rounded-full text-[10px] font-bold uppercase border', statutPill[a.statut]||'bg-slate-500/10 text-slate-400 border-slate-500/20')}>{a.statut.replace('_',' ')}</span></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

