import React from 'react';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Activity, Clock, AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

export const Avancement: React.FC = () => {
  const audits = [
    { 
      id: 1, 
      type: 'SECURITE', 
      zone: 'Ligne 08 AVS CMS2', 
      auditor: 'R. Ben Ali', 
      equipment: 'Banc Audio_Vidéo', 
      score: 61, 
      progress: 60, 
      checks: '29/48',
      alert: 'Bloqué depuis 3h — 7 non-conformités détectées'
    },
    { 
      id: 2, 
      type: 'CERTIF.', 
      zone: 'Ligne 10 AVS CMS2', 
      auditor: 'F. Khelifi', 
      equipment: 'Banc Étanchéité', 
      score: 79, 
      progress: 79, 
      checks: '38/48'
    },
    { 
      id: 3, 
      type: 'INTERNE', 
      zone: 'Ligne 01 BBS CMS2', 
      auditor: 'A. Riahi', 
      equipment: 'Test fonctionnel', 
      score: 45, 
      progress: 25, 
      checks: '12/48'
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Avancement <span className="text-blue-600">Audits</span> ◈
          </h1>
          <p className="text-slate-500 font-medium">Suivi en temps réel des audits en cours sur le terrain.</p>
        </div>
        <div className="px-4 py-2 bg-emerald-50 text-emerald-600 rounded-2xl text-xs font-bold border border-emerald-100 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Live Monitoring
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {audits.map((audit) => (
          <div key={audit.id} className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm hover:shadow-md transition-all group">
            <div className="flex flex-col lg:flex-row lg:items-center gap-8">
              <div className="flex-1 space-y-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <StatusBadge status={audit.type} variant={audit.type === 'SECURITE' ? 'error' : audit.type === 'CERTIF.' ? 'success' : 'warning'} />
                      <span className="text-sm font-bold text-slate-900">{audit.zone}</span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium">
                      {audit.auditor} — <span className="text-slate-400">{audit.equipment}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Score Actuel</div>
                    <div className={cn("text-2xl font-mono font-black", audit.score > 70 ? "text-emerald-600" : "text-amber-600")}>
                      {audit.score}%
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-600">Progression ({audit.checks} critères)</span>
                    <span className="text-blue-600 font-mono">{audit.progress}%</span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                    <div 
                      className={cn("h-full rounded-full transition-all duration-1000 shadow-sm", 
                        audit.progress > 70 ? "bg-gradient-to-r from-emerald-400 to-teal-500" : "bg-gradient-to-r from-amber-400 to-orange-500"
                      )} 
                      style={{ width: `${audit.progress}%` }} 
                    />
                  </div>
                </div>

                {audit.alert && (
                  <div className="flex items-center gap-3 p-3 bg-rose-50 border border-rose-100 rounded-2xl text-xs font-bold text-rose-600">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {audit.alert}
                  </div>
                )}
              </div>

              <div className="lg:w-px lg:h-32 bg-slate-100" />

              <div className="flex flex-col gap-3 shrink-0">
                <button className="px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-xs hover:bg-slate-800 transition-all flex items-center justify-center gap-2">
                  Détails complets
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button className="px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-xs hover:bg-slate-50 transition-all">
                  Contacter l'auditeur
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};


