import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { CheckCircle2, Clock, AlertCircle, Calendar, User, ShieldAlert } from 'lucide-react';
import { cn } from '../../lib/utils';

export const PlanActionsSuperviseur: React.FC = () => {
  const actions = [
    { id: 1, status: 'OUVERTE', type: 'CORRECTIVE', desc: 'Nettoyer les écrans, testeurs et PCs (poussière, traces étiquettes)', auditor: 'MMS', line: 'L01 BBS', overdue: true, date: '07/11/2019' },
    { id: 2, status: 'EN COURS', type: 'CORRECTIVE', desc: 'Remplacement Banc RX/TX — commande pièce en cours', auditor: 'R. Ben Ali', line: 'L02 BBS', date: '10/06/2025' },
    { id: 3, status: 'CLOTUREE', type: 'PREVENTIVE', desc: 'Nettoyage général zone BBS CMS2 réalisé avec succès', auditor: 'MMS', line: 'L01 BBS', date: '20/05/2025' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Plan d'Actions <span className="text-teal-400">Global</span> ⊕
          </h1>
          <p className="text-slate-400 font-medium">Suivi PDCA consolidé — Consultation uniquement.</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all">
            <Download className="w-4 h-4" />
            Exporter Excel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Taux de Clôture</div>
          <div className="text-3xl font-fraunces font-black text-emerald-400">55%</div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Actions en Retard</div>
          <div className="text-3xl font-fraunces font-black text-rose-400">4</div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Délai Moyen</div>
          <div className="text-3xl font-fraunces font-black text-amber-400">8j</div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Total Actions</div>
          <div className="text-3xl font-fraunces font-black text-teal-400">18</div>
        </div>
      </div>

      <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
        <div className="p-6 border-b border-slate-700 flex items-center justify-between bg-slate-800/50">
          <h3 className="text-lg font-bold text-white">Toutes les Actions</h3>
          <div className="flex gap-2">
            <span className="px-3 py-1 bg-rose-500/10 text-rose-400 rounded-lg text-[10px] font-bold uppercase tracking-widest border border-rose-500/20">4 Retards</span>
            <span className="px-3 py-1 bg-teal-500/10 text-teal-400 rounded-lg text-[10px] font-bold uppercase tracking-widest border border-teal-500/20">14 On Time</span>
          </div>
        </div>
        
        <div className="tbl-wrap">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800/50">
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Description</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Type</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Responsable</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Audit / Ligne</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Date Limite</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {actions.map((action) => (
                <tr key={action.id} className="hover:bg-white/5 transition-all group">
                  <td className="px-8 py-5">
                    <div className="max-w-md text-sm font-bold text-slate-200 leading-relaxed">{action.desc}</div>
                  </td>
                  <td className="px-8 py-5">
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border",
                      action.type === 'CORRECTIVE' ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    )}>
                      {action.type}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 text-slate-400 font-medium">
                      <User className="w-3 h-3" />
                      {action.auditor}
                    </div>
                  </td>
                  <td className="px-8 py-5 text-xs font-mono text-slate-500">{action.line}</td>
                  <td className="px-8 py-5">
                    <div className={cn("flex items-center gap-2 font-mono text-xs font-bold", action.overdue ? "text-rose-400" : "text-slate-400")}>
                      <Calendar className="w-3 h-3" />
                      {action.date}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest",
                      action.status === 'OUVERTE' ? "bg-sky-500/10 text-sky-400" :
                      action.status === 'EN COURS' ? "bg-amber-500/10 text-amber-400" :
                      "bg-emerald-500/10 text-emerald-400"
                    )}>
                      {action.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import { Download } from 'lucide-react';
