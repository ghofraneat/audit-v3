import React from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { History as HistoryIcon, Search, Filter, Download, Eye, User, Calendar } from 'lucide-react';
import { cn } from '../../lib/utils';

export const Historique: React.FC = () => {
  const data = [
    { id: 1, date: '23/05/2025', type: 'TECHNIQUE', auditor: 'K. Mansouri', equipment: 'L01 BBS — Test fonctionnel', score: 84, status: 'Terminé' },
    { id: 2, date: '19/05/2025', type: 'INTERNE', auditor: 'S. Trabelsi', equipment: 'L09 AVS — Banc wifi', score: 91, status: 'Terminé' },
    { id: 3, date: '15/05/2025', type: 'CERTIF.', auditor: 'F. Khelifi', equipment: 'L10 AVS — Banc Audio_Vidéo', score: 79, status: 'Terminé' },
    { id: 4, date: '10/05/2025', type: 'SECURITE', auditor: 'R. Ben Ali', equipment: 'L08 AVS — Banc Audio_Vidéo', score: 52, status: 'Terminé' },
    { id: 5, date: '05/05/2025', type: 'TECHNIQUE', auditor: 'K. Mansouri', equipment: 'L02 BBS — Banc RX/TX', score: 68, status: 'Terminé' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Journalisation & <span className="text-blue-600">Historique</span> ◎
          </h1>
          <p className="text-slate-500 font-medium">Timeline chronologique de tous les audits passés.</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Rechercher..." className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none w-64 focus:border-blue-500 transition-all shadow-sm" />
          </div>
          <button className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
            <Filter className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Timeline des Audits</h3>
          <span className="text-xs font-bold text-slate-400 font-mono uppercase tracking-widest">Derniers 30 jours</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50/80">
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Date</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Type</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Auditeur</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Zone / Équipement</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Score Final</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Statut</th>
                <th className="px-8 py-4 border-b border-slate-100" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {data.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-all group">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-slate-400">
                      <Calendar className="w-3 h-3" />
                      {item.date}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <StatusBadge status={item.type} variant={item.type === 'TECHNIQUE' ? 'info' : item.type === 'SECURITE' ? 'error' : 'warning'} />
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 font-bold text-slate-700">
                      <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
                        {item.auditor.charAt(0)}
                      </div>
                      {item.auditor}
                    </div>
                  </td>
                  <td className="px-8 py-5 text-sm font-medium text-slate-600">
                    {item.equipment}
                  </td>
                  <td className="px-8 py-5">
                    <div className={cn("text-lg font-mono font-black", item.score > 80 ? "text-emerald-600" : item.score > 60 ? "text-amber-600" : "text-rose-600")}>
                      {item.score}%
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <StatusBadge status={item.status} variant="success" />
                  </td>
                  <td className="px-8 py-5 text-right">
                    <div className="flex gap-2 justify-end opacity-0 group-hover:opacity-100 transition-all">
                      <button className="p-2 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm">
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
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
