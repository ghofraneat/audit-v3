import React from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { MessageSquare, User, Clock, Filter, Search } from 'lucide-react';

export const Commentaires: React.FC = () => {
  const data = [
    { id: 1, audit: 'L08 AVS SECURITE', auditor: 'R. Ben Ali', tag: 'PROBLÈME', text: 'Banc audio non opérationnel — impossible de continuer l\'audit', date: '21/05/2025' },
    { id: 2, audit: 'L01 BBS TECHNIQUE', auditor: 'K. Mansouri', tag: 'INFO', text: 'Mise à terre vérifiée selon la méthode câblage en série OK', date: '23/05/2025' },
    { id: 3, audit: 'L09 AVS INTERNE', auditor: 'S. Trabelsi', tag: 'SUGGESTION', text: 'Améliorer éclairage zone Banc wifi conduit pour faciliter inspections', date: '19/05/2025' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
          Commentaires <span className="text-blue-600">Auditeurs</span> ◎
        </h1>
        <p className="text-slate-500 font-medium">Tous les retours terrain et suggestions des auditeurs.</p>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="Rechercher un commentaire..." className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none w-64 focus:border-blue-500 transition-all" />
            </div>
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all">
              <Filter className="w-3 h-3" />
              Filtres
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {data.map((item) => (
            <div key={item.id} className="p-8 hover:bg-slate-50/50 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 shadow-sm">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-sm font-black text-slate-900">{item.audit}</span>
                      <StatusBadge 
                        status={item.tag} 
                        variant={item.tag === 'PROBLÈME' ? 'error' : item.tag === 'SUGGESTION' ? 'success' : 'info'} 
                      />
                    </div>
                    <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <span className="flex items-center gap-1"><User className="w-3 h-3" />{item.auditor}</span>
                      <span className="w-1 h-1 rounded-full bg-slate-300" />
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{item.date}</span>
                    </div>
                  </div>
                </div>
                <button className="text-xs font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-all">Répondre →</button>
              </div>
              <p className="text-slate-600 text-sm leading-relaxed pl-16">
                "{item.text}"
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
