import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Settings, Sparkles, BrainCircuit, Activity, Zap, ShieldCheck } from 'lucide-react';
import { cn } from '../../lib/utils';

const iaPerfData = [
  { name: 'Nov', valid: 60, alert: 75, conf: 78 },
  { name: 'Déc', valid: 64, alert: 78, conf: 80 },
  { name: 'Jan', valid: 67, alert: 80, conf: 81 },
  { name: 'Fév', valid: 70, alert: 82, conf: 83 },
  { name: 'Mar', valid: 72, alert: 84, conf: 84 },
  { name: 'Avr', valid: 73, alert: 85, conf: 84 },
  { name: 'Mai', valid: 72, alert: 85, conf: 84 },
];

export const PerformanceIA: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Performance <span className="text-indigo-600">IA</span> ◉
          </h1>
          <p className="text-slate-500 font-medium">Métriques et évolution du Système Intelligent AuditSys.</p>
        </div>
        <div className="flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl text-white shadow-xl shadow-indigo-200">
          <Zap className="w-5 h-5 animate-pulse" />
          <span className="text-sm font-bold">Système Optimal</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="% Propositions validées" value="72%" color="green" icon={<ShieldCheck />} />
        <KpiCard label="Alertes pertinentes" value="85%" color="blue" icon={<Activity />} />
        <KpiCard label="Temps moy. analyse" value="2.4s" color="yellow" icon={<Clock />} />
        <KpiCard label="Confiance moyenne" value="84%" color="purple" icon={<BrainCircuit />} />
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
        <div className="flex items-center justify-between mb-10">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900">Évolution Performance IA</h3>
            <p className="text-xs text-slate-400 font-medium">Analyse comparative des indicateurs clés sur 7 mois.</p>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Propositions</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Alertes</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-indigo-500" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Confiance</span>
            </div>
          </div>
        </div>
        
        <div className="h-[400px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={iaPerfData}>
              <defs>
                <linearGradient id="colorValid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} domain={[50, 100]} />
              <Tooltip 
                contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
              />
              <Area type="monotone" dataKey="valid" name="Validations" stroke="#10b981" fillOpacity={1} fill="url(#colorValid)" strokeWidth={4} />
              <Area type="monotone" dataKey="alert" name="Pertinence" stroke="#3b82f6" fill="transparent" strokeWidth={4} strokeDasharray="8 4" />
              <Area type="monotone" dataKey="conf" name="Confiance" stroke="#6366f1" fill="transparent" strokeWidth={4} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-slate-900 rounded-[32px] p-8 text-white relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full -mr-48 -mt-48 blur-3xl" />
          <div className="relative z-10 space-y-8">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-xl font-bold">État du Modèle</h3>
                <p className="text-sm text-slate-400">Version 3.2.0 — Dernière mise à jour : Hier 22:45</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Apprentissage</div>
                <div className="text-2xl font-mono font-black">CONTINU</div>
                <p className="text-xs text-slate-400 leading-relaxed">Le modèle s'adapte en temps réel aux validations des managers.</p>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Précision</div>
                <div className="text-2xl font-mono font-black">92.4%</div>
                <p className="text-xs text-slate-400 leading-relaxed">Taux de détection correcte des anomalies critiques.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm space-y-6">
          <h3 className="text-lg font-bold text-slate-900">Logs Système</h3>
          <div className="space-y-4">
            {[
              { time: '10:45', msg: 'Analyse prédictive L02 terminée', status: 'OK' },
              { time: '09:12', msg: 'Mise à jour base de connaissances', status: 'OK' },
              { time: 'Hier', msg: 'Recalibrage seuils de confiance', status: 'OK' },
            ].map((log, i) => (
              <div key={i} className="flex items-center justify-between py-3 border-b border-slate-50 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-mono font-bold text-slate-400">{log.time}</span>
                  <span className="text-xs font-semibold text-slate-600">{log.msg}</span>
                </div>
                <span className="text-[10px] font-black text-emerald-500 font-mono">{log.status}</span>
              </div>
            ))}
          </div>
          <button className="w-full py-3 bg-slate-50 text-slate-400 rounded-xl font-bold text-xs hover:bg-slate-100 transition-all">
            Voir tous les logs
          </button>
        </div>
      </div>
    </div>
  );
};

import { Clock } from 'lucide-react';
