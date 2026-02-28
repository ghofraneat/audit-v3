import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { LayoutGrid, BarChart3, CheckSquare, ShieldAlert, TrendingUp, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area } from 'recharts';

const data = [
  { name: 'Déc', avs: 64, bbs: 70, intA: 58, intB: 66 },
  { name: 'Jan', avs: 68, bbs: 71, intA: 62, intB: 67 },
  { name: 'Fév', avs: 72, bbs: 73, intA: 64, intB: 70 },
  { name: 'Mar', avs: 75, bbs: 75, intA: 67, intB: 70 },
  { name: 'Avr', avs: 78, bbs: 74, intA: 68, intB: 71 },
  { name: 'Mai', avs: 81, bbs: 74, intA: 69, intB: 72 },
];

export const SuperviseurDashboard: React.FC = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
          Supervision <span className="text-teal-400">Globale</span> 👁
        </h1>
        <p className="text-slate-400 font-medium">Vue d'ensemble synthétique du parc AVS/BBS.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/10 rounded-full -mr-12 -mt-12 blur-2xl" />
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 flex items-center justify-center text-teal-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold font-mono text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-lg">↑ +2.3%</span>
          </div>
          <div className="text-4xl font-fraunces font-black text-teal-400 mb-1">78%</div>
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Conformité Moyenne</div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-sky-500/10 rounded-full -mr-12 -mt-12 blur-2xl" />
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 flex items-center justify-center text-sky-400">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold font-mono text-sky-400 bg-sky-400/10 px-2 py-1 rounded-lg">↑ +3</span>
          </div>
          <div className="text-4xl font-fraunces font-black text-sky-400 mb-1">12</div>
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Audits ce mois</div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-full -mr-12 -mt-12 blur-2xl" />
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold font-mono text-rose-400 bg-rose-400/10 px-2 py-1 rounded-lg">↑ +4</span>
          </div>
          <div className="text-4xl font-fraunces font-black text-rose-400 mb-1">18</div>
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Actions ouvertes</div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full -mr-12 -mt-12 blur-2xl" />
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold font-mono text-slate-500 bg-slate-500/10 px-2 py-1 rounded-lg">stable</span>
          </div>
          <div className="text-4xl font-fraunces font-black text-amber-400 mb-1">2.4</div>
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Score Risque Global</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-bold text-white">Évolution par Zone</h3>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorAvs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} domain={[50, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="avs" stroke="#2dd4bf" fillOpacity={1} fill="url(#colorAvs)" strokeWidth={3} />
                <Area type="monotone" dataKey="bbs" stroke="#8b5cf6" fill="transparent" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-6">Conformité par Zone</h3>
          <div className="space-y-6">
            {[
              { label: 'AVS CMS2', val: 81, color: 'bg-teal-400' },
              { label: 'BBS CMS2', val: 74, color: 'bg-indigo-400' },
              { label: 'Intégration AVS', val: 69, color: 'bg-sky-400' },
              { label: 'Intégration BBS', val: 72, color: 'bg-amber-400' },
            ].map((zone, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-400 uppercase tracking-widest">{zone.label}</span>
                  <span className="text-white font-mono">{zone.val}%</span>
                </div>
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full", zone.color)} style={{ width: `${zone.val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

import { cn } from '../../lib/utils';
import { ClipboardList } from 'lucide-react';
