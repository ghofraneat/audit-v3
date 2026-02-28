import React from 'react';
import { Sparkles, Check, X, ArrowRight, BrainCircuit, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

export const PropositionsIA: React.FC = () => {
  const propositions = [
    { 
      id: 1, 
      title: 'Remplacer Banc RX/TX Ligne 02 BBS avant prochain audit SECURITE', 
      audit: 'SECURITE L02', 
      confidence: 94, 
      type: 'CRITIQUE',
      desc: 'L\'analyse des 3 derniers audits montre une dégradation progressive du signal. Le risque de non-conformité majeure est estimé à 85%.'
    },
    { 
      id: 2, 
      title: 'Planifier nettoyage préventif Zone AVS CMS2 — L07 & L08', 
      audit: 'TECHNIQUE L07', 
      confidence: 81, 
      type: 'PRÉVENTIF',
      desc: 'Accumulation de poussière détectée sur les capteurs lors des dernières inspections visuelles.'
    },
    { 
      id: 3, 
      title: 'Formation auditeurs recommandée — checklist ICT mise à jour (v3.2)', 
      audit: 'GLOBAL', 
      confidence: 76, 
      type: 'QUALITÉ',
      desc: 'Nouveaux standards de test introduits. Une formation de 2h permettrait d\'uniformiser les notations.'
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Propositions <span className="text-indigo-600">IA</span> ✦
          </h1>
          <p className="text-slate-500 font-medium">Recommandations intelligentes basées sur l'historique des données.</p>
        </div>
        <div className="flex items-center gap-3 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-2xl">
          <BrainCircuit className="w-5 h-5 text-indigo-600" />
          <div className="text-xs">
            <div className="text-indigo-400 font-bold uppercase tracking-widest text-[8px]">Modèle IA</div>
            <div className="font-bold text-indigo-900">Gemini 3.1 Pro</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {propositions.map((prop, i) => (
          <motion.div 
            key={prop.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm hover:shadow-md transition-all relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full -mr-32 -mt-32 blur-3xl group-hover:bg-indigo-500/10 transition-all" />
            
            <div className="flex flex-col lg:flex-row gap-8 relative z-10">
              <div className="flex-1 space-y-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border",
                        prop.type === 'CRITIQUE' ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-indigo-50 text-indigo-600 border-indigo-100"
                      )}>
                        {prop.type}
                      </span>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{prop.audit}</span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 leading-tight">{prop.title}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Confiance IA</div>
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-500" />
                      <span className="text-2xl font-mono font-black text-indigo-600">{prop.confidence}%</span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  {prop.desc}
                </p>

                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <span>Indice de pertinence</span>
                    <span>{prop.confidence}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full" 
                      style={{ width: `${prop.confidence}%` }} 
                    />
                  </div>
                </div>
              </div>

              <div className="lg:w-px lg:h-48 bg-slate-100" />

              <div className="flex flex-col justify-center gap-3 shrink-0">
                <button className="px-8 py-4 bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-emerald-100 hover:bg-emerald-700 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">
                  <Check className="w-4 h-4" />
                  Valider la proposition
                </button>
                <button className="px-8 py-4 bg-white border border-slate-200 text-slate-400 rounded-2xl font-bold text-sm hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-all flex items-center justify-center gap-2">
                  <X className="w-4 h-4" />
                  Rejeter
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
