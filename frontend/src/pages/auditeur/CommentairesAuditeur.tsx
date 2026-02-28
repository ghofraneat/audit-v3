import React, { useState } from 'react';
import { MessageSquare, Plus, Search, Filter, User, Clock, Tag } from 'lucide-react';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { cn } from '../../lib/utils';

export const CommentairesAuditeur: React.FC = () => {
  const [comments] = useState([
    { id: 1, audit: 'Technique L01 BBS — 02/06/2025', tag: 'INFO', text: 'Mise à la terre vérifiée selon la méthode câblage en série — conforme au standard défini. Aucune anomalie détectée.', date: '23/05/2025 · 10h34', color: 'bg-blue-600' },
    { id: 2, audit: 'Technique L02 BBS — 05/05/2025', tag: 'PROBLÈME', text: 'Le Banc RX/TX de la ligne 02 présente des dysfonctionnements intermittents. Signal perdu à 3 reprises durant le test ICT. Intervention de l\'équipe curatif recommandée.', date: '05/05/2025 · 14h12', color: 'bg-rose-600' },
    { id: 3, audit: 'Interne L09 AVS — 19/05/2025', tag: 'SUGGESTION', text: 'Améliorer l\'éclairage de la zone Banc wifi conduit L09 pour faciliter les inspections visuelles lors des audits de nuit.', date: '19/05/2025 · 09h50', color: 'bg-emerald-600' },
  ]);

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Mes <span className="text-blue-600">Commentaires</span> 💬
          </h1>
          <p className="text-slate-500 font-medium">Vos retours terrain et suggestions sur les audits.</p>
        </div>
        <button className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Nouveau Commentaire
        </button>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
        <div className="space-y-1.5 mb-8">
          <h3 className="text-lg font-bold text-slate-900">+ Nouveau commentaire</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Audit concerné</label>
              <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all">
                <option>Technique L01 BBS — 02/06/2025</option>
                <option>Interne L09 AVS — 19/05/2025</option>
                <option>Sécurité L02 BBS — 10/06/2025</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Tag</label>
              <div className="flex gap-2">
                <button className="flex-1 py-3 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-blue-100">INFO</button>
                <button className="flex-1 py-3 bg-white border border-slate-100 text-slate-400 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-50 transition-all">PROBLÈME</button>
              </div>
            </div>
          </div>
          <div className="space-y-1.5 mt-4">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Commentaire</label>
            <textarea placeholder="Saisissez votre commentaire..." className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all min-h-[100px] resize-none" />
          </div>
          <div className="flex justify-end mt-4">
            <button className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all">
              Ajouter le commentaire
            </button>
          </div>
        </div>

        <div className="w-full h-px bg-slate-100 mb-8" />

        <div className="space-y-6">
          {comments.map((comment) => (
            <div key={comment.id} className="bg-slate-50/50 rounded-[24px] border border-slate-100 p-6 relative overflow-hidden group">
              <div className={cn("absolute top-0 left-0 bottom-0 w-1.5", comment.color)} />
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <StatusBadge status={comment.tag} variant={comment.tag === 'PROBLÈME' ? 'error' : comment.tag === 'SUGGESTION' ? 'success' : 'info'} />
                  <span className="text-[10px] font-mono font-bold text-slate-400">{comment.date}</span>
                </div>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                  <button className="text-[10px] font-bold text-blue-600 hover:underline">Modifier</button>
                  <button className="text-[10px] font-bold text-rose-600 hover:underline">Supprimer</button>
                </div>
              </div>
              <p className="text-sm font-medium text-slate-700 leading-relaxed mb-4">
                "{comment.text}"
              </p>
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <Tag className="w-3 h-3" />
                Audit: {comment.audit}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
