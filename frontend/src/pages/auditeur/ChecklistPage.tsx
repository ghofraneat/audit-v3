import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, MinusCircle, AlertTriangle, Save, Send, ArrowLeft, Info } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion } from 'motion/react';

export const ChecklistPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<Record<string, 'C' | 'NC' | 'NA'>>({});
  
  const criteres = [
    { id: 'c1', label: 'Les testeurs ICT sont propres et exempts de poussière / traces d\'étiquettes', criticality: 'CRITIQUE', type: 'MANUEL' },
    { id: 'c2', label: 'Capot du testeur correctement fermé après chaque intervention', criticality: 'CRITIQUE', type: 'MANUEL' },
    { id: 'c3', label: 'Mise à la terre du banc de test vérifiée (code GMAO)', criticality: 'CRITIQUE', type: 'AUTO' },
    { id: 'c4', label: 'Câblage en série conforme au standard défini', criticality: 'MOYEN', type: 'AUTO' },
    { id: 'c5', label: 'PCs et écrans de la ligne nettoyés et fonctionnels', criticality: 'FAIBLE', type: 'MANUEL' },
  ];

  const handleAnswer = (critId: string, val: 'C' | 'NC' | 'NA') => {
    setAnswers(prev => ({ ...prev, [critId]: val }));
  };

  const progress = Math.round((Object.keys(answers).length / criteres.length) * 100);
  const score = Math.round((Object.values(answers).filter(v => v === 'C').length / Object.values(answers).filter(v => v !== 'NA').length || 0) * 100);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[32px] p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl" />
        
        <div className="relative z-10 flex justify-between items-start">
          <div className="space-y-4">
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-xs font-bold text-blue-100 hover:text-white transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Retour aux audits
            </button>
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-blue-200 uppercase tracking-widest font-mono">Audit #{id}</div>
              <h1 className="text-3xl font-syne font-black tracking-tight">Checklist TECHNIQUE — L01 BBS</h1>
              <p className="text-sm text-blue-100 opacity-80">Testeurs ICT, TF, WC et WRY · Zone: BBS CMS2</p>
            </div>
          </div>

          <div className="w-24 h-24 rounded-full bg-white/10 border-4 border-white/20 flex flex-col items-center justify-center backdrop-blur-md">
            <div className="text-2xl font-mono font-black">{score}%</div>
            <div className="text-[8px] font-bold uppercase tracking-widest opacity-60">Score</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm sticky top-20 z-30">
        <div className="flex justify-between items-center mb-3">
          <span className="text-xs font-bold text-slate-600">{Object.keys(answers).length} critères remplis sur {criteres.length}</span>
          <span className="text-xs font-mono font-bold text-blue-600">{progress}%</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="space-y-6 pb-24">
        <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 px-2">
          <div className="w-1 h-4 bg-blue-600 rounded-full" />
          🔧 EQUIPEMENTS & TESTEURS
        </div>

        {criteres.map((crit, i) => (
          <motion.div 
            key={crit.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={cn(
              "bg-white rounded-3xl border p-6 transition-all duration-300",
              answers[crit.id] === 'C' ? "border-emerald-200 bg-emerald-50/10" : 
              answers[crit.id] === 'NC' ? "border-rose-200 bg-rose-50/30" : 
              "border-slate-100 shadow-sm"
            )}
          >
            <div className="flex flex-col md:flex-row md:items-start gap-6">
              <div className="flex-1 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-sm font-bold text-slate-800 leading-relaxed">{crit.label}</h3>
                  <div className="flex gap-2 shrink-0">
                    <span className={cn(
                      "px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest border",
                      crit.criticality === 'CRITIQUE' ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-blue-50 text-blue-600 border-blue-100"
                    )}>
                      {crit.criticality}
                    </span>
                    <span className="px-2 py-0.5 bg-slate-50 text-slate-400 border border-slate-100 rounded-md text-[8px] font-black uppercase tracking-widest">
                      {crit.type}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => handleAnswer(crit.id, 'C')}
                    className={cn(
                      "flex-1 py-3 rounded-xl border-2 font-bold text-xs transition-all flex items-center justify-center gap-2",
                      answers[crit.id] === 'C' ? "bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-100" : "bg-white border-slate-100 text-slate-400 hover:border-emerald-200 hover:text-emerald-600"
                    )}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    CONFORME
                  </button>
                  <button 
                    onClick={() => handleAnswer(crit.id, 'NC')}
                    className={cn(
                      "flex-1 py-3 rounded-xl border-2 font-bold text-xs transition-all flex items-center justify-center gap-2",
                      answers[crit.id] === 'NC' ? "bg-rose-600 border-rose-600 text-white shadow-lg shadow-rose-100" : "bg-white border-slate-100 text-slate-400 hover:border-rose-200 hover:text-rose-600"
                    )}
                  >
                    <XCircle className="w-4 h-4" />
                    NON CONFORME
                  </button>
                  <button 
                    onClick={() => handleAnswer(crit.id, 'NA')}
                    className={cn(
                      "w-20 py-3 rounded-xl border-2 font-bold text-xs transition-all flex items-center justify-center",
                      answers[crit.id] === 'NA' ? "bg-slate-600 border-slate-600 text-white shadow-lg shadow-slate-100" : "bg-white border-slate-100 text-slate-400 hover:border-slate-300 hover:text-slate-600"
                    )}
                  >
                    N/A
                  </button>
                </div>
              </div>

              <div className="md:w-64 space-y-3">
                <textarea 
                  placeholder="Commentaire..."
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-3 text-xs outline-none focus:border-blue-500 transition-all min-h-[80px] resize-none"
                />
                {answers[crit.id] === 'NC' && (
                  <button className="w-full py-2 bg-rose-50 text-rose-600 border border-rose-100 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-rose-100 transition-all">
                    <AlertTriangle className="w-3 h-3" />
                    Créer Action Corrective
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-lg px-6 z-50">
        <div className="bg-white/80 backdrop-blur-xl border border-white/20 rounded-3xl p-4 shadow-2xl flex gap-3">
          <button className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-all flex items-center justify-center gap-2">
            <Save className="w-4 h-4" />
            Sauvegarder
          </button>
          <button 
            disabled={progress < 100}
            className={cn(
              "flex-[2] py-4 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-xl",
              progress === 100 ? "bg-blue-600 text-white shadow-blue-200 hover:bg-blue-700 hover:-translate-y-0.5" : "bg-slate-200 text-slate-400 cursor-not-allowed"
            )}
          >
            <Send className="w-4 h-4" />
            Soumettre l'audit
          </button>
        </div>
      </div>
    </div>
  );
};
