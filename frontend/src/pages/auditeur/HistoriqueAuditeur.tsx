import React from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Calendar, Clock, Eye, Download, MapPin } from 'lucide-react';
import { cn } from '../../lib/utils';

export const HistoriqueAuditeur: React.FC = () => {
  const data = [
    { id: 1, date: '23/05/2025', type: 'TECHNIQUE', zone: 'BBS CMS2', line: 'L01', equipment: 'Test fonctionnel', score: 84, status: 'Terminé' },
    { id: 2, date: '19/05/2025', type: 'INTERNE', zone: 'AVS CMS2', line: 'L09', equipment: 'Banc wifi conduit', score: 91, status: 'Terminé' },
    { id: 3, date: '15/05/2025', type: 'CERTIF.', zone: 'AVS CMS2', line: 'L10', equipment: 'Banc Étanchéité', score: 79, status: 'Terminé' },
    { id: 4, date: '10/05/2025', type: 'SECURITE', zone: 'AVS CMS2', line: 'L08', equipment: 'Banc Audio_Vidéo', score: 52, status: 'Terminé' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
          Historique <span className="text-blue-600">Audits</span> 🕐
        </h1>
        <p className="text-slate-500 font-medium">Tous les audits que vous avez réalisés.</p>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Journal des Audits</h3>
          <span className="text-xs font-bold text-slate-400 font-mono uppercase tracking-widest">Derniers 30 jours</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50/80">
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Date</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100">Type</th>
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
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-bold text-slate-700">
                        <MapPin className="w-3 h-3 text-slate-300" />
                        {item.zone} — {item.line}
                      </div>
                      <div className="text-xs text-slate-400 font-medium">{item.equipment}</div>
                    </div>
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
