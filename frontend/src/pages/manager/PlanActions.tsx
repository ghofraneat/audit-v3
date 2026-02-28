import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { CheckCircle2, Clock, AlertCircle, ArrowRight, User, Calendar } from 'lucide-react';
import { cn } from '../../lib/utils';

export const PlanActions: React.FC = () => {
  const columns = [
    { id: 'open', title: 'OUVERTE', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', count: 5 },
    { id: 'progress', title: 'EN COURS', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', count: 3 },
    { id: 'closed', title: 'CLOTUREE', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', count: 10 },
  ];

  const actions = [
    { id: 1, status: 'open', type: 'CORRECTIVE', desc: 'Nettoyer les écrans, testeurs et PCs (poussière, traces étiquettes)', auditor: 'MMS', line: 'L01', overdue: true, date: '07/11/2019' },
    { id: 2, status: 'open', type: 'CORRECTIVE', desc: 'Alerter équipe curatif pour fermer capot testeur suite interventions', auditor: 'Sbita', line: 'L01', overdue: true, date: '01/11/2019' },
    { id: 3, status: 'open', type: 'PREVENTIVE', desc: 'Planifier maintenance préventive Banc SENSI avant prochain audit', auditor: 'K. Mansouri', line: 'L02', date: '15/06/2025' },
    { id: 4, status: 'progress', type: 'CORRECTIVE', desc: 'Remplacement Banc RX/TX — commande pièce en cours', auditor: 'R. Ben Ali', line: 'L02', date: '10/06/2025' },
    { id: 5, status: 'progress', type: 'PREVENTIVE', desc: 'Mise à jour firmware Banc NFT Ligne 01 Intégration BBS', auditor: 'S. Trabelsi', line: 'INT-L1', date: '08/06/2025' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Plan d'Actions <span className="text-blue-600">PDCA</span> ⊕
          </h1>
          <p className="text-slate-500 font-medium">Suivi des actions correctives et préventives.</p>
        </div>
        <div className="flex gap-2">
          <button className="px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all">
            Exporter Rapport
          </button>
          <button className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all">
            + Nouvelle Action
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="% Actions clôturées" value="55%" color="green" />
        <KpiCard label="En retard" value={4} color="red" />
        <KpiCard label="Délai moy. résolution" value="8j" color="yellow" />
        <KpiCard label="Total actions" value={18} color="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {columns.map((col) => (
          <div key={col.id} className="space-y-6">
            <div className={cn("p-4 rounded-2xl border flex items-center justify-between", col.bg, col.border)}>
              <div className="flex items-center gap-3">
                <div className={cn("w-2 h-2 rounded-full", col.color.replace('text', 'bg'))} />
                <h3 className={cn("text-xs font-black uppercase tracking-widest", col.color)}>{col.title}</h3>
              </div>
              <span className="text-xs font-bold font-mono opacity-60">{col.count}</span>
            </div>

            <div className="space-y-4">
              {actions.filter(a => a.status === col.id).map((action) => (
                <div key={action.id} className={cn(
                  "bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all cursor-pointer group",
                  action.overdue ? "border-rose-200 bg-rose-50/30" : "border-slate-100"
                )}>
                  <div className="flex justify-between items-start mb-4">
                    <StatusBadge 
                      status={action.type} 
                      variant={action.type === 'CORRECTIVE' ? 'error' : 'success'} 
                    />
                    {action.overdue && (
                      <span className="flex items-center gap-1 text-[9px] font-black text-rose-600 uppercase tracking-tighter">
                        <AlertCircle className="w-3 h-3" />
                        En retard
                      </span>
                    )}
                  </div>
                  
                  <p className="text-sm font-bold text-slate-800 mb-6 leading-relaxed group-hover:text-blue-600 transition-colors">
                    {action.desc}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
                        {action.auditor.charAt(0)}
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{action.auditor}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-400">
                      <Calendar className="w-3 h-3" />
                      {action.date}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
