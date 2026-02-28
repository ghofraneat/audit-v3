import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Cell, AreaChart, Area } from 'recharts';
import { FileText, Download, Filter, Calendar, BarChart3, AlertTriangle, ShieldCheck, TrendingUp } from 'lucide-react';
import { cn } from '../../lib/utils';

const conformityTypeData = [
  { name: 'Jan', tech: 72, sec: 60, int: 80, cert: 75 },
  { name: 'Fév', tech: 74, sec: 62, int: 83, cert: 76 },
  { name: 'Mar', tech: 76, sec: 58, int: 85, cert: 78 },
  { name: 'Avr', tech: 78, sec: 65, int: 88, cert: 79 },
  { name: 'Mai', tech: 81, sec: 70, int: 91, cert: 79 },
];

const ncZoneData = [
  { name: 'AVS CMS2', value: 12, color: '#2dd4bf' },
  { name: 'BBS CMS2', value: 8, color: '#8b5cf6' },
  { name: 'Int. AVS', value: 7, color: '#38bdf8' },
  { name: 'Int. BBS', value: 7, color: '#f59e0b' },
];

export const RapportsSuperviseur: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-fraunces font-black tracking-tight text-white mb-2">
            Analyses & <span className="text-teal-400">Rapports</span> ▣
          </h1>
          <p className="text-slate-400 font-medium">Données consolidées du parc AVS/BBS.</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all">
            <Calendar className="w-4 h-4" />
            Mai 2025
          </button>
          <button className="px-4 py-2 bg-teal-500 text-slate-900 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-teal-500/20 hover:bg-teal-400 transition-all">
            <Download className="w-4 h-4" />
            Exporter Bilan Global
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Conformité Globale</div>
          <div className="text-3xl font-fraunces font-black text-teal-400">78%</div>
          <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-emerald-400">
            <TrendingUp className="w-3 h-3" />
            +2.3% vs mois préc.
          </div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Audits Réalisés</div>
          <div className="text-3xl font-fraunces font-black text-sky-400">12</div>
          <div className="mt-2 text-[10px] font-bold text-slate-500">9 terminés · 3 en cours</div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Non-conformités</div>
          <div className="text-3xl font-fraunces font-black text-rose-400">34</div>
          <div className="mt-2 text-[10px] font-bold text-rose-400/60">Dont 4 critiques</div>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-6">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Actions Ouvertes</div>
          <div className="text-3xl font-fraunces font-black text-amber-400">18</div>
          <div className="mt-2 text-[10px] font-bold text-amber-400/60">4 en retard</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Conformité par Type</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={conformityTypeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} domain={[50, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
                <Line type="monotone" dataKey="tech" name="TECHNIQUE" stroke="#38bdf8" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="sec" name="SECURITE" stroke="#f43f5e" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="int" name="INTERNE" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="cert" name="CERTIF." stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] p-8">
          <h3 className="text-lg font-bold text-white mb-8">Non-conformités par Zone</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ncZoneData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.02)' }} contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {ncZoneData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.6} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-slate-800/30 border border-slate-700 rounded-[32px] overflow-hidden">
        <div className="p-6 border-b border-slate-700 flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">Performance par Auditeur</h3>
        </div>
        <div className="tbl-wrap">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800/50">
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Auditeur</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Nb Audits</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Score Moyen</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Actions Créées</th>
                <th className="px-8 py-4 text-left text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Performance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {[
                { name: 'K. Mansouri', count: 8, score: 76, actions: 9, color: 'bg-teal-400' },
                { name: 'R. Ben Ali', count: 5, score: 61, actions: 6, color: 'bg-amber-400' },
                { name: 'S. Trabelsi', count: 6, score: 88, actions: 4, color: 'bg-teal-400' },
                { name: 'F. Khelifi', count: 4, score: 79, actions: 5, color: 'bg-teal-400' },
              ].map((auditor, i) => (
                <tr key={i} className="hover:bg-white/5 transition-all">
                  <td className="px-8 py-5 font-bold text-slate-200">{auditor.name}</td>
                  <td className="px-8 py-5 font-mono text-slate-400">{auditor.count}</td>
                  <td className="px-8 py-5">
                    <span className={cn("font-mono font-black", auditor.score > 75 ? "text-teal-400" : "text-amber-400")}>{auditor.score}%</span>
                  </td>
                  <td className="px-8 py-5 font-mono text-slate-400">{auditor.actions}</td>
                  <td className="px-8 py-5">
                    <div className="w-32 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                      <div className={cn("h-full rounded-full", auditor.color)} style={{ width: `${auditor.score}%` }} />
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
